import { nextFrames } from "./animation-frames";

/**
 * Waits for every running animation and transition, such as an overlay's open zoom. A canceled
 * one, such as a transition a newer one replaced, counts as settled. A scroll-linked animation,
 * such as the chip strip's fades, follows its scroll position and never finishes, so only
 * animations on a document's clock count.
 */
export async function settled(): Promise<void> {
  await Promise.allSettled(
    document
      .getAnimations()
      .filter((animation) => animation.timeline instanceof DocumentTimeline)
      .map((animation) => animation.finished)
  );
}

/**
 * Ends every running animation and transition on the document's clock at once, such as an
 * overlay's open zoom or a stretched exit, and repeats for any the ends start. Base UI unmounts a
 * closed popup when its animations' `finished` promises resolve, so a finished exit runs the same
 * path as one waited out. Use {@link settled} instead where a test samples the motion itself.
 */
export async function finishMotion(): Promise<void> {
  for (let round = 0; round < 5; round += 1) {
    await nextFrames(2);
    const running = document
      .getAnimations()
      .filter(
        (animation) =>
          animation.timeline instanceof DocumentTimeline &&
          animation.playState !== "finished" &&
          animation.effect?.getComputedTiming().endTime !== Infinity
      );
    if (running.length === 0) {
      return;
    }
    for (const animation of running) {
      animation.finish();
    }
    await settled();
  }
}
