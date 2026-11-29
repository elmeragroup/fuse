/**
 * Scores a finished pass again with the current checks, without running any agent. A pass keeps
 * every cell's app, without `node_modules`, and the agent's last message, so a check found wrong
 * after a paid pass is fixed and the pass rescored, never paid for twice. The rescore installs each
 * app from its own lockfile under the pass's Fuse pin, runs the current checks, and writes a record
 * beside the old one that pools like a pass, with the checks' hash in its freeze.
 */

import * as Console from "effect/Console";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { TEMPORARY_PREFIX } from "./cell.ts";
import { checkApp } from "./check-app.ts";
import type { CheckResult } from "./checks.ts";
import { outputTail, runCommand, succeeded } from "./command.ts";
import { Freeze, hashTree, sha256Text } from "./freeze.ts";
import { pinFuse } from "./fuse-pin.ts";
import { scrubEnvironment } from "./isolation.ts";
import { encodeJsonText } from "./json-text.ts";
import { RunPlan } from "./plan.ts";
import { EvalsUnstartable } from "./run-evals.ts";
import { loadTasks } from "./task.ts";

const CheckRecord = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  passed: Schema.Boolean,
  detail: Schema.String,
});

const RescoredCell = Schema.Struct({
  task: Schema.String,
  arm: Schema.Literals(["with-skill", "baseline"]),
  repeat: Schema.Int,
  attempt: Schema.Int,
  outcome: Schema.Struct({ _tag: Schema.Literals(["not-started", "unfinished", "set-apart", "counted"]) }),
  scoring: Schema.Struct({
    _tag: Schema.Literals(["scored", "unscored"]),
    reason: Schema.optional(Schema.String),
  }),
  checks: Schema.Array(CheckRecord),
  fuseVersion: Schema.optional(Schema.String),
  agent: Schema.optional(
    Schema.Struct({
      run: Schema.Struct({
        model: Schema.optional(Schema.String),
        ending: Schema.Union([
          Schema.TaggedStruct("result", { turns: Schema.Int, finalMessage: Schema.String }),
          Schema.TaggedStruct("no-result", {}),
        ]),
      }),
    })
  ),
});

type RescoredCell = typeof RescoredCell.Type;

/** What a rescore reads of a pass, and writes back with new checks. */
const ScoredPass = Schema.Struct({
  model: Schema.String,
  plan: Schema.optional(RunPlan),
  execution: Schema.Struct({
    fuse: Schema.String,
    mode: Schema.Literals(["paid", "free"]),
    round: Schema.Literals(["base", "extension"]),
    maxBudgetUsd: Schema.Finite,
    timeoutMinutes: Schema.Finite,
  }),
  freeze: Freeze,
  cells: Schema.Array(RescoredCell),
});

const INSTALL_TIMEOUT = Duration.minutes(5);
const CHECKS_HASH = "checks (tooling/skill-evals/src)";

/** The folder a pass keeps a cell's app in, from the cell's key. */
function appFolder(pass: string, cell: RescoredCell, path: Path.Path): string {
  return path.join(
    pass,
    cell.task,
    `${cell.arm}-${String(cell.repeat)}${cell.attempt === 0 ? "" : `-rerun-${String(cell.attempt)}`}`,
    "app"
  );
}

const tally = (checks: readonly CheckResult[] | RescoredCell["checks"]) =>
  `${String(checks.filter((check) => check.passed).length)}/${String(checks.length)}`;

/**
 * Rescores a pass with the checks in this checkout.
 *
 * @param passDirectory - The pass's folder, with its `results.json` and each cell's app.
 * @param repoRoot - The checkout whose checks and `tasks.json` score the apps.
 * @returns The rescore's folder inside the pass's folder.
 */
