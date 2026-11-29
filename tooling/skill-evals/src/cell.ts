/**
 * One cell of an eval run: one task, one arm, one repeat. It works in a temporary folder of its
 * own, outside the checkout and away from every other cell: it copies the task's fixture there,
 * installs it from the pass's frozen lockfile, starts a Fuse MCP server for the arm, runs the
 * agent, checks the app, and then copies what the run left into the run's folder.
 */

import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import type * as PlatformError from "effect/PlatformError";
import * as Schema from "effect/Schema";

import { auditStream, classifyAgent, summarizeStream } from "./agent-stream.ts";
import type { AgentRun, ForbiddenPath, UnfinishedStop } from "./agent-stream.ts";
import { checkApp } from "./check-app.ts";
import type { CheckResult } from "./checks.ts";
import { outputTail, runCommand, succeeded } from "./command.ts";
import type { CommandOutcome } from "./command.ts";
import { startFuseServer } from "./fuse-server.ts";
import type { SkillListing } from "./fuse-server.ts";
import type { Environment } from "./isolation.ts";
import { encodeJsonText } from "./json-text.ts";
import { promptFor } from "./task.ts";
import type { Arm, FixtureName, Task } from "./task.ts";

/** The pass's snapshot of what the server reads, which both arms share. */
export type PassInputs = {
  /** The server bundle, copied from `apps/mcp/dist/main.mjs`. */
  readonly serverBundle: string;
  /** The docs catalog the server reads. */
  readonly catalogFile: string;
  /** The skills folder the with-skill arm's server serves. */
  readonly skillsDirectory: string;
  /** The trap tasks' rubrics, which the blind reading scores against. No agent reads them. */
  readonly rubricsDirectory: string;
  /** Each skill's `SKILL.md` text by its `skill://` URI, which a read must return to count. */
  readonly skills: ReadonlyMap<string, string>;
};

/** A fixture as the pass resolved it once, for every cell to install from. */
export type FrozenFixture = {
  /** The fixture's folder under `fixtures/`. */
  readonly directory: string;
  /** The lockfile the pass's one resolution wrote. */
  readonly lockfile: string;
};

/** What every cell of a pass shares. */
export type RunSettings = {
  readonly inputs: PassInputs;
  readonly fixtures: ReadonlyMap<FixtureName, FrozenFixture>;
  /** The run's output folder, outside the repository. */
  readonly outDirectory: string;
  /** The model both arms run. */
  readonly model: string;
  /** The most one agent run may spend, which the CLI enforces. */
  readonly maxBudgetUsd: number;
  /** How long one agent run may take before the runner stops it. */
  readonly agentTimeout: Duration.Duration;
  /** Whether to run the agent, or only set up and check the untouched fixture. */
  readonly agent: "run" | "skip";
  /** The environment every program of the cell starts with, scrubbed of the checkout and the run. */
  readonly environment: Environment;
  /** The paths an agent's tool call must not name. */
  readonly forbidden: readonly ForbiddenPath[];
};

/** Which cell. */
export type CellKey = {
  readonly task: Task;
  readonly arm: Arm;
  readonly repeat: number;
  /** 0 for the first run, and 1 on for each rerun of a contaminated cell. */
  readonly attempt: number;
};

/**
 * What a cell counts as. Each cell has exactly one, taken in this order: it did not start, its
 * agent did not finish, something set it apart, or it is counted. A run that skips the agent
 * counts its untouched fixture.
 */
export type CellOutcome =
  | {
      /** The install, the server, the agent's launch or its Fuse connection failed. */
      readonly _tag: "not-started";
      readonly reason: string;
    }
  | {
      /** The agent ran but did not finish: a budget stop, a timeout or an error exit. */
      readonly _tag: "unfinished";
      readonly stop: UnfinishedStop;
      readonly reason: string;
    }
  | {
      /** The agent finished, and a reason in `setApartReasons` takes it out of the comparison. */
      readonly _tag: "set-apart";
    }
  | { readonly _tag: "counted" };

/** What one agent run cost. */
export type AgentCost =
  | { readonly _tag: "known"; readonly usd: number }
  | {
      /** The stream has no result line, as after a timeout, so the CLI never reported a cost. */
      readonly _tag: "unknown";
    };

/** The agent's process, its stream and the audit of its tool calls. */
export type AgentRecord = {
  readonly process: CommandOutcome;
  readonly run: AgentRun;
  readonly cost: AgentCost;
  /** The tool calls that reached outside the app, empty for a clean run. */
  readonly audit: readonly string[];
};

