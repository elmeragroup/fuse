/**
 * The paid run as data: `plan.json` names the trap tasks, each skill's control task, the models,
 * how many runs each arm gets per model, how many more the rule's one extension adds, the seed that
 * orders the arms within each pair, and how often a contaminated cell is rerun. #1189 fixes these
 * before the first paid run.
 */

import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Schema from "effect/Schema";
import { createHash } from "node:crypto";

import { SkillName } from "./task.ts";
import type { Arm, Task } from "./task.ts";

/** The paid run, as `plan.json` fixes it. */
export const RunPlan = Schema.Struct({
  /** The trap tasks, whose passes the rule compares. */
  tasks: Schema.NonEmptyArray(Schema.NonEmptyString),
  /** Each skill's control task, which measures what the skill costs in turns when it cannot help. */
  controls: Schema.Record(SkillName, Schema.NonEmptyString),
  /** Each model runs every task, so the rule pools over them. */
  models: Schema.NonEmptyArray(Schema.NonEmptyString),
  /** How many runs each arm of each task gets on each model. */
  repeats: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  /** How many more runs per arm and model the rule's one extension adds to a skill's trap tasks. */
  extensionRepeats: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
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
  const skillOf = new Map(tasks.map((task) => [task.id, task.skill]));
  const controls = Object.entries(plan.controls);
  const unknown = [...plan.tasks, ...controls.map(([, id]) => id)].filter((id) => !skillOf.has(id));
  if (unknown.length > 0) return yield* invalid(`it names unknown tasks ${unknown.join(", ")}`);
  const misplaced = controls.filter(([skill, id]) => skillOf.get(id) !== skill || plan.tasks.includes(id));
  if (misplaced.length > 0)
    return yield* invalid(
      `each control must be a task of its own skill and no trap task: ${misplaced.map(([skill, id]) => `${skill} ${id}`).join(", ")}`
    );
  const uncontrolled = [...new Set(plan.tasks.flatMap((id) => skillOf.get(id) ?? []))].filter(
    (skill) => !(skill in plan.controls)
  );
  if (uncontrolled.length > 0) return yield* invalid(`it gives ${uncontrolled.join(", ")} no control task`);
  if (new Set(plan.models).size !== plan.models.length) return yield* invalid("it names a model twice");
  return plan;
});

/**
 * Every task a plan runs: its trap tasks, then each skill's control.
 *
 * @param plan - The plan.
 * @returns The task ids, each once.
 */
export function plannedTasks(plan: RunPlan): readonly string[] {
  return [...new Set([...plan.tasks, ...Object.values(plan.controls)])];
}

/** How many pairs share one balanced arm order: each block of five has two or three pairs of each order. */
const BLOCK = 5;

function digest(text: string): Buffer {
  return createHash("sha256").update(text).digest();
}

/**
 * The order of the two arms in one pair: the pair's repeat of a task on a model. Pairs come in
 * blocks of five repeats. Within each block, two pairs run the skill arm first and three the
 * baseline, or the other way round, and a hash of the seed, the model, the task and the block picks
 * which split and which pairs, so the plan fixes the order and neither arm goes first in most pairs.
 *
 * @param seed - The plan's `armOrderSeed`.
 * @param pair - The model, the task and the repeat, from 1.
 * @returns Both arms, in the order the pair runs them.
 */
export function armOrder(
  seed: string,
  pair: { readonly model: string; readonly task: string; readonly repeat: number }
): readonly [Arm, Arm] {
  const block = Math.floor((pair.repeat - 1) / BLOCK);
  const bytes = digest(`${seed}\n${pair.model}\n${pair.task}\n${String(block)}`);
  const skillFirst = (bytes[0] ?? 0) % 2 === 0 ? 2 : 3;
  // A Fisher-Yates shuffle of the block's five positions, driven by the digest's bytes.
  const positions = Array.from({ length: BLOCK }, (_, index) => index);
  for (let index = BLOCK - 1; index > 0; index -= 1) {
    const swap = (bytes[BLOCK - index] ?? 0) % (index + 1);
    [positions[index], positions[swap]] = [positions[swap] ?? 0, positions[index] ?? 0];
  }
  const rank = positions.indexOf((pair.repeat - 1) % BLOCK);
  return rank < skillFirst ? ["with-skill", "baseline"] : ["baseline", "with-skill"];
}
