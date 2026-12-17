/**
 * The ramp that an Area's `gradient` and `gradient-reverse` variants draw as a mask over the series
 * paint. Both renderers draw it from this one function, so their stops match.
 */
import type { PlotFrame } from "./plot-frame";
import { valueAt, valueShare } from "./plot-frame";
import { rounded } from "./rounding";

/**
 * One stop of the ramp. A `"near"` stop sits at a plot edge, the value end of one side of 0. A
 * `"far"` stop sits on the zero line, the baseline end. The chart sheet paints `gradient` strongest
 * at `"near"` and clear at `"far"`, and `gradient-reverse` the other way round.
 */
export type AreaRampStop = { readonly offset: number; readonly part: "near" | "far" };

/** A `userSpaceOnUse` linear gradient in the plot's pixels, from `x1`/`y1` to `x2`/`y2`. */
export type AreaRamp = {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly stops: readonly AreaRampStop[];
};

/** The digits a stop's offset keeps, a tenth of a pixel on a 1000 px plot. */
const OFFSET_DIGITS = 4;

const edge = (offset: number): AreaRampStop => ({ offset, part: "near" });

/**
 * The ramp across a frame's plot. It runs along the value axis from the axis maximum, down from the
 * top under a vertical frame and in from the right under a horizontal one, and splits at the zero
 * line. A `"far"` stop sits on the zero line, and a `"near"` stop sits at each plot edge the zero
 * line is not on, so the ramp keeps two stops where 0 sits on a plot edge.
 *
 * @param frame - The layout's frame.
 * @returns The gradient's vector and stops.
 */
export function areaRamp(frame: PlotFrame): AreaRamp {
  const { width, height } = frame.box;
  const vertical = frame.orientation === "vertical";
  const zeroShare = valueShare(frame, valueAt(frame, 0)) / 100;
  const zero = rounded(Math.min(1, Math.max(0, zeroShare)), OFFSET_DIGITS);
  const stops: readonly AreaRampStop[] = [
    ...(zero > 0 ? [edge(0)] : []),
    { offset: zero, part: "far" },
    ...(zero < 1 ? [edge(1)] : []),
  ];
  return { x1: vertical ? 0 : width, y1: 0, x2: 0, y2: vertical ? height : 0, stops };
}
