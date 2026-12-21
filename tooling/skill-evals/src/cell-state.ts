/**
 * When a cell is finished, the one definition the runner's reruns, the report's counts and the
 * verdict share. A cell is one task, arm and repeat; each run of it is an attempt. A contaminated
 * attempt is rerun until the plan's reruns are used up, and a counted cell whose script checks could
 * not run waits for a rescore. Only a finished cell counts, as a pass or a failure.
 */

import type { Arm } from "./task.ts";

/** What the state reads of one attempt, which a `CellResult` and a cell read back from `results.json` both hold. */
export type AttemptRecord = {
  readonly task: string;
  readonly arm: Arm;
  readonly repeat: number;
  /** 0 for the first run, 1 on for each rerun. */
  readonly attempt: number;
  readonly outcome: { readonly _tag: "not-started" | "unfinished" | "set-apart" | "counted" };
  /** Whether the checks ran. Checks that could not run, as when a rescore cannot install the app, leave the attempt unscored. */
  readonly scoring: { readonly _tag: "scored" | "unscored" };
  readonly checks: ReadonlyArray<{ readonly passed: boolean }>;
};

/** Where a cell stands. */
export type CellState<Attempt extends AttemptRecord> =
  | { readonly _tag: "missing" }
  | {
      /** The last attempt was contaminated, and a rerun is still due. */
      readonly _tag: "rerun-due";
      readonly last: Attempt;
    }
  | {
      /** The last attempt counted but its checks could not run, so the cell waits for a rescore. */
      readonly _tag: "unscored";
      readonly last: Attempt;
    }
  | {
      /** The cell counts: as a pass when its agent finished cleanly and every check passed. */
      readonly _tag: "finished";
      readonly passed: boolean;
      readonly last: Attempt;
    };

/** The key of a cell, which its attempts share. */
export const cellKey = (cell: { readonly task: string; readonly arm: Arm; readonly repeat: number }) =>
  `${cell.task}\n${cell.arm}\n${String(cell.repeat)}`;

/**
 * Where one cell stands after its attempts.
 *
 * @template Attempt - The attempt's shape.
 * @param attempts - Every attempt of the cell, in any order.
 * @param reruns - How many reruns the plan allows a contaminated cell.
 * @returns The cell's state. A run that did not start, did not finish, or stayed contaminated after
 *   its last rerun is finished, as a failure, scored or not.
 */
export function cellState<Attempt extends AttemptRecord>(
  attempts: readonly Attempt[],
  reruns: number
): CellState<Attempt> {
  const last = attempts.reduce<Attempt | undefined>(
    (latest, attempt) => (latest === undefined || attempt.attempt > latest.attempt ? attempt : latest),
    undefined
  );
  if (last === undefined) return { _tag: "missing" };
  // A contaminated attempt never counts, so once its reruns are used up it is a failure, scored or not.
  if (last.outcome._tag === "set-apart")
    return last.attempt < reruns ? { _tag: "rerun-due", last } : { _tag: "finished", passed: false, last };
  // Only a counted run can still pass, so only it waits for its checks.
  if (last.outcome._tag === "counted" && last.scoring._tag === "unscored") return { _tag: "unscored", last };
  const passed =
    last.outcome._tag === "counted" && last.checks.length > 0 && last.checks.every((check) => check.passed);
  return { _tag: "finished", passed, last };
}

/**
 * Every cell's state, by its key.
 *
 * @template Attempt - The attempt's shape.
 * @param attempts - Every attempt of a pass.
 * @param reruns - How many reruns the plan allows a contaminated cell.
 * @returns Each cell's state, by `cellKey`.
 */
export function cellStates<Attempt extends AttemptRecord>(
  attempts: readonly Attempt[],
  reruns: number
): ReadonlyMap<string, CellState<Attempt>> {
  const grouped = new Map<string, Attempt[]>();
  for (const attempt of attempts) {
    const key = cellKey(attempt);
    grouped.set(key, [...(grouped.get(key) ?? []), attempt]);
  }
  return new Map([...grouped].map(([key, group]) => [key, cellState(group, reruns)]));
}
