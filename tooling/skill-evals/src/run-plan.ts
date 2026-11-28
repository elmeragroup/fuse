/**
 * The paid run as `plan.json` fixes it: one pass per model, every pass checked against one freeze,
 * and the rule's verdict over all of them. Pooling also works on passes run apart, as long as their
 * freezes are equal.
 */

import * as Console from "effect/Console";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import { tmpdir } from "node:os";

import { Freeze, freezeDifferences, renderFreeze } from "./freeze.ts";
import { loadPlan, RunPlan } from "./plan.ts";
import { EvalsUnstartable, runEvals } from "./run-evals.ts";
import type { EvalOptions } from "./run-evals.ts";
import { loadTasks } from "./task.ts";
import type { Task } from "./task.ts";
import { decideVerdict, renderVerdict } from "./verdict.ts";
import type { PassCells } from "./verdict.ts";

/** What the command line sets for a planned run; the plan sets the rest. */
export type PlanOptions = Pick<EvalOptions, "concurrency" | "maxBudgetUsd" | "timeoutMinutes" | "agent"> & {
  /** The plan's folder, which must not exist yet: it holds one pass folder per model. */
  readonly out: string | undefined;
  /** A freeze recorded before, such as by a `--skip-agent` pass, or `undefined` for the plan's own. */
  readonly freezeFile: string | undefined;
};

/** What one pass gives the plan's verdict: its model, its cells and its freeze. */
type PooledPass = PassCells & { readonly freeze: Freeze };

/**
 * The verdict file: the verdict, the Fuse versions the cells installed and the freeze the passes
 * share. A setup task installs Fuse itself, so its version is outside the freeze and is listed here,
 * with a warning when the cells did not all install the same one.
 */
function verdictText(tasks: readonly Task[], plan: RunPlan, passes: readonly PooledPass[]): string {
  const versions = [
    ...new Set(
      passes.flatMap((pass) =>
        pass.cells.flatMap((cell) => (cell.fuseVersion === undefined ? [] : [cell.fuseVersion]))
      )
    ),
  ].sort();
  return [
    "# Fuse skill evals: verdict",
    "",
    ...renderVerdict(decideVerdict(plan, tasks, passes)),
    "",
    `\`@elmeragroup/fuse\` the cells installed: ${versions.map((version) => `\`${version}\``).join(", ") || "none"}.${versions.length > 1 ? " **The cells did not all install one version**, so they did not all measure the same package." : ""}`,
    "",
    ...(passes[0] === undefined ? [] : renderFreeze(passes[0].freeze)),
    "",
  ].join("\n");
}

/**
 * Runs every pass the plan names, one model after the other, and writes the verdict over them.
 *
 * @param options - The command line's settings.
 * @param repoRoot - The checkout.
 * @returns The plan's folder.
 */
export const runPlan = Effect.fn("runPlan")(function* (options: PlanOptions, repoRoot: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const packageRoot = path.join(repoRoot, "tooling/skill-evals");
  const unstartable = (cause: { readonly message: string }) =>
    new EvalsUnstartable({ message: cause.message });
  const tasks = yield* loadTasks(path.join(packageRoot, "tasks.json")).pipe(Effect.mapError(unstartable));
  const plan = yield* loadPlan(path.join(packageRoot, "plan.json"), tasks).pipe(Effect.mapError(unstartable));
  const startedAt = DateTime.formatIso(yield* DateTime.now).replace(/[:.]/gu, "-");
  const out = path.resolve(options.out ?? path.join(tmpdir(), "fuse-skill-evals", `plan-${startedAt}`));
  if (yield* fs.exists(out).pipe(Effect.orElseSucceed(() => false))) {
    return yield* new EvalsUnstartable({ message: `${out} already exists. Each plan writes a new folder.` });
  }
  const freezeFile = options.freezeFile ?? path.join(out, "freeze.json");
  const passes: PooledPass[] = [];
  // Every later pass installs the fixtures from the first pass's lockfiles.
  let firstPass: string | undefined;
  for (const model of plan.models) {
    yield* Console.log(`\nPass for ${model}`);
    const pass = yield* runEvals(
      {
        ...options,
        tasks: plan.tasks,
        arms: "both",
        repeat: plan.repeats,
        model,
        out: path.join(out, model),
        armOrderSeed: plan.armOrderSeed,
        reruns: plan.reruns,
        freezeFile,
        plan,
        lockfilesFrom: firstPass,
      },
      repoRoot
    );
    passes.push({ model, cells: pass.cells, freeze: pass.freeze });
    firstPass ??= pass.outDirectory;
  }
  const file = path.join(out, "verdict.md");
  yield* fs
    .writeFileString(file, verdictText(tasks, plan, passes))
    .pipe(Effect.mapError((cause) => unstartable({ message: `Writing ${file} failed: ${cause.message}` })));
  yield* Console.log(`\nVerdict: ${file}`);
  return out;
});

/** What pooling reads back from a pass's `results.json`. */
const PassRecord = Schema.Struct({
  model: Schema.String,
  freeze: Freeze,
  plan: Schema.optional(RunPlan),
  cells: Schema.Array(
    Schema.Struct({
      task: Schema.String,
      arm: Schema.Literals(["with-skill", "baseline"]),
      repeat: Schema.Int,
      attempt: Schema.Int,
      outcome: Schema.Struct({
        _tag: Schema.Literals(["not-started", "unfinished", "set-apart", "counted"]),
      }),
      checks: Schema.Array(Schema.Struct({ passed: Schema.Boolean })),
      fuseVersion: Schema.optional(Schema.String),
      agent: Schema.optional(
        Schema.Struct({
          run: Schema.Struct({
            ending: Schema.Union([
              Schema.TaggedStruct("result", { turns: Schema.Finite }),
              Schema.TaggedStruct("no-result", {}),
            ]),
          }),
        })
      ),
    })
  ),
});

/**
 * Pools passes that were run apart and prints the verdict over them. Every pass must carry the
 * plan and a freeze equal to the first pass's; one that differs is refused.
 *
 * @param directories - The passes' folders, each with its `results.json` and `inputs/tasks.json`.
 * @returns The verdict's markdown, also printed.
 */
export const poolPasses = Effect.fn("poolPasses")(function* (directories: readonly string[]) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const refused = (message: string) => new EvalsUnstartable({ message });
  const records = yield* Effect.forEach(
    directories,
    (directory) =>
      fs.readFileString(path.join(directory, "results.json")).pipe(
        Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(PassRecord))),
        Effect.mapBoth({
          onFailure: (cause) => refused(`${directory} holds no readable pass: ${cause.message}`),
          onSuccess: (record) => ({ directory, record }),
        })
      ),
    { concurrency: 1 }
  );
  const [first, ...others] = records;
  if (first === undefined) return yield* refused("Name at least one pass folder.");
  const plan = first.record.plan;
  if (plan === undefined) return yield* refused(`${first.directory} was not run from the plan.`);
  for (const other of others) {
    const differences = freezeDifferences(first.record.freeze, other.record.freeze);
    if (differences.length > 0) {
      return yield* refused(
        `${other.directory} does not pool with ${first.directory}:\n- ${differences.join("\n- ")}`
      );
    }
  }
  const tasks = yield* loadTasks(path.join(first.directory, "inputs/tasks.json")).pipe(
    Effect.mapError((cause) => refused(cause.message))
  );
  const text = verdictText(
    tasks,
    plan,
    records.map(({ record }) => ({ model: record.model, cells: record.cells, freeze: record.freeze }))
  );
  yield* Console.log(text);
  return text;
});
