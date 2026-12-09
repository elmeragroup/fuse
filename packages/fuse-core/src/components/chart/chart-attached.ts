/**
 * Where the marks attached to a series sit at a slot, as numbers both renderers place and tween:
 * the series' resting point, a bar's tip, and the center a point mark draws at.
 */
import type { MarkValues, ValueAxis } from "./chart-motion";
import { geometryOf } from "./layout/bar-geometry";
import type { SeriesModel } from "./layout/cartesian-model";
import { ownCenter } from "./layout/coarse-slots";
import { pointAlong, slotCenterAt, snapAcross, valueAt } from "./layout/plot-frame";
import type { PlotFrame } from "./layout/plot-frame";
import type { SlotWindow } from "./layout/slot-window";

/**
 * The value a series draws its point at: the reading, or a stacked series' outer end.
 *
 * @param series - The series.
 * @param slot - The domain slot.
 * @returns The value, or null where the series has no reading.
 */
function pointValue(series: SeriesModel, slot: number): number | null {
  const extent = series.extents[slot];
  if (series.readings[slot]?.kind !== "reading" || extent === null || extent === undefined) return null;
  const [low, high] = extent;
  return low < 0 && high <= 0 ? low : high;
}

/**
 * A series' resting point at a slot, unsnapped, the numbers its attached marks place and tween.
 *
 * @param window - The model's window.
 * @param frame - The layout's frame.
 * @param series - The series.
 * @param slot - The domain slot.
 * @returns The point along the slot axis and across the value axis, or null without a reading.
 */
export function restingPoint(
  window: SlotWindow | null,
  frame: PlotFrame,
  series: SeriesModel,
  slot: number
): readonly [number, number] | null {
  const value = pointValue(series, slot);
  if (window === null || value === null) return null;
  return [slotCenterAt(frame, ownCenter(series, window, slot)), valueAt(frame, value)];
}

/**
 * Draws a point mark's center from its numbers, on the column of the slot's crosshair and the device
 * pixel of its value, as the path's vertex draws.
 *
 * @param frame - The layout's frame.
 * @param along - The unsnapped coordinate along the slot axis.
 * @param across - The unsnapped coordinate along the value axis.
 * @returns The center as SVG `cx` and `cy`.
 */
export function pointCenter(frame: PlotFrame, along: number, across: number): { cx: number; cy: number } {
  const x = pointAlong(frame, along);
  const y = snapAcross(frame, across);
  return frame.orientation === "vertical" ? { cx: x, cy: y } : { cx: y, cy: x };
}

/**
 * A bar's drawn middle along the slot axis, then its tip, in its sub-band, at rest as in motion.
 *
 * @param values - The bar's numbers.
 * @returns The middle and the tip, in plot pixels.
 */
export function barTip(values: MarkValues): [number, number] {
  const geometry = geometryOf(values);
  return [(geometry[0] + geometry[1]) / 2, geometry[3]];
}

/**
 * What each number of a point mark measures, a place along the slot axis then a value, which the
 * loop repeats for a mark that holds several points.
 *
 * @param orientation - Root's orientation.
 * @returns One point's axes.
 */
export function pointAxes(orientation: "vertical" | "horizontal"): ValueAxis[] {
  return orientation === "vertical" ? ["x", "y"] : ["y", "x"];
}
