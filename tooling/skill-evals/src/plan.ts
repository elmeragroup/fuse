/**
 * The paid run as data: `plan.json` names the tasks, the control task, the models, how many runs
 * each arm gets per model, the seed that orders the arms within each pair, and how often a
 * contaminated cell is rerun. #1189 fixes these before the first paid run.
 */

import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Schema from "effect/Schema";
import { createHash } from "node:crypto";

import type { Arm, Task } from "./task.ts";

/** The paid run, as `plan.json` fixes it. */
export const RunPlan = Schema.Struct({
  /** The tasks the run measures, the control among them. */
  tasks: Schema.NonEmptyArray(Schema.NonEmptyString),
  /** The task that measures what a skill costs in turns when it cannot help. */
  control: Schema.NonEmptyString,
  /** Each model runs every task, so the rule pools over them. */
  models: Schema.NonEmptyArray(Schema.NonEmptyString),
  /** How many runs each arm of each task gets on each model. */
  repeats: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  /** The seed of the arm order within each pair, fixed with the plan so the order is too. */
  armOrderSeed: Schema.NonEmptyString,
  /** How many times a contaminated cell is rerun before it counts as a failure. */
  reruns: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
});

/** The paid run, as `plan.json` fixes it. */
export type RunPlan = typeof RunPlan.Type;

/** The plan file could not be read, or it names a task `tasks.json` lacks. */
export class PlanInvalid extends Schema.TaggedError<PlanInvalid>()("PlanInvalid", {
  message: Schema.String,
}) {}

/**
 * Reads the plan and checks it against the tasks.
 *
 * @param file - `plan.json`.
 * @param tasks - The tasks `tasks.json` holds.
 * @returns The plan, or `PlanInvalid` when the file is unreadable, a task is unknown or the control
 *   is not one of the plan's tasks.
 */
export const loadPlan = Effect.fn("plan.load")(function* (file: string, tasks: readonly Task[]) {
  const fs = yield* FileSystem.FileSystem;
  const invalid = (detail: string) => new PlanInvalid({ message: `The plan ${file} is invalid: ${detail}` });
  const text = yield* fs.readFileString(file).pipe(Effect.mapError((cause) => invalid(cause.message)));
  const plan = yield* Schema.decodeEffect(Schema.fromJsonString(RunPlan))(text).pipe(
    Effect.mapError((cause) => invalid(cause.message))
  );
  const unknown = plan.tasks.filter((id) => !tasks.some((task) => task.id === id));
  if (unknown.length > 0) return yield* invalid(`it names unknown tasks ${unknown.join(", ")}`);
  if (!plan.tasks.includes(plan.control))
    return yield* invalid(`its control ${plan.control} is not one of its tasks`);
  if (new Set(plan.models).size !== plan.models.length) return yield* invalid("it names a model twice");
  return plan;
});

/**
 * The order of the two arms in one pair: the pair's repeat of a task on a model. It comes from a
 * hash of the seed and the pair, so the plan fixes it and a rerun of the plan repeats it.
 *
 * @param seed - The plan's `armOrderSeed`.
 * @param pair - The model, the task and the repeat.
 * @returns Both arms, in the order the pair runs them.
 */
export function armOrder(
  seed: string,
  pair: { readonly model: string; readonly task: string; readonly repeat: number }
): readonly [Arm, Arm] {
  const digest = createHash("sha256")
    .update(`${seed}\n${pair.model}\n${pair.task}\n${String(pair.repeat)}`)
    .digest();
  return (digest[0] ?? 0) % 2 === 0 ? ["with-skill", "baseline"] : ["baseline", "with-skill"];
}
