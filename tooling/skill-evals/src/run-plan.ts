/**
 * The paid run as `plan.json` fixes it, in the steps the blind reading needs: `--plan` runs the
 * base round, one pass per model, and checks that the passes pool; the reading then decides which
 * skills need the rule's one extension, and `--extend` runs only those cells, from the base round's
 * frozen inputs. Every command that pools passes, the plan, the extension, packaging and the score
 * import, checks them with one validator, `poolPasses`.
 */

import * as Console from "effect/Console";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import { tmpdir } from "node:os";

import { cellKey, cellStates } from "./cell-state.ts";
import { Freeze, freezeDifferences } from "./freeze.ts";
import { pinFuse } from "./fuse-pin.ts";
import { scrubEnvironment } from "./isolation.ts";
import { loadPlan, plannedTasks, RunPlan } from "./plan.ts";
import { preflight } from "./preflight.ts";
import { EvalsUnstartable, runEvals } from "./run-evals.ts";
import type { EvalOptions } from "./run-evals.ts";
import { ARMS, loadTasks } from "./task.ts";
import type { Task } from "./task.ts";
import { poolingProblems } from "./verdict.ts";

/** What the command line sets for a planned run; the plan sets the rest. */
export type PlanOptions = Pick<
  EvalOptions,
  "concurrency" | "maxBudgetUsd" | "timeoutMinutes" | "agent" | "fuseVersion" | "fuseReleaseAge"
> & {
  /** The plan's folder, which must not exist yet: it holds one pass folder per model and round. */
  readonly out: string | undefined;
  /** A freeze recorded before, such as by a `--skip-agent` pass, or `undefined` for the plan's own. */
  readonly freezeFile: string | undefined;
};

const CellRecord = Schema.Struct({
  task: Schema.String,
  arm: Schema.Literals(["with-skill", "baseline"]),
  repeat: Schema.Int,
  attempt: Schema.Int,
  outcome: Schema.Struct({
    _tag: Schema.Literals(["not-started", "unfinished", "set-apart", "counted"]),
    stop: Schema.optional(Schema.Literals(["budget", "timeout", "error"])),
  }),
  scoring: Schema.Struct({
    _tag: Schema.Literals(["scored", "unscored"]),
    reason: Schema.optional(Schema.String),
  }),
  checks: Schema.Array(
    Schema.Struct({ id: Schema.String, name: Schema.String, passed: Schema.Boolean, detail: Schema.String })
  ),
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

/** A cell as pooling, packaging and the import read it back from a pass's `results.json`. */
export type CellRecord = typeof CellRecord.Type;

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
  /** The pass a rescore scored again, which keeps the frozen inputs and the cells' apps. */
  rescoredFrom: Schema.optional(Schema.NonEmptyString),
});

/** A pass's results, read back and checked, with its folder resolved. */
export type ReadPass = {
  /** The folder of the record: the pass, or the rescore that scored it again. */
  readonly directory: string;
  /**
   * The pass's own folder, which holds its frozen inputs and each cell's kept app: the directory
   * itself, or for a rescore the pass it scored. The record's checks are the rescore's.
   */
  readonly kept: string;
  readonly record: typeof PassRecord.Type;
};

/**
 * Reads the passes in these folders back. A folder named twice is refused, links resolved.
 *
 * @param directories - The passes' folders.
 * @returns Each pass's record, with its folder's real path.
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
    const record = yield* fs.readFileString(path.join(real, "results.json")).pipe(
      Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(PassRecord))),
      Effect.mapError((cause) => refused(`${directory} holds no readable pass: ${cause.message}`))
    );
    // A rescore writes its folder inside the pass it scored.
    passes.push({
      directory: real,
      kept: record.rescoredFrom === undefined ? real : path.dirname(real),
      record,
    });
  }
  return passes;
});

/** Passes that pool for a plan, with the plan and the tasks they ran. */
export type Pool = {
  readonly plan: RunPlan;
  readonly tasks: readonly Task[];
  readonly passes: readonly ReadPass[];
};

/**
 * The one validator every command that pools passes uses. Every pass must carry the plan and a
 * freeze equal to the first pass's, and together they must pool for the plan: one base round per
 * model, each task at most once in the extension, run one way, every cell on the pinned Fuse.
 *
 * @param passes - The passes, read back.
 * @returns The plan, the first pass's tasks and the passes, or `EvalsUnstartable` naming every
 *   reason they do not pool.
 */