/** Everything one cell recorded. */
export type CellResult = {
  readonly task: string;
  readonly arm: Arm;
  readonly repeat: number;
  /** 0 for the first run, and 1 on for each rerun of a contaminated cell. */
  readonly attempt: number;
  readonly outcome: CellOutcome;
  /**
   * What would set the cell apart: a with-skill agent that did not receive the skill before its
   * first edit, and each tool call that reached outside the app. Listed whatever the outcome.
   */
  readonly setApartReasons: readonly string[];
  /** The app as the run left it, without `node_modules`, in the run's folder. */
  readonly appDirectory: string;
  readonly prompt: string;
  /** What the arm's server listed, the evidence that the baseline could read no skill. */
  readonly server: { readonly skills: SkillListing; readonly resources: readonly string[] } | undefined;
  /** The `@elmeragroup/fuse` version the app has installed after the run, if any. */
  readonly fuseVersion: string | undefined;
  /** What the agent did, or `undefined` when the run skipped it or the cell stopped first. */
  readonly agent: AgentRecord | undefined;
  /**
   * Whether the checks ran. Checks that could not run leave the cell unscored:
   * it says nothing of the app, and `--rescore` scores the kept app later.
   */
  readonly scoring: { readonly _tag: "scored" } | { readonly _tag: "unscored"; readonly reason: string };
  readonly checks: readonly CheckResult[];
};

/** A step before the agent's work failed, so the cell has no result to check. */
class CellUnstartable extends Schema.TaggedError<CellUnstartable>()("CellUnstartable", {
  message: Schema.String,
}) {}

/** The cell's record could not be written into the run's folder. */
export class CellRecordFailed extends Schema.TaggedError<CellRecordFailed>()("CellRecordFailed", {
  message: Schema.String,
}) {}

const INSTALL_TIMEOUT = Duration.minutes(5);
/** The built-in tools both arms get: file edits, a shell and the MCP resource readers. */
const BUILT_IN_TOOLS = [
  "Bash",
  "Read",
  "Edit",
  "Write",
  "Glob",
  "Grep",
  "ListMcpResourcesTool",
  "ReadMcpResourceTool",
];
const FUSE_TOOLS = ["mcp__fuse__search_docs", "mcp__fuse__read_doc"];
/**
 * Claude Code's file tools refuse a read outside the working directory with this setting on. Both
 * arms run with it. Its sibling `blockReadsOutsideWorkingDirectories` also covers the shell, but
 * it refuses heredocs, `$?` and chained commands it cannot analyze, which changed how every agent
 * worked; the cell's own folder, the scrubbed environment and the audit cover the shell instead.
 */
const SESSION_SETTINGS = `{"permissions":{"blockFileToolReadsOutsideWorkingDirectories":true}}`;

/** The prefix of every temporary folder a pass makes, which the audit looks for. */
export const TEMPORARY_PREFIX = "fuse-skill-eval-";

/**
 * Runs one cell and writes its folder in the run's folder. A failure before the agent's work is
 * part of the result, so one broken cell does not stop the run.
 *
 * @param settings - What every cell shares.
 * @param key - The task, the arm and the repeat.
 * @returns What the cell recorded, or `CellRecordFailed` when its folder could not be written.
 */
