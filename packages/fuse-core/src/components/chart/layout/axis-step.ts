/**
 * The coarsest of the steps the YAxes mounted in one layout print, or 0 for none.
 *
 * @param steps - Each mounted axis's step, from `valueTickStep`.
 * @returns The largest step, or 0.
 */
export function coarsestAxisStep(steps: Iterable<number>): number {
  let coarsest = 0;
  for (const step of steps) if (step > coarsest) coarsest = step;
  return coarsest;
}