export const poolPasses = Effect.fn("poolPasses")(function* (passes: readonly ReadPass[]) {
  const path = yield* Path.Path;
  const refused = (message: string) => new EvalsUnstartable({ message });
  const [first, ...others] = passes;
  if (first === undefined) return yield* refused("Name at least one pass folder.");
  const plan = first.record.plan;
  if (plan === undefined) return yield* refused(`${first.directory} was not run from the plan.`);
  const problems = [
    ...others.flatMap((other) =>
      freezeDifferences(first.record.freeze, other.record.freeze).map(
        (difference) => `${other.directory} differs from ${first.directory}: ${difference}`
      )
    ),
    ...poolingProblems(
      plan,
      passes.map(({ record }) => record)
    ),
  ];
  if (problems.length > 0)
    return yield* refused(`These passes do not pool for the plan:\n- ${problems.join("\n- ")}`);
  const tasks = yield* loadTasks(path.join(first.directory, "inputs/tasks.json")).pipe(
    Effect.mapError((cause) => refused(cause.message))
  );
  return { plan, tasks, passes } satisfies Pool;
});

/** The plan's trap tasks, which the preflight and packaging read. */
const trapTasks = (plan: RunPlan, tasks: readonly Task[]) =>
  tasks.filter((task) => plan.tasks.includes(task.id));

/**
 * Runs the plan's base round: the preflight, then every trap and control task, both arms, on each
 * model in turn, with the arm order balanced within each block of five pairs and a contaminated cell
 * rerun. It ends once the passes pool. No verdict follows from scripts alone, so the next step is
 * the blind reading.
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
  yield* runPreflight(packageRoot, trapTasks(plan, tasks), options, repoRoot);
  const directories: string[] = [];
  for (const model of plan.models) {
    yield* Console.log(`\nBase round for ${model}`);
    const pass = yield* runEvals(
      {
        ...options,
        tasks: plannedTasks(plan),
        arms: "both",
        repeat: plan.repeats,
        firstRepeat: 1,
        round: "base",
        freezeTasks: plannedTasks(plan),
        model,
        out: path.join(out, model),
        armOrderSeed: plan.armOrderSeed,
        reruns: plan.reruns,
        freezeFile,
        plan,
        // Every later pass installs the fixtures from the first pass's lockfiles.
        lockfilesFrom: directories[0],
        inputsFrom: undefined,
      },
      repoRoot
    );
    directories.push(pass.outDirectory);
  }
  yield* poolPasses(yield* readPasses(directories));
  yield* Console.log(
    `\nThe base round pools. Package it for the blind reading:\n  pnpm skill-evals ${directories.map((directory) => `--package ${directory}`).join(" ")} --out <dir>`
  );
  return out;
});

/** The plan's preflight with the run's pin: the pin holds, and the planted apps build and pass. */
const runPreflight = Effect.fn("runPlan.preflight")(function* (
  packageRoot: string,
  traps: readonly Task[],
  options: Pick<PlanOptions, "fuseVersion" | "fuseReleaseAge">,
  repoRoot: string
) {
  const unstartable = (cause: { readonly message: string }) =>
    new EvalsUnstartable({ message: cause.message });
  const scrubbed = scrubEnvironment(process.env, [repoRoot]);
  return yield* Effect.scoped(
    pinFuse(options.fuseVersion, scrubbed, options.fuseReleaseAge).pipe(
      Effect.flatMap((pin) => preflight(packageRoot, traps, options.fuseVersion, pin.env))
    )
  ).pipe(Effect.mapError(unstartable));
});

/**
 * The plan's preflight on its own, which costs nothing.
 *
 * @param options - The pinned version and the release-age setting.
 * @param repoRoot - The checkout.
 * @returns Each planted app's checks.
 */
export const preflightCommand = Effect.fn("preflightCommand")(function* (
  options: Pick<PlanOptions, "fuseVersion" | "fuseReleaseAge">,
  repoRoot: string
) {
  const path = yield* Path.Path;
  const packageRoot = path.join(repoRoot, "tooling/skill-evals");
  const unstartable = (cause: { readonly message: string }) =>
    new EvalsUnstartable({ message: cause.message });
  const tasks = yield* loadTasks(path.join(packageRoot, "tasks.json")).pipe(Effect.mapError(unstartable));
  const plan = yield* loadPlan(path.join(packageRoot, "plan.json"), tasks).pipe(Effect.mapError(unstartable));
  return yield* runPreflight(packageRoot, trapTasks(plan, tasks), options, repoRoot);
});

/**
 * Runs the rule's one extension for these trap tasks: on each model, the tasks no extension pass of
 * the plan has run yet, from the base round's frozen inputs and settings, so nothing of the base
 * round is run or paid for again. A task the extension already ran on a model is skipped there.
 * A task whose extension stopped part way is refused, with each cell it left unrun, before any
 * pass starts: the passes pool only when each task runs once in the extension.
 *
 * @param planDirectory - The plan's folder, which holds its base passes and any extension passes.
 * @param taskIds - The trap tasks the verdict asks to extend.
 * @param concurrency - How many pairs run at once.
 * @param repoRoot - The checkout, whose checks must still match the freeze.
 * @returns The new extension passes' folders.
 */