export const runCell = Effect.fn("cell.run")(function* (settings: RunSettings, key: CellKey) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const { task, arm, repeat, attempt } = key;
  yield* Effect.annotateCurrentSpan({ task: task.id, arm, repeat, attempt });
  const recordDirectory = path.join(
    settings.outDirectory,
    task.id,
    `${arm}-${String(repeat)}${attempt === 0 ? "" : `-rerun-${String(attempt)}`}`
  );
  const prompt = promptFor(task, arm);
  const unstartable = (step: string) => (cause: { readonly message: string }) =>
    new CellUnstartable({ message: `${step}: ${cause.message}` });
  const recordFailed = (cause: { readonly message: string }) =>
    new CellRecordFailed({ message: `Writing ${recordDirectory} failed: ${cause.message}` });
  yield* fs.makeDirectory(recordDirectory, { recursive: true }).pipe(Effect.mapError(recordFailed));

  const result = yield* Effect.scoped(
    Effect.gen(function* () {
      const root = yield* fs
        .makeTempDirectoryScoped({ prefix: `${TEMPORARY_PREFIX}cell-` })
        .pipe(Effect.mapError(unstartable("make the cell's folder")));
      const rootReal = yield* fs.realPath(root).pipe(Effect.mapError(unstartable("make the cell's folder")));
      const appDirectory = path.join(root, "app");
      const work = Effect.gen(function* () {
        const fixture = settings.fixtures.get(task.fixture);
        if (fixture === undefined)
          return yield* new CellUnstartable({ message: `no frozen ${task.fixture}` });
        yield* installFixture(fixture, appDirectory, settings.environment).pipe(
          Effect.mapError((cause) => new CellUnstartable({ message: cause.message }))
        );

        // The baseline's server reads an empty skills folder, so it lists no skill and its
        // instructions name none.
        const skillsDirectory =
          arm === "with-skill" ? settings.inputs.skillsDirectory : path.join(root, "no-skills");
        if (arm === "baseline") {
          yield* fs.makeDirectory(skillsDirectory).pipe(Effect.mapError(unstartable("mkdir")));
        }
        const server = yield* startFuseServer({
          bundle: settings.inputs.serverBundle,
          catalogFile: settings.inputs.catalogFile,
          skillsDirectory,
          env: settings.environment,
        }).pipe(Effect.mapError(unstartable("start the Fuse server")));
        const wanted = [task.skill, ...task.handsOverTo].map((skill) => `skill://${skill}/SKILL.md`);
        const listed = server.skills._tag === "listed" ? server.skills.uris : [];
        const skillResources = server.resources.filter((uri) => uri.startsWith("skill://"));
        const wrong =
          arm === "baseline"
            ? server.skills._tag !== "no-extension" || skillResources.length > 0
            : wanted.some((uri) => !listed.includes(uri));
        if (wrong) {
          return yield* new CellUnstartable({
            message: `The ${arm} server serves the wrong skills: ${[...listed, ...skillResources].join(", ") || "none"}`,
          });
        }
        const listing = { skills: server.skills, resources: server.resources };
        if (settings.agent === "skip") return { server: listing, agent: undefined };

        const mcpConfig = path.join(root, "mcp.json");
        yield* encodeJsonText({ mcpServers: { fuse: { type: "http", url: server.url.href } } }).pipe(
          Effect.flatMap((text) => fs.writeFileString(mcpConfig, text)),
          Effect.mapError(unstartable("write the MCP config"))
        );
        const agentRun = yield* runCommand({
          executable: "claude",
          args: [
            "-p",
            prompt,
            "--model",
            settings.model,
            "--mcp-config",
            mcpConfig,
            "--strict-mcp-config",
            // Only these built-in tools exist in the session, so it has no web tools and no subagents.
            "--tools",
            ...BUILT_IN_TOOLS,
            "--allowedTools",
            ...BUILT_IN_TOOLS,
            ...FUSE_TOOLS,
            "--permission-mode",
            "acceptEdits",
            // No user or local settings, so the machine's hooks, memory and plugins stay out of the run.
            "--setting-sources",
            "project",
            "--settings",
            SESSION_SETTINGS,
            "--no-session-persistence",
            "--max-budget-usd",
            String(settings.maxBudgetUsd),
            "--output-format",
            "stream-json",
            "--verbose",
          ],
          cwd: appDirectory,
          env: settings.environment,
          timeout: settings.agentTimeout,
        }).pipe(Effect.mapError(unstartable("claude did not start")));
        yield* fs
          .writeFileString(path.join(recordDirectory, "transcript.jsonl"), agentRun.stdout)
          .pipe(Effect.mapError(recordFailed));
        yield* fs
          .writeFileString(path.join(recordDirectory, "agent.stderr.txt"), agentRun.stderr)
          .pipe(Effect.mapError(recordFailed));
        const lines = agentRun.stdout.split("\n");
        const run = summarizeStream(lines, settings.inputs.skills);
        // Another cell's folder is a sibling of this one, under the same temporary folder.
        const otherCells = [rootReal, root].map((folder) => ({
          label: "another cell's folder",
          path: path.join(path.dirname(folder), TEMPORARY_PREFIX),
        }));
        const audit = auditStream(lines, [...settings.forbidden, ...otherCells], {
          folders: [rootReal, root],
          cwd: path.join(rootReal, "app"),
        });
        const agent: AgentRecord = {
          process: agentRun.outcome,
          run,
          cost:
            run.ending._tag === "result" ? { _tag: "known", usd: run.ending.costUsd } : { _tag: "unknown" },
          audit,
        };
        return { server: listing, agent };
      });

      const outcome = yield* work.pipe(Effect.result);
      if (outcome._tag === "Failure") {
        if (outcome.failure._tag === "CellRecordFailed") return yield* outcome.failure;
        return {
          task: task.id,
          arm,
          repeat,
          attempt,
          outcome: { _tag: "not-started", reason: outcome.failure.message },
          setApartReasons: [],
          appDirectory: path.join(recordDirectory, "app"),
          prompt,
          server: undefined,
          fuseVersion: undefined,
          agent: undefined,
          scoring: { _tag: "unscored", reason: "the cell did not start" },
          checks: [],
        } satisfies CellResult;
      }
      const { server, agent } = outcome.success;
      const verdict = agent === undefined ? undefined : classifyAgent(agent.process, agent.run);
      const skillUri = `skill://${task.skill}/SKILL.md`;
      const reads = agent?.run.skillReads.filter((read) => read.received && read.uri === skillUri) ?? [];
      const setApartReasons = [
        ...(agent?.audit ?? []),
        ...(arm === "with-skill" && agent !== undefined && !reads.some((read) => read.beforeFirstEdit)
          ? [
              reads.length === 0
                ? `the agent never received ${skillUri}`
                : `the agent received ${skillUri} only after its first file edit`,
            ]
          : []),
      ];
      const cellOutcome: CellOutcome =
        verdict === undefined || verdict._tag === "finished"
          ? { _tag: setApartReasons.length === 0 ? "counted" : "set-apart" }
          : verdict._tag === "not-started"
            ? { _tag: "not-started", reason: verdict.reason }
            : { _tag: "unfinished", stop: verdict.stop, reason: verdict.reason };
      const checked =
        cellOutcome._tag === "not-started"
          ? {
              fuseVersion: undefined,
              scoring: { _tag: "unscored", reason: "the cell did not start" } as const,
              checks: [],
            }
          : {
              ...(yield* checkApp(appDirectory, task, settings.environment)),
              scoring: { _tag: "scored" } as const,
            };
      yield* copyApp(appDirectory, path.join(recordDirectory, "app")).pipe(Effect.mapError(recordFailed));
      return {
        task: task.id,
        arm,
        repeat,
        attempt,
        outcome: cellOutcome,
        setApartReasons,
        appDirectory: path.join(recordDirectory, "app"),
        prompt,
        server,
        agent,
        ...checked,
      } satisfies CellResult;
    })
  );
  yield* encodeJsonText(result).pipe(
    Effect.flatMap((text) => fs.writeFileString(path.join(recordDirectory, "cell.json"), `${text}\n`)),
    Effect.mapError(recordFailed)
  );
  return result;
});

