/**
 * The paid run as `plan.json` fixes it: one pass per model, then, for a skill that wins by 1 or 2
 * out of 10, the rule's one extension, every pass checked against one freeze, and the rule's verdict
 * over all of them. Pooling also works on passes run apart, as long as they pool.
 */

import * as Console from "effect/Console";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import { tmpdir } from "node:os";

import { Freeze, freezeDifferences, renderFreeze } from "./freeze.ts";
import { pinFuse, resolveCanary } from "./fuse-pin.ts";
import { scrubEnvironment } from "./isolation.ts";
import { loadPlan, plannedTasks, RunPlan } from "./plan.ts";
import { preflight } from "./preflight.ts";
import { EvalsUnstartable, runEvals } from "./run-evals.ts";
import type { EvalOptions } from "./run-evals.ts";
import { loadTasks } from "./task.ts";
import { decideVerdict, extensionTasks, poolingProblems, renderVerdict } from "./verdict.ts";
import type { PassCells, Verdict } from "./verdict.ts";

/** What the command line sets for a planned run; the plan sets the rest. */
export type PlanOptions = Pick<EvalOptions, "concurrency" | "maxBudgetUsd" | "timeoutMinutes" | "agent"> & {
  /** The plan's folder, which must not exist yet: it holds one pass folder per model and round. */
  readonly out: string | undefined;
  /** A freeze recorded before, such as by a `--skip-agent` pass, or `undefined` for the plan's own. */
  readonly freezeFile: string | undefined;
};

/** The verdict was written, and a skill still has a status instead of a verdict. */
export class VerdictOpen extends Schema.TaggedError<VerdictOpen>()("VerdictOpen", {
  message: Schema.String,
}) {}

/** What one pass gives the plan's verdict: its model, how it ran, its cells and its freeze. */
type PooledPass = PassCells & { readonly freeze: Freeze };

/**
 * The verdict file: the verdict, the Fuse versions the cells installed and the freeze the passes
 * share.
 */