export const extendPlan = Effect.fn("extendPlan")(function* (
  planDirectory: string,
  taskIds: readonly string[],
  concurrency: number,
  repoRoot: string
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const refused = (message: string) => new EvalsUnstartable({ message });
  const entries = yield* fs
    .readDirectory(planDirectory)
    .pipe(Effect.mapError((cause) => refused(cause.message)));
  const folders: string[] = [];
  for (const entry of entries.sort()) {
    const folder = path.join(planDirectory, entry);
    if (yield* fs.exists(path.join(folder, "results.json")).pipe(Effect.orElseSucceed(() => false)))
      folders.push(folder);
  }
  const pool = yield* poolPasses(yield* readPasses(folders));
  const unknown = taskIds.filter((id) => !pool.plan.tasks.includes(id));
  if (taskIds.length === 0 || unknown.length > 0)
    return yield* refused(
      `Name the trap tasks to extend with --task. ${unknown.length > 0 ? `${unknown.join(", ")} are no trap tasks of the plan. ` : ""}Trap tasks: ${pool.plan.tasks.join(", ")}.`
    );
  // A task the extension began on a model and did not finish there cannot be resumed: the passes
  // pool only when each task runs once in the extension. Its missing cells are listed instead.
  const firstRepeat = pool.plan.repeats + 1;
  const repeats = Array.from({ length: pool.plan.extensionRepeats }, (_, index) => firstRepeat + index);
  const runs: Array<{
    readonly model: string;
    readonly base: ReadPass;
    readonly missing: readonly string[];
  }> = [];
  const unfinished: string[] = [];
  for (const model of pool.plan.models) {
    const base = pool.passes.find(
      (pass) => pass.record.model === model && pass.record.execution.round === "base"
    );
    if (base === undefined) return yield* refused(`${planDirectory} has no base round for ${model}.`);
    const extensionCells = pool.passes
      .filter((pass) => pass.record.model === model && pass.record.execution.round === "extension")
      .flatMap((pass) => pass.record.cells);
    const states = cellStates(extensionCells, pool.plan.reruns);
    const extended = new Set(extensionCells.map((cell) => cell.task));
    for (const task of taskIds.filter((id) => extended.has(id)))
      for (const repeat of repeats)
        for (const arm of ARMS) {
          const state = states.get(cellKey({ task, arm, repeat }))?._tag ?? "missing";
          if (state === "missing" || state === "rerun-due")
            unfinished.push(
              `${model} ${task} ${arm} #${String(repeat)}${state === "rerun-due" ? " (a rerun is due)" : ""}`
            );
        }
    runs.push({ model, base, missing: taskIds.filter((id) => !extended.has(id)) });
  }
  if (unfinished.length > 0)
    return yield* refused(
      `The extension stopped before these ${String(unfinished.length)} cell(s) finished, and --extend cannot resume a task it began:\n- ${unfinished.join("\n- ")}`
    );
  const created: string[] = [];
  for (const { model, base, missing } of runs) {
    if (missing.length === 0) {
      yield* Console.log(`The extension already ran ${taskIds.join(", ")} on ${model}.`);
      continue;
    }
    let index = 1;
    while (
      yield* fs
        .exists(path.join(planDirectory, `${model}-extension-${String(index)}`))
        .pipe(Effect.orElseSucceed(() => false))
    )
      index += 1;
    const { freeze, execution } = base.record;
    yield* Console.log(`\nExtension of ${missing.join(", ")} for ${model}`);
    const pass = yield* runEvals(
      {
        tasks: missing,
        arms: "both",
        repeat: pool.plan.extensionRepeats,
        firstRepeat,
        round: "extension",
        freezeTasks: plannedTasks(pool.plan),
        fuseVersion: freeze.pinnedFuse,
        // The base round's installs took this version, so the extension takes it whatever its age.
        fuseReleaseAge: "allow-pinned",
        model,
        concurrency,
        maxBudgetUsd: freeze.environment.maxBudgetUsd,
        timeoutMinutes: freeze.environment.timeoutMinutes,
        out: path.join(planDirectory, `${model}-extension-${String(index)}`),
        agent: execution.mode === "paid" ? "run" : "skip",
        armOrderSeed: pool.plan.armOrderSeed,
        reruns: pool.plan.reruns,
        freezeFile: path.join(planDirectory, "freeze.json"),
        plan: pool.plan,
        lockfilesFrom: base.directory,
        inputsFrom: base.directory,
      },
      repoRoot
    );
    created.push(pass.outDirectory);
  }
  yield* poolPasses(yield* readPasses([...folders, ...created]));
  return created;
});