/** A frozen fixture did not install as a cell installs it. */
export class FixtureUninstallable extends Schema.TaggedError<FixtureUninstallable>()("FixtureUninstallable", {
  message: Schema.String,
}) {}

/**
 * Installs a frozen fixture as every cell does before its agent starts: a copy of the fixture with
 * the pass's lockfile, installed with `--frozen-lockfile`. The pass runs it once per fixture before
 * its first cell, so a refusal stops the pass before anything is spent.
 *
 * @param fixture - The frozen fixture.
 * @param appDirectory - The folder to install into, which must not exist.
 * @param env - The environment the install starts with.
 * @returns Nothing, or `FixtureUninstallable` with pnpm's output.
 */
export const installFixture = Effect.fn("cell.installFixture")(function* (
  fixture: FrozenFixture,
  appDirectory: string,
  env: Environment
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const failed = (step: string) => (cause: { readonly message: string }) =>
    new FixtureUninstallable({ message: `${step}: ${cause.message}` });
  yield* fs.copy(fixture.directory, appDirectory).pipe(Effect.mapError(failed("copy the fixture")));
  yield* fs
    .copyFile(fixture.lockfile, path.join(appDirectory, "pnpm-lock.yaml"))
    .pipe(Effect.mapError(failed("copy the lockfile")));
  const install = yield* runCommand({
    executable: "pnpm",
    args: ["install", "--frozen-lockfile"],
    cwd: appDirectory,
    env,
    timeout: INSTALL_TIMEOUT,
  }).pipe(Effect.mapError(failed("pnpm install")));
  if (!succeeded(install))
    return yield* new FixtureUninstallable({ message: `pnpm install failed:\n${outputTail(install, 20)}` });
});

/** Copies an app into the run's folder, without its installed packages. */
const copyApp = Effect.fn("cell.copyApp")(function* (from: string, to: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const walk = (relative: readonly string[]): Effect.Effect<void, PlatformError.PlatformError> =>
    Effect.gen(function* () {
      yield* fs.makeDirectory(path.join(to, ...relative), { recursive: true });
      for (const entry of yield* fs.readDirectoryEntries(path.join(from, ...relative))) {
        if (entry.name === "node_modules") continue;
        const segments = [...relative, entry.name];
        if (entry.type === "Directory") yield* walk(segments);
        else if (entry.type === "File")
          yield* fs.copyFile(path.join(from, ...segments), path.join(to, ...segments));
      }
    });
  yield* walk([]);
});