export const rescorePass = Effect.fn("rescorePass")(
  function* (passDirectory: string, repoRoot: string) {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const refused = (cause: { readonly message: string }) => new EvalsUnstartable({ message: cause.message });
    const packageRoot = path.join(repoRoot, "tooling/skill-evals");
    const pass = yield* fs.readFileString(path.join(passDirectory, "results.json")).pipe(
      Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(ScoredPass))),
      Effect.mapError((cause) =>
        refused({ message: `${passDirectory} holds no readable pass: ${cause.message}` })
      )
    );
    const taskFile = path.join(packageRoot, "tasks.json");
    const tasks = yield* loadTasks(taskFile).pipe(Effect.mapError(refused));
    const taskText = yield* fs.readFileString(taskFile).pipe(Effect.mapError(refused));
    const checksHash = yield* hashTree(path.join(packageRoot, "src")).pipe(Effect.mapError(refused));
    const pin = yield* pinFuse(
      pass.freeze.pinnedFuse,
      scrubEnvironment(process.env, [repoRoot, passDirectory])
    ).pipe(Effect.mapError(refused));
    yield* Console.log(
      `Rescoring ${String(pass.cells.length)} cell(s) of ${passDirectory} with Fuse ${pass.freeze.pinnedFuse}`
    );

    const rescore = (cell: RescoredCell) =>
      Effect.scoped(
        Effect.gen(function* () {
          const task = tasks.find((entry) => entry.id === cell.task);
          const unscored = (reason: string): RescoredCell => ({
            ...cell,
            scoring: { _tag: "unscored", reason },
            checks: [],
          });
          if (cell.outcome._tag === "not-started") return cell;
          if (task === undefined) return unscored(`tasks.json has no task ${cell.task}`);
          const kept = appFolder(passDirectory, cell, path);
          const root = yield* fs.makeTempDirectoryScoped({ prefix: `${TEMPORARY_PREFIX}rescore-` });
          const app = path.join(root, "app");
          yield* fs.copy(kept, app);
          const install = yield* runCommand({
            executable: "pnpm",
            args: ["install", "--frozen-lockfile"],
            cwd: app,
            env: pin.env,
            timeout: INSTALL_TIMEOUT,
          });
          if (!succeeded(install)) return unscored(`pnpm install failed:\n${outputTail(install, 12)}`);
          const finalMessage =
            cell.agent?.run.ending._tag === "result" ? cell.agent.run.ending.finalMessage : undefined;
          return yield* checkApp(app, task, pin.env, finalMessage).pipe(
            Effect.map((result): RescoredCell => ({
              ...cell,
              scoring: { _tag: "scored" },
              checks: result.checks,
              fuseVersion: result.fuseVersion ?? cell.fuseVersion,
            })),
            Effect.catchTag("ScorerUnavailable", (cause) => Effect.succeed(unscored(cause.message)))
          );
        })
      ).pipe(
        Effect.catchTags({
          PlatformError: (cause) =>
            Effect.succeed<RescoredCell>({
              ...cell,
              scoring: { _tag: "unscored", reason: cause.message },
              checks: [],
            }),
          CommandUnstartable: (cause) =>
            Effect.succeed<RescoredCell>({
              ...cell,
              scoring: { _tag: "unscored", reason: cause.message },
              checks: [],
            }),
        })
      );
    const cells = yield* Effect.forEach(pass.cells, rescore, { concurrency: 2 });

    const stamp = DateTime.formatIso(yield* DateTime.now).replace(/[:.]/gu, "-");
    const out = path.join(passDirectory, `rescore-${stamp}`);
    const hashes = pass.freeze.hashes
      .filter((input) => input.name !== CHECKS_HASH && input.name !== "tasks.json")
      .concat([
        { name: CHECKS_HASH, sha256: checksHash },
        { name: "tasks.json", sha256: sha256Text(taskText) },
      ])
      .toSorted((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0));
    const record = { ...pass, freeze: { ...pass.freeze, hashes }, rescoredFrom: passDirectory, cells };
    const changed = cells.flatMap((cell, index) => {
      const before = pass.cells[index];
      return before === undefined || tally(before.checks) === tally(cell.checks)
        ? []
        : [
            `| ${cell.task} | ${cell.arm} | ${String(cell.repeat)} | ${String(cell.attempt)} | ${tally(before.checks)} | ${tally(cell.checks)} |`,
          ];
    });
    const report = [
      `# Rescore of ${passDirectory}`,
      "",
      `- The checks' hash: \`${checksHash}\`, \`tasks.json\` \`${sha256Text(taskText)}\``,
      `- ${String(cells.filter((cell) => cell.scoring._tag === "unscored" && cell.outcome._tag !== "not-started").length)} cell(s) stayed unscored.`,
      "",
      "Cells whose passing checks changed:",
      "",
      ...(changed.length === 0
        ? ["None."]
        : ["| Task | Arm | Repeat | Attempt | Before | After |", "|---|---|---|---|---|---|", ...changed]),
      "",
    ].join("\n");
    yield* fs.makeDirectory(path.join(out, "inputs"), { recursive: true });
    yield* fs.writeFileString(path.join(out, "inputs/tasks.json"), taskText);
    yield* fs.writeFileString(path.join(out, "results.json"), `${yield* encodeJsonText(record)}\n`);
    yield* fs.writeFileString(path.join(out, "report.md"), report);
    yield* Console.log(`Rescore: ${path.join(out, "report.md")}`);
    return out;
  },
  Effect.scoped,
  Effect.mapError((cause) =>
    cause._tag === "EvalsUnstartable" ? cause : new EvalsUnstartable({ message: cause.message })
  )
);
