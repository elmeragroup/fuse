"use client";

/**
 * A key step lands at once. The followers draw a `"snap-step"` at once themselves, and the CSS
 * transitions that a step sets off on other parts read the Root's `data-snap`: the slice pop, the
 * ring scale, the dims and the x ticks the slot label covers. The center digits mark their own
 * swap, in `chart-digit-roll.tsx`, as only the text a step changes swaps. A Root sets `data-snap`
 * on its figure while it paints a key step, makes the browser style that paint, and removes the
 * mark at once, so any other change, in the same frame or later, still animates.
 */
import { writeAttribute } from "./chart-dom";

/**
 * Paints a step, and when it snaps, with the figure's `data-snap` set for the style pass over that
 * paint alone.
 *
 * @param figure - The Root's figure, or null before it mounts.
 * @param snap - `"snap"` for a key step, which lands at once, and `"glide"` for any other.
 * @param paint - The step's own writes.
 */
export function paintStep(figure: HTMLElement | null, snap: "snap" | "glide", paint: () => void): void {
  if (figure === null || snap === "glide") {
    paint();
    return;
  }
  writeAttribute(figure, "data-snap", "");
  try {
    paint();
    // Reading a computed style runs the style pass now, which starts or skips the step's transitions
    // under the mark.
    void getComputedStyle(figure).opacity;
  } finally {
    writeAttribute(figure, "data-snap", null);
  }
}
