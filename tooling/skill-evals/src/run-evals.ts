/**
 * A whole eval pass: it makes a new run folder, snapshots the inputs, resolves each fixture once,
 * runs the cells, and rewrites the report and the JSON record after each cell, so a stopped pass
 * keeps what it finished.
 */

import * as Console from "effect/Console";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import { tmpdir } from "node:os";

import { cellState } from "./cell-state.ts";
import { runCell } from "./cell.ts";
import type { CellKey, CellResult, RunSettings } from "./cell.ts";
import type { CheckResult } from "./checks.ts";
import { runCommand, succeeded } from "./command.ts";
import { decodeFreeze, freezeDifferences, hashTree, promptDigests, sha256Text } from "./freeze.ts";
import type { Freeze } from "./freeze.ts";
import { pinFuse } from "./fuse-pin.ts";
import { isInside, scrubEnvironment } from "./isolation.ts";
import { encodeJsonText } from "./json-text.ts";
import { freezeFixtures, snapshotInputs } from "./pass.ts";
import { armOrder } from "./plan.ts";
import type { RunPlan } from "./plan.ts";
import { checkCellInstalls } from "./preflight.ts";
import { renderReport, runRecord } from "./report.ts";
import type { RunProvenance } from "./report.ts";
import { loadRubrics } from "./rubric.ts";
import { ARMS, loadTasks } from "./task.ts";
import type { Arm, Task } from "./task.ts";

/** pnpm's codes for a version its minimum release age holds back: in a resolution, and in a lockfile. */
const AGE_REFUSALS = ["ERR_PNPM_NO_MATURE_MATCHING_VERSION", "ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION"];

const OUTCOME_VERBS = { "not-started": "did not start", unfinished: "did not finish" } as const;

/** What the command line asks for. */
export type EvalOptions = {
  /** The task ids to run, or every task when empty. */
  readonly tasks: readonly string[];
  readonly arms: "both" | Arm;
  /** How many times to run each cell, from 1. */
  readonly repeat: number;
  /** The number of the first repeat: 1, or the first repeat of the rule's extension. */
  readonly firstRepeat: number;
  /** The plan's first round, or the rule's extension. A pass the command line chose is a first round. */
  readonly round: "base" | "extension";
  /**
   * The tasks whose prompts, fixtures and installed Fuse the freeze records, a superset of the ones
   * the pass runs, or `undefined` for the tasks it runs. A plan's passes all freeze every planned
   * task, so an extension that runs fewer still pools with the first round.
   */
  readonly freezeTasks: readonly string[] | undefined;
  /** The exact `@elmeragroup/fuse` version every install of the pass resolves, the agent's included. */
  readonly fuseVersion: string;
  /**
   * Whether the installs may take the pinned Fuse version though the machine's minimum release age
   * holds it back. Only that one version is let through.
   */
  readonly fuseReleaseAge: "enforce" | "allow-pinned";
  /**
   * An earlier pass's folder whose frozen inputs this pass runs from: its server bundle, catalog,
   * skills, rubrics, task file and fixtures, and its server commit. `undefined` takes them from the
   * checkout. The rule's extension runs from its base round's inputs.
   */
  readonly inputsFrom: string | undefined;
  readonly model: string;
  /** How many cells run at once, from 1. */
  readonly concurrency: number;
  /** The most one agent run may spend, in US dollars. */
  readonly maxBudgetUsd: number;
  /** How long one agent run may take, in minutes. */
  readonly timeoutMinutes: number;
  /** The run's folder, which must not exist yet, or a new one under the system's temporary folder. */
  readonly out: string | undefined;
  /** Whether to run the agent, or only set up and check the untouched fixtures. */
  readonly agent: "run" | "skip";
  /** The seed that orders the two arms within each pair, or `undefined` for with-skill first. */
  readonly armOrderSeed: string | undefined;
  /** How many times a contaminated cell is rerun, from 0. */
  readonly reruns: number;
  /**
   * A freeze file: a pass whose freeze differs from it refuses to start, and a pass writes it when
   * it does not exist yet. `undefined` records the freeze only in the pass's own folder.
   */
  readonly freezeFile: string | undefined;
  /** The plan this pass runs part of, recorded for the verdict, or `undefined`. */
  readonly plan: RunPlan | undefined;
  /**
   * An earlier pass's folder whose fixture lockfiles this pass installs from, so a release in
   * between cannot change what the fixtures install, or `undefined` to resolve them anew.
   */
  readonly lockfilesFrom: string | undefined;
};

