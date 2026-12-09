/**
 * The paint of a Line or an Area. A role paints the series' own color.
 * A role list is decorative and runs along the slot axis. A scale or a threshold follows the value:
 * one `userSpaceOnUse` gradient along the value axis with hard stops at the bin edges or at the
 * threshold, so the stroke and the fill take the step of the value they pass, and a riser crosses
 * the steps between its ends. An edge outside the frame's domain clamps to the frame's end, so a
 * threshold above every drawn value paints the whole path in its lower step.
 */
import type { SeriesPaint } from "./chart-paint";
import { valueAt } from "./layout/plot-frame";
import type { PlotFrame } from "./layout/plot-frame";

/** One gradient stop: its offset, 0 to 1, and its paint. */
export type PathPaintStop = { readonly offset: number; readonly paint: string };

/** A path's gradient: its stops, and its end in user space from the plot's top left corner. */
export type PathGradient = {
  readonly stops: readonly PathPaintStop[];
  readonly x2: number;
  readonly y2: number;
};

/**
 * The stops of a scale's or a threshold's steps along the value axis, from the gradient's start at
 * the plot's top or left.
 */
function scaleStops(paint: SeriesPaint, ramp: readonly string[], frame: PlotFrame): PathPaintStop[] {
  const { edges } = paint;
  if (edges.length === 0) return [{ offset: 0, paint: paint.base }];
  const length = frame.orientation === "vertical" ? frame.box.height : frame.box.width;
  const share = (value: number) =>
    length === 0 ? 0 : Math.min(1, Math.max(0, valueAt(frame, value) / length));
  // Step k lies between edge k − 1 and edge k, which a vertical frame draws from the bottom up.
  const regions = ramp.map((step, index) => ({
    step,
    low: index === 0 ? Number.NEGATIVE_INFINITY : (edges[index - 1] ?? 0),
    high: index === ramp.length - 1 ? Number.POSITIVE_INFINITY : (edges[index] ?? 0),
  }));
  const ordered = frame.orientation === "vertical" ? regions.toReversed() : regions;
  return ordered.flatMap(({ step, low, high }) => {
    const ends = [
      share(Number.isFinite(low) ? low : -Number.MAX_VALUE),
      share(Number.isFinite(high) ? high : Number.MAX_VALUE),
    ];
    const [start = 0, end = 0] = ends.toSorted((a, b) => a - b);
    return [
      { offset: start, paint: step },
      { offset: end, paint: step },
    ];
  });
}

/**
 * The gradient a series path paints from, or null for a single role, which paints through the
 * series' own color.
 *
 * @param paint - The series paint.
 * @param frame - The frame the path draws in.
 * @returns The gradient, or null.
 */
export function pathGradient(paint: SeriesPaint, frame: PlotFrame): PathGradient | null {
  const vertical = frame.orientation === "vertical";
  const { width, height } = frame.box;
  if (paint.stops !== undefined) {
    // A role list runs along the slot axis, decoration that follows no value.
    const list = paint.stops;
    return {
      stops: list.map((stop, index) => ({ offset: index / Math.max(1, list.length - 1), paint: stop })),
      ...(vertical ? { x2: width, y2: 0 } : { x2: 0, y2: height }),
    };
  }
  if (paint.ramp !== undefined) {
    return {
      stops: scaleStops(paint, paint.ramp, frame),
      ...(vertical ? { x2: 0, y2: height } : { x2: width, y2: 0 }),
    };
  }
  return null;
}

/**
 * Whether a series paints through a gradient.
 *
 * @param paint - The series paint.
 * @returns Whether `pathGradient` returns one.
 */
export function hasPathPaint(paint: SeriesPaint): boolean {
  return paint.stops !== undefined || paint.ramp !== undefined;
}