function verdictText(verdict: Verdict, passes: readonly PooledPass[]): string {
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
    ...renderVerdict(verdict),
    "",
    `\`@elmeragroup/fuse\` the cells installed: ${versions.map((version) => `\`${version}\``).join(", ") || "none"}.`,
    "",
    ...(passes[0] === undefined ? [] : renderFreeze(passes[0].freeze)),
    "",
  ].join("\n");
}

const openSkills = (verdict: Verdict) =>
  verdict.skills.flatMap((skill) =>
    skill.outcome._tag === "open" ? [`${skill.skill} ${skill.outcome.status}: ${skill.outcome.reason}`] : []
  );

/**
 * Runs every pass the plan names, one model after the other, then the extension the verdict asks
 * for, and writes the verdict over them.
 *
 * @param options - The command line's settings.
 * @param repoRoot - The checkout.
 * @returns The plan's folder, or `VerdictOpen` once the verdict is written while a skill has none.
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
  const everyTask = plannedTasks(plan);
  // One version for the preflight and every pass: the canary the tag names now.
  const scrubbed = scrubEnvironment(process.env, [repoRoot]);
  const fuseVersion = yield* resolveCanary(scrubbed).pipe(Effect.mapError(unstartable));
  yield* Effect.scoped(
    pinFuse(fuseVersion, scrubbed).pipe(
      Effect.flatMap((pin) =>
        preflight(
          packageRoot,
          tasks.filter((task) => plan.tasks.includes(task.id)),
          pin.env
        )
      )
    )
  ).pipe(Effect.mapError(unstartable));
  const passes: PooledPass[] = [];
  // Every later pass installs the fixtures from the first pass's lockfiles.
  let firstPass: string | undefined;
  const round = Effect.fn("runPlan.round")(function* (
    taskIds: readonly string[],
    kind: "base" | "extension"
  ) {
    for (const model of plan.models) {
      yield* Console.log(`\n${kind === "base" ? "Pass" : "Extension"} for ${model}`);
      const pass = yield* runEvals(
        {
          ...options,
          tasks: taskIds,
          arms: "both",
          repeat: kind === "base" ? plan.repeats : plan.extensionRepeats,
          firstRepeat: kind === "base" ? 1 : plan.repeats + 1,
          round: kind,
          freezeTasks: everyTask,
          model,
          out: path.join(out, kind === "base" ? model : `${model}-extension`),
          armOrderSeed: plan.armOrderSeed,
          reruns: plan.reruns,
          freezeFile,
          plan,
          lockfilesFrom: firstPass,
          fuseVersion,
        },
        repoRoot
      );
      passes.push({ model, execution: pass.execution, cells: pass.cells, freeze: pass.freeze });
      firstPass ??= pass.outDirectory;
    }
  });
  yield* round(everyTask, "base");
  let verdict = decideVerdict(plan, tasks, passes);
  const extension = extensionTasks(verdict);
  if (extension.length > 0) {
    yield* Console.log(`\nThe rule extends ${extension.join(", ")} once.`);
    yield* round(extension, "extension");
    verdict = decideVerdict(plan, tasks, passes);
  }
  const file = path.join(out, "verdict.md");
  yield* fs
    .writeFileString(file, verdictText(verdict, passes))
    .pipe(Effect.mapError((cause) => unstartable({ message: `Writing ${file} failed: ${cause.message}` })));
  yield* Console.log(`\nVerdict: ${file}`);
  const open = openSkills(verdict);
  if (open.length > 0) {
    return yield* new VerdictOpen({ message: `${file} holds no verdict for:\n- ${open.join("\n- ")}` });
  }
  return out;
});

const CellRecord = Schema.Struct({
  task: Schema.String,
  arm: Schema.Literals(["with-skill", "baseline"]),
  repeat: Schema.Int,
  attempt: Schema.Int,
  outcome: Schema.Struct({
    _tag: Schema.Literals(["not-started", "unfinished", "set-apart", "counted"]),
  }),
  scoring: Schema.Struct({ _tag: Schema.Literals(["scored", "unscored"]) }),
  checks: Schema.Array(Schema.Struct({ passed: Schema.Boolean })),
  fuseVersion: Schema.optional(Schema.String),
  agent: Schema.optional(
    Schema.Struct({
      run: Schema.Struct({
        model: Schema.optional(Schema.String),
        ending: Schema.Union([
          Schema.TaggedStruct("result", { turns: Schema.Int }),
          Schema.TaggedStruct("no-result", {}),
        ]),
      }),
    })
  ),
});

/** What pooling reads back from a pass's `results.json`. */
const PassRecord = Schema.Struct({
  model: Schema.String,
  freeze: Freeze,
  plan: Schema.optional(RunPlan),
  execution: Schema.Struct({
    fuse: Schema.String,
    mode: Schema.Literals(["paid", "free"]),
    round: Schema.Literals(["base", "extension"]),
    maxBudgetUsd: Schema.Finite,
    timeoutMinutes: Schema.Finite,
  }),
  cells: Schema.Array(CellRecord),
});

/** A pass's results, read back and checked. */
type ReadPass = { readonly directory: string; readonly record: typeof PassRecord.Type };

/**
 * Reads the passes in these folders back. A folder named twice is refused, links resolved.
 *
 * @param directories - The passes' folders.
 * @returns Each pass's record.
 */
export const readPasses = Effect.fn("readPasses")(function* (directories: readonly string[]) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const refused = (message: string) => new EvalsUnstartable({ message });
  const seen = new Map<string, string>();
  const passes: ReadPass[] = [];
  for (const directory of directories) {
    const real = yield* fs
      .realPath(directory)
      .pipe(Effect.mapError((cause) => refused(`${directory}: ${cause.message}`)));
    const earlier = seen.get(real);
    if (earlier !== undefined) return yield* refused(`${directory} and ${earlier} are one pass.`);
    seen.set(real, directory);
    const record = yield* fs.readFileString(path.join(directory, "results.json")).pipe(
      Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(PassRecord))),
      Effect.mapError((cause) => refused(`${directory} holds no readable pass: ${cause.message}`))
    );
    passes.push({ directory, record });
  }
  return passes;
});

/**
 * Pools passes that were run apart and prints the verdict over them. Every pass must carry the
 * plan and a freeze equal to the first pass's, and together they must pool for the plan: one
 * first round per planned model, at most one extension each, run one way.
 *
 * @param directories - The passes' folders, each with its `results.json` and `inputs/tasks.json`.
 * @returns The verdict's markdown, also printed, or `VerdictOpen` once printed while a skill has
 *   none.
 */
export const poolPasses = Effect.fn("poolPasses")(function* (directories: readonly string[]) {
  const path = yield* Path.Path;
  const refused = (message: string) => new EvalsUnstartable({ message });
  const records = yield* readPasses(directories);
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
  const passes: readonly PooledPass[] = records.map(({ record }) => ({
    model: record.model,
    execution: record.execution,
    cells: record.cells,
    freeze: record.freeze,
  }));
  const problems = poolingProblems(plan, passes);
  if (problems.length > 0)
    return yield* refused(`These passes do not pool for the plan:\n- ${problems.join("\n- ")}`);
  const tasks = yield* loadTasks(path.join(first.directory, "inputs/tasks.json")).pipe(
    Effect.mapError((cause) => refused(cause.message))
  );
  const verdict = decideVerdict(plan, tasks, passes);
  const text = verdictText(verdict, passes);
  yield* Console.log(text);
  const open = openSkills(verdict);
  if (open.length > 0) return yield* new VerdictOpen({ message: `No verdict for:\n- ${open.join("\n- ")}` });
  return text;
});

/**
 * The plan's preflight on its own: every correct answer of the plan's trap tasks, against the Fuse
 * version the canary tag names now.
 *
 * @param repoRoot - The checkout.
 * @returns The number of answers checked.
 */
export const preflightCommand = Effect.fn("preflightCommand")(function* (repoRoot: string) {
  const path = yield* Path.Path;
  const packageRoot = path.join(repoRoot, "tooling/skill-evals");
  const unstartable = (cause: { readonly message: string }) =>
    new EvalsUnstartable({ message: cause.message });
  const tasks = yield* loadTasks(path.join(packageRoot, "tasks.json")).pipe(Effect.mapError(unstartable));
  const plan = yield* loadPlan(path.join(packageRoot, "plan.json"), tasks).pipe(Effect.mapError(unstartable));
  const scrubbed = scrubEnvironment(process.env, [repoRoot]);
  const version = yield* resolveCanary(scrubbed).pipe(Effect.mapError(unstartable));
  yield* Console.log(`Pinning @elmeragroup/fuse ${version}`);
  return yield* Effect.scoped(
    pinFuse(version, scrubbed).pipe(
      Effect.flatMap((pin) =>
        preflight(
          packageRoot,
          tasks.filter((task) => plan.tasks.includes(task.id)),
          pin.env
        )
      )
    )
  ).pipe(Effect.mapError(unstartable));
});