/** The run cannot start: an option is out of range, a task is unknown or an input is missing. */
export class EvalsUnstartable extends Schema.TaggedError<EvalsUnstartable>()("EvalsUnstartable", {
  message: Schema.String,
}) {}

/** The report or the record could not be written at the end of the pass. */
export class ReportWriteFailed extends Schema.TaggedError<ReportWriteFailed>()("ReportWriteFailed", {
  message: Schema.String,
}) {}

const INSTALL_COMMAND = /pnpm add @elmeragroup\/fuse[^\s"'`\\]*/u;

/** The canonical form of a path that may not exist yet: its nearest existing ancestor, resolved. */
const canonicalPath = Effect.fn("runEvals.canonicalPath")(function* (target: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const rest: string[] = [];
  let current = target;
  for (;;) {
    const real = yield* fs.realPath(current).pipe(Effect.option);
    if (real._tag === "Some") return path.join(real.value, ...rest.reverse());
    const parent = path.dirname(current);
    if (parent === current) return target;
    rest.push(path.basename(current));
    current = parent;
  }
});

/**
 * Runs the evals the options pick.
 *
 * @param options - The parsed command line.
 * @param repoRoot - The checkout that holds `apps/mcp` and the generated docs catalog.
 * @returns The folder that holds the report, once every cell has finished.
 */
export const runEvals = Effect.fn("runEvals")(function* (options: EvalOptions, repoRoot: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const unstartable = (message: string) => new EvalsUnstartable({ message });

  for (const [name, value] of [
    ["--repeat", options.repeat],
    ["--concurrency", options.concurrency],
  ] as const) {
    if (!Number.isInteger(value) || value < 1)
      return yield* unstartable(`${name} must be a whole number from 1.`);
  }
  if (!(options.maxBudgetUsd > 0)) return yield* unstartable("--max-budget-usd must be above 0.");
  if (!(options.timeoutMinutes > 0)) return yield* unstartable("--timeout-minutes must be above 0.");
  if (!Number.isInteger(options.reruns) || options.reruns < 0)
    return yield* unstartable("The reruns must be a whole number from 0.");

  const packageRoot = path.join(repoRoot, "tooling/skill-evals");
  const frozenInputs = options.inputsFrom === undefined ? undefined : path.join(options.inputsFrom, "inputs");
  const checkout =
    frozenInputs === undefined
      ? {
          serverBundle: path.join(repoRoot, "apps/mcp/dist/main.mjs"),
          catalogFile: path.join(repoRoot, "apps/docs/src/generated/catalog.json"),
          skillsDirectory: path.join(repoRoot, "apps/mcp/skills"),
          rubricsDirectory: path.join(packageRoot, "rubrics"),
          taskFile: path.join(packageRoot, "tasks.json"),
        }
      : {
          serverBundle: path.join(frozenInputs, "server/main.mjs"),
          catalogFile: path.join(frozenInputs, "catalog.json"),
          skillsDirectory: path.join(frozenInputs, "skills"),
          rubricsDirectory: path.join(frozenInputs, "rubrics"),
          taskFile: path.join(frozenInputs, "tasks.json"),
        };
  const fixtureSource = (name: string) =>
    frozenInputs === undefined
      ? path.join(packageRoot, "fixtures", name)
      : path.join(frozenInputs, "fixtures", name, "source");
  for (const [file, how] of [
    [checkout.serverBundle, "pnpm --filter mcp build"],
    [checkout.catalogFile, "pnpm exec turbo run generate --filter=docs"],
  ] as const) {
    if (!(yield* fs.exists(file).pipe(Effect.orElseSucceed(() => false)))) {
      return yield* unstartable(`${file} is missing. Run \`${how}\` first.`);
    }
  }
  // Read the task file first, so an unknown task fails before the run folder exists.
  const checkoutTasks = yield* loadTasks(checkout.taskFile);
  const unknown = options.tasks.filter((id) => !checkoutTasks.some((task) => task.id === id));
  if (unknown.length > 0) {
    return yield* unstartable(
      `Unknown task ${unknown.join(", ")}. Tasks: ${checkoutTasks.map((task) => task.id).join(", ")}.`
    );
  }

  const command = (executable: string, args: readonly string[]) =>
    runCommand({
      executable,
      args,
      cwd: repoRoot,
      env: scrubEnvironment(process.env, []),
      timeout: Duration.seconds(30),
    }).pipe(
      Effect.mapError((cause) => unstartable(cause.message)),
      Effect.flatMap((run) =>
        succeeded(run)
          ? Effect.succeed(run.stdout.trim())
          : unstartable(`${executable} ${args.join(" ")} failed: ${run.stderr}`)
      )
    );
  const checkoutCommit = yield* command("git", ["rev-parse", "--short", "HEAD"]);
  // The server bundle and the catalog were built from the checkout, or from the commit the pass
  // whose inputs this one takes recorded.
  const serverCommit =
    options.inputsFrom === undefined
      ? checkoutCommit
      : (yield* fs.readFileString(path.join(options.inputsFrom, "freeze.json")).pipe(
          Effect.flatMap(decodeFreeze),
          Effect.mapError((cause) =>
            unstartable(`${options.inputsFrom ?? ""} has no readable freeze: ${cause.message}`)
          )
        )).serverCommit;
  const changed = yield* command("git", ["diff", "HEAD", "--name-only"]);
  const claudeVersion = options.agent === "run" ? yield* command("claude", ["--version"]) : "(not run)";
  const startedAt = DateTime.formatIso(yield* DateTime.now);

  const requested = path.resolve(
    options.out ?? path.join(tmpdir(), "fuse-skill-evals", startedAt.replace(/[:.]/gu, "-"))
  );
  const repoReal = yield* canonicalPath(repoRoot);
  const outReal = yield* canonicalPath(requested);
  // pnpm would install an app inside the checkout as part of the workspace.
  if (isInside(repoReal, outReal)) {
    return yield* unstartable(`--out must be outside the repository, but ${requested} is inside it.`);
  }
  yield* fs
    .makeDirectory(path.dirname(outReal), { recursive: true })
    .pipe(Effect.mapError((cause) => unstartable(cause.message)));
  // A pass never reuses a folder, so no cell can score another pass's app.
  yield* fs
    .makeDirectory(outReal)
    .pipe(
      Effect.mapError((cause) =>
        unstartable(
          cause.reason._tag === "AlreadyExists"
            ? `${requested} already exists. Each pass writes a new folder.`
            : cause.message
        )
      )
    );
  const outDirectory = outReal;

  const forbiddenFolders = [...new Set([repoRoot, repoReal, requested, outDirectory])];
  const scrubbed = scrubEnvironment(process.env, forbiddenFolders);
  const pinnedFuse = options.fuseVersion;
  const pin = yield* pinFuse(pinnedFuse, scrubbed, options.fuseReleaseAge).pipe(
    Effect.mapError((cause) => unstartable(cause.message))
  );
  const environment = pin.env;
  yield* Console.log(`Pinning @elmeragroup/fuse ${pinnedFuse} for every install of the pass`);
  const snapshot = yield* snapshotInputs(checkout, outDirectory).pipe(
    Effect.mapError((cause) => unstartable(cause.message))
  );
  const allTasks = yield* loadTasks(snapshot.taskFile);
  const tasks: readonly Task[] =
    options.tasks.length === 0 ? allTasks : allTasks.filter((task) => options.tasks.includes(task.id));
  const frozenTasks: readonly Task[] =
    options.freezeTasks === undefined
      ? tasks
      : allTasks.filter((task) => options.freezeTasks?.includes(task.id) === true || tasks.includes(task));
  // A with-skill cell whose server lacks a skill its task names cannot start, while its baseline
  // pair still runs a paid agent, so a pass without the skills stops before any cell.
  if (options.arms !== "baseline") {
    const missing = [...new Set(tasks.flatMap((task) => [task.skill, ...task.handsOverTo]))].filter(
      (skill) => !snapshot.inputs.skills.has(`skill://${skill}/SKILL.md`)
    );
    if (missing.length > 0) {
      return yield* unstartable(
        `The with-skill arm needs ${missing.map((skill) => `apps/mcp/skills/${skill}/SKILL.md`).join(", ")}, which this checkout lacks. Restore each file, or run only tasks whose skills are present.`
      );
    }
  }
  const catalogText = yield* fs
    .readFileString(snapshot.inputs.catalogFile)
    .pipe(Effect.mapError((cause) => unstartable(cause.message)));
  yield* Console.log(
    `Resolving ${String(new Set(tasks.map((task) => task.fixture)).size)} fixture(s) in ${outDirectory}`
  );
  // A paid pass of the plan needs every trap task's rubric, since only the blind reading can pass
  // its cells. A free pass may run before the rubrics are written.
  if (options.plan !== undefined && options.agent === "run") {
    const traps = options.plan.tasks;
    yield* loadRubrics(
      snapshot.inputs.rubricsDirectory,
      tasks.flatMap((task) => (traps.includes(task.id) ? [task.id] : []))
    ).pipe(Effect.mapError((cause) => unstartable(cause.message)));
  }
  const frozen = yield* freezeFixtures(
    frozenTasks,
    fixtureSource,
    outDirectory,
    environment,
    lockfilesOf(options.lockfilesFrom, frozenTasks)
  ).pipe(Effect.mapError((cause) => unstartable(cause.message)));

  // Every fixture installs as its cells will, and takes the agent's own add of Fuse, before any
  // cell starts, so a minimum release age that refuses the pin stops the pass before it spends.
  yield* Console.log("Installing each frozen fixture as a cell does, and adding Fuse as an agent does");
  yield* checkCellInstalls(frozen.fixtures, environment, pinnedFuse).pipe(
    Effect.mapError((cause) => unstartable(cause.message))
  );

  const arms = options.arms === "both" ? ARMS : [options.arms];
  const freeze: Freeze = {
    serverCommit,
    fuseVersions: frozen.fuseVersions,
    pinnedFuse,
    environment: {
      claude: claudeVersion,
      node: process.version,
      maxBudgetUsd: options.maxBudgetUsd,
      timeoutMinutes: options.timeoutMinutes,
    },
    hashes: [
      ...snapshot.digests,
      ...frozen.digests,
      ...promptDigests(frozenTasks, arms),
      { name: "pin-fuse.cjs", sha256: sha256Text(pin.text) },
      { name: "checks (tooling/skill-evals/src)", sha256: yield* hashTree(path.join(packageRoot, "src")) },
      ...(options.plan === undefined
        ? []
        : [
            {
              // The file's bytes, so a reformatted plan is another plan.
              name: "plan.json",
              sha256: sha256Text(
                yield* fs
                  .readFileString(path.join(packageRoot, "plan.json"))
                  .pipe(Effect.mapError((cause) => unstartable(cause.message)))
              ),
            },
          ]),
    ].toSorted((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0)),
  };
  yield* recordFreeze(freeze, options.freezeFile, outDirectory).pipe(
    Effect.mapError((cause) => unstartable(cause.message))
  );

  const provenance: RunProvenance = {
    model: options.model,
    checkoutCommit,
    uncommitted: changed === "" ? [] : changed.split("\n"),
    installCommand: INSTALL_COMMAND.exec(catalogText)?.[0],
    claudeVersion,
    inputs: [...snapshot.digests, ...frozen.digests],
    startedAt,
    freeze,
    plan: options.plan,
    execution: {
      mode: options.agent === "run" ? "paid" : "free",
      round: options.round,
      maxBudgetUsd: options.maxBudgetUsd,
      timeoutMinutes: options.timeoutMinutes,
      fuse: pinnedFuse,
    },
    reruns: options.reruns,
  };
  const untouched: Readonly<Record<string, readonly CheckResult[]>> = frozen.untouched;
  const settings: RunSettings = {
    inputs: snapshot.inputs,
    fixtures: frozen.fixtures,
    outDirectory,
    model: options.model,
    maxBudgetUsd: options.maxBudgetUsd,
    agentTimeout: Duration.minutes(options.timeoutMinutes),
    agent: options.agent,
    environment,
    forbidden: [
      ...[repoRoot, repoReal].map((folder) => ({ label: "the checkout", path: folder })),
      ...[requested, outDirectory].map((folder) => ({ label: "the run's folder", path: folder })),
    ],
  };

  // Each repeat of a task is a pair of cells, one per arm; the seed orders the two within it.
  const pairs: ReadonlyArray<readonly CellKey[]> = tasks.flatMap((task) =>
    Array.from({ length: options.repeat }, (_, index) => options.firstRepeat + index).map((repeat) => {
      const order =
        options.armOrderSeed === undefined || arms.length < 2
          ? arms
          : armOrder(options.armOrderSeed, { model: options.model, task: task.id, repeat });
      return order.map((arm) => ({ task, arm, repeat, attempt: 0 }));
    })
  );
  const keys: readonly CellKey[] = pairs.flat();
  yield* Console.log(`Running ${String(keys.length)} cell(s)`);

  // One writer: each write takes the newest snapshot under the lock and replaces each file by
  // rename, so an older snapshot never lands after a newer one.
  const finished = yield* Ref.make<readonly CellResult[]>([]);
  // Cells begun and not yet in `finished`. The report is written when a cell begins as well as when
  // it ends, so a pass stopped mid-cell leaves a cost marked as a subtotal.
  const pending = yield* Ref.make(0);
  const unrecorded = yield* Ref.make<readonly string[]>([]);
  const lock = yield* Semaphore.make(1);
  const replace = (file: string, text: string) =>
    fs.writeFileString(`${file}.tmp`, text).pipe(Effect.andThen(fs.rename(`${file}.tmp`, file)));
  const write = lock
    .withPermits(1)(
      Effect.gen(function* () {
        const record = runRecord(
          provenance,
          untouched,
          yield* Ref.get(finished),
          options.agent === "run" ? yield* Ref.get(pending) : 0,
          keys.length
        );
        const json = yield* encodeJsonText(record);
        yield* replace(path.join(outDirectory, "results.json"), `${json}\n`);
        yield* replace(path.join(outDirectory, "report.md"), renderReport(record, keys));
      })
    )
    .pipe(
      Effect.mapError(
        (cause) => new ReportWriteFailed({ message: `Writing the report failed: ${cause.message}` })
      )
    );
  const checkpoint = write.pipe(
    Effect.catch((cause) => Console.error(`${cause.message}. The next write retries.`))
  );

  // `--concurrency` runs pairs side by side, never the two arms of one pair: the second arm of a
  // pair starts when the first has finished, reruns included, so the seed's order holds.
  yield* Effect.forEach(
    pairs,
    (pair) =>
      Effect.forEach(
        pair,
        (key) =>
          Effect.gen(function* () {
            const attempts: CellResult[] = [];
            for (;;) {
              const cell = yield* runAndLog({ ...key, attempt: attempts.length });
              if (cell === undefined) return;
              attempts.push(cell);
              // The one definition of a finished cell decides whether a rerun is due.
              if (cellState(attempts, options.reruns)._tag !== "rerun-due") return;
            }
          }),
        { concurrency: 1, discard: true }
      ),
    { concurrency: options.concurrency, discard: true }
  );

  function runAndLog(key: CellKey) {
    return Effect.gen(function* () {
      const label = `${key.task.id} ${key.arm} #${String(key.repeat)}${key.attempt === 0 ? "" : ` rerun ${String(key.attempt)}`}`;
      yield* Console.log(`▶ ${label}`);
      yield* Ref.update(pending, (count) => count + 1);
      yield* checkpoint;
      const result = yield* runCell(settings, key).pipe(Effect.result);
      if (result._tag === "Failure") {
        yield* Console.error(`✗ ${label}: ${result.failure.message}`);
        yield* Ref.update(unrecorded, (labels) => [...labels, label]);
        return undefined;
      }
      const cell = result.success;
      yield* Ref.update(finished, (cells) => [...cells, cell]);
      yield* Ref.update(pending, (count) => count - 1);
      yield* checkpoint;
      const passed = cell.checks.filter((check) => check.passed).length;
      const cost = cell.agent?.cost._tag === "known" ? ` $${cell.agent.cost.usd.toFixed(2)}` : "";
      const state =
        cell.outcome._tag === "not-started" || cell.outcome._tag === "unfinished"
          ? `${OUTCOME_VERBS[cell.outcome._tag]}: ${cell.outcome.reason.split("\n")[0] ?? ""}`
          : `${cell.outcome._tag}, ${String(passed)}/${String(cell.checks.length)} checks${cost}`;
      yield* Console.log(`${cell.outcome._tag === "counted" ? "✓" : "✗"} ${label}: ${state}`);
      // pnpm checks a frozen lockfile against the machine's minimum release age when a cell
      // installs, before the cell's agent starts, and refuses every cell alike. The pass stops at
      // the first refusal, so no agent of the pass is paid for against packages it cannot install.
      const notStarted = cell.outcome._tag === "not-started" ? cell.outcome.reason : "";
      if (AGE_REFUSALS.some((code) => notStarted.includes(code))) {
        yield* write;
        return yield* unstartable(
          `This machine's pnpm minimum release age refuses @elmeragroup/fuse@${pinnedFuse} in the cells' lockfile, so the pass stops before any agent starts. Wait until the version is old enough, or rerun with --fuse-release-age allow-pinned to let this one version through.`
        );
      }
      return cell;
    });
  }
  yield* write;
  yield* Console.log(
    `\nReport: ${path.join(outDirectory, "report.md")}\nRecord: ${path.join(outDirectory, "results.json")}`
  );
  const lost = yield* Ref.get(unrecorded);
  if (lost.length > 0) {
    return yield* new ReportWriteFailed({
      message: `The records of ${lost.join(", ")} could not be written.`,
    });
  }
  return { outDirectory, cells: yield* Ref.get(finished), tasks, freeze, execution: provenance.execution };
}, Effect.scoped);

/** Each fixture's lockfile in an earlier pass's folder, or none without one. */
function lockfilesOf(pass: string | undefined, tasks: readonly Task[]): ReadonlyMap<Task["fixture"], string> {
  return new Map(
    pass === undefined
      ? []
      : tasks.map((task) => [task.fixture, `${pass}/inputs/fixtures/${task.fixture}/pnpm-lock.yaml`] as const)
  );
}

/** The freeze file disagrees with the pass, or it could not be read or written. */
class FreezeMismatch extends Schema.TaggedError<FreezeMismatch>()("FreezeMismatch", {
  message: Schema.String,
}) {}

/**
 * Writes the pass's freeze into its folder, and checks it against the freeze file: a missing file
 * gets this freeze, and a file that differs stops the pass before any agent runs.
 */
const recordFreeze = Effect.fn("runEvals.recordFreeze")(function* (
  freeze: Freeze,
  freezeFile: string | undefined,
  outDirectory: string
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const failed = (cause: { readonly message: string }) => new FreezeMismatch({ message: cause.message });
  const text = `${yield* encodeJsonText(freeze).pipe(Effect.mapError(failed))}\n`;
  yield* fs.writeFileString(path.join(outDirectory, "freeze.json"), text).pipe(Effect.mapError(failed));
  if (freezeFile === undefined) return;
  if (!(yield* fs.exists(freezeFile).pipe(Effect.orElseSucceed(() => false)))) {
    yield* fs.writeFileString(freezeFile, text).pipe(Effect.mapError(failed));
    return;
  }
  const recorded = yield* fs.readFileString(freezeFile).pipe(
    Effect.flatMap(decodeFreeze),
    Effect.mapError((cause) =>
      failed({ message: `The freeze ${freezeFile} cannot be read: ${cause.message}` })
    )
  );
  const differences = freezeDifferences(recorded, freeze);
  if (differences.length > 0) {
    return yield* failed({
      message: `This pass would not pool with the freeze ${freezeFile}, so it does not start:\n- ${differences.join("\n- ")}`,
    });
  }
});
