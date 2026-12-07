/**
 * Whether an animation ends: one with infinite iterations, such as a spinner's, never finishes.
 *
 * @param animation - An animation on the page.
 * @returns Whether its iterations are finite.
 */
export function ends(animation: Animation): boolean {
  return Number.isFinite(animation.effect?.getComputedTiming().iterations ?? 0);
}

/**
 * Waits for every animation on the page that ends to finish or be cancelled. An endless animation
 * runs on, since its `finished` never settles.
 */
export async function animationsSettled(): Promise<void> {
  await Promise.allSettled(
    document
      .getAnimations()
      .filter(ends)
      .map((animation) => animation.finished)
  );
}
