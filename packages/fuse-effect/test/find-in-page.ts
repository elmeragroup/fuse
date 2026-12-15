import { onTestFinished, vi } from "vitest";

import { pollFrames, useFakeTimeouts } from "../../fuse/test/animation-frames.ts";

/** Whether the renderer has drawn the panel open: `data-open`, with no `hidden` and no starting style. */
export const drawnOpen = (panel: HTMLElement): boolean =>
  panel.hasAttribute("data-open") &&
  !panel.hasAttribute("hidden") &&
  !panel.hasAttribute("data-starting-style");

/**
 * Runs the kit's reveal timer now, its faked `setTimeout` and then its frame, and restores the real
 * timeouts.
 */
const runRevealTimer = (): void => {
  const frame = vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    callback(performance.now());
    return 0;
  });
  try {
    vi.runOnlyPendingTimers();
  } finally {
    frame.mockRestore();
    vi.useRealTimers();
  }
};

/**
 * Sends a find-in-page match to a panel and runs the kit's reveal timer before anything else can
 * run, so no update to the kit's panel args can cancel it.
 *
 * @param panel - The panel the match is in.
 */
export const matchAndRunRevealTimer = (panel: HTMLElement): void => {
  useFakeTimeouts();
  panel.dispatchEvent(new Event("beforematch", { bubbles: true }));
  runRevealTimer();
};

/**
 * Sends a find-in-page match to a hidden-until-found panel and runs the kit's reveal timer as soon
 * as the renderer has drawn the panel open, before the kit's `TrackPanel` and Fuse's found-panel
 * repair receive the new `open`.
 *
 * @param panel - The panel the match is in, while the kit hides it until found.
 * @returns A promise that settles once the timer has run and the panel is drawn open again.
 */
export const matchAndRunRevealTimerAfterOpen = async (panel: HTMLElement): Promise<void> => {
  await new Promise<void>((resolve) => {
    const runTimerOnceOpen = () => {
      if (!drawnOpen(panel)) return;
      set.mockRestore();
      remove.mockRestore();
      runRevealTimer();
      resolve();
    };
    const set = vi.spyOn(panel, "setAttribute").mockImplementation((name, value) => {
      Element.prototype.setAttribute.call(panel, name, value);
      runTimerOnceOpen();
    });
    const remove = vi.spyOn(panel, "removeAttribute").mockImplementation((name) => {
      Element.prototype.removeAttribute.call(panel, name);
      runTimerOnceOpen();
    });
    onTestFinished(() => {
      set.mockRestore();
      remove.mockRestore();
    });
    useFakeTimeouts();
    panel.dispatchEvent(new Event("beforematch", { bubbles: true }));
  });
  await pollFrames(() => drawnOpen(panel), true);
};
