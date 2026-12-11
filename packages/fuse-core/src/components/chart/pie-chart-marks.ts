/**
 * The pie's slices at rest: the look every slice shares, where each slice rests, its path as the
 * server writes it, and the seam a leaving slice collapses onto. Both renderers draw the Pie from
 * these.
 */
import type { PieDrawing } from "./chart-polar-model";
import { arcPath } from "./layout/arc-path";
import { OTHER_KEY } from "./layout/pie";
import type { Sweep } from "./layout/polar-angle";

/** What every slice of a frame shares: the radii, the corner, the sweep and the measured scale. */
export type PieLook = {
  readonly innerRadius: number;
  /** The corner radius as a share of the outer radius. */
  readonly cornerRadius: number;
  /** The sweep the slices fill. */
  readonly sweep: Sweep;
  /** The whole sweep, which the Track fills with the slices' corners. */
  readonly track: Sweep;
};

/** A slice's resting angles, start then end. */
export type SliceTarget = readonly [number, number];

/**
 * The pie's look from its drawing and its corner.
 *
 * @param pie - The pie's drawing.
 * @param cornerRadius - The Pie's corner radius as a share of the outer radius, clamped to 0 to 0.5.
 * @returns The look.
 */
export function lookOf(pie: PieDrawing, cornerRadius: number): PieLook {
  return {
    innerRadius: pie.innerRadius,
    cornerRadius: Math.min(0.5, Math.max(0, cornerRadius)),
    sweep: pie.fill,
    track: pie.track,
  };
}

/**
 * Where each slice rests: its angles, or, for one that draws no arc, zero width where the slice
 * before it ends, so it grows from its own seam when it comes back.
 *
 * @param pie - The pie's drawing.
 * @returns Each slice's resting angles, in the drawing's order.
 */
export function targetsOf(pie: PieDrawing): readonly SliceTarget[] {
  let seam = pie.fill.start;
  return pie.slices.map(({ angles }) => {
    if (angles === null) return [seam, seam] as const;
    seam = angles.end;
    return [angles.start, angles.end] as const;
  });
}

/**
 * A slice's path at rest, as the server writes it.
 *
 * @param look - The pie's look.
 * @param target - The slice's resting angles.
 * @param pad - The slice's pad angle.
 * @returns The path, or an empty string for a slice of zero width.
 */
export function restPath(look: PieLook, target: SliceTarget, pad: number): string {
  const [start, end] = target;
  if (start === end) return "";
  return arcPath({
    innerRadius: look.innerRadius,
    outerRadius: 1,
    startAngle: start,
    endAngle: end,
    padAngle: pad,
    cornerRadius: look.cornerRadius,
  });
}

/**
 * Where a leaving slice collapses: Other's start when it folds into Other, which then grows from
 * there, and otherwise where the next slice that stays now starts, or the sweep's end.
 *
 * @param before - The drawing the slice left.
 * @param after - The new drawing.
 * @param targets - The new drawing's resting angles.
 * @param order - The leaving slice's place in `before`.
 * @returns The angle it collapses onto.
 */
export function collapseAngle(
  before: PieDrawing,
  after: PieDrawing,
  targets: readonly SliceTarget[],
  order: number
): number {
  const key = before.slices[order]?.key ?? "";
  if (after.folds(key)) {
    const other = after.slices.findIndex((slice) => slice.key === OTHER_KEY);
    return targets[other]?.[0] ?? after.fill.end;
  }
  for (const next of before.slices.slice(order + 1)) {
    const place = after.slices.findIndex((slice) => slice.key === next.key);
    if (place !== -1) return targets[place]?.[0] ?? after.fill.end;
  }
  return after.fill.end;
}
