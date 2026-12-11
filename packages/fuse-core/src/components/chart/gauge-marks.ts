/**
 * The shapes a gauge's parts draw, which both renderers' markup and the frame's painters share:
 * the notch every dial layer turns to its places, the solid and ring bands, the needle's turn and
 * hand, the sector's wedge, a zone's band and where an inside ruler's labels sit.
 */
import { arcPath } from "./layout/arc-path";
import { GAUGE_RADII, gaugeAngle, notchCenter, rimBand } from "./layout/gauge";
import type { GaugeBand, NotchLayout } from "./layout/gauge";
import type { Sweep } from "./layout/polar-angle";
import { pathNumber } from "./layout/rounding";

/** The solid band, from its inner radius to the rim. */
export const GAUGE_SOLID: GaugeBand = rimBand(GAUGE_RADII.solidInner);

/** The progress ring's band at the rim of its layer, its ends rounded as the solid fill's. */
export const GAUGE_RING: GaugeBand = rimBand(GAUGE_RADII.ringInner);

/** A zone band's corner radius, in units of its layer's radius. */
export const GAUGE_ZONE_CORNER = 0.012;

/** Where an inside ruler's labels sit, inside its major ticks and a gap. */
export const GAUGE_INSIDE_LABEL = GAUGE_RADII.rulerInside - GAUGE_RADII.majorTick - 0.03;

/**
 * The path every notch draws, centered on 12 o'clock, which each notch turns to its place.
 *
 * @param layout - The notches' layout.
 * @returns The path.
 */
export function notchPath(layout: NotchLayout): string {
  return arcPath({
    innerRadius: GAUGE_RADII.notchInner,
    outerRadius: 1,
    startAngle: -layout.width / 2,
    endAngle: layout.width / 2,
    cornerRadius: layout.corner,
  });
}

/**
 * The turn that carries a notch from 12 o'clock to its place on the sweep.
 *
 * @param sweep - The sweep.
 * @param layout - The notches' layout.
 * @param index - The notch.
 * @returns The `transform`.
 */
export function notchTurn(sweep: Sweep, layout: NotchLayout, index: number): string {
  return `rotate(${pathNumber(sweep.start + notchCenter(layout, index) * sweep.direction)})`;
}

/**
 * The needle's turn to an offset along the sweep.
 *
 * @param sweep - The sweep.
 * @param offset - Degrees from the sweep's start.
 * @returns The `transform`.
 */
export function needleTurn(sweep: Sweep, offset: number): string {
  return `rotate(${pathNumber(gaugeAngle(sweep, offset))})`;
}

/** The needle's hand at 12 o'clock: a line's ends, or a triangle's points. */
export const GAUGE_NEEDLE = {
  base: pathNumber(-GAUGE_RADII.needleBase),
  tip: pathNumber(-GAUGE_RADII.needleTip),
  points: `${pathNumber(-GAUGE_RADII.needleHalfWidth)},${pathNumber(-GAUGE_RADII.needleBase)} ${pathNumber(GAUGE_RADII.needleHalfWidth)},${pathNumber(-GAUGE_RADII.needleBase)} 0,${pathNumber(-GAUGE_RADII.needleTip)}`,
} as const;

/** The sector's wedge as CSS reads it: the conic gradient's start, clockwise from 12 o'clock, and its span. */
export type SectorWedge = { readonly from: string; readonly span: string };

/**
 * The wedge from the sweep's start to an offset.
 *
 * @param sweep - The sweep.
 * @param offset - Degrees from the sweep's start.
 * @returns The wedge.
 */
export function sectorWedge(sweep: Sweep, offset: number): SectorWedge {
  // A counter-clockwise sweep's wedge runs clockwise from the reading back to the start.
  const from = sweep.direction === 1 ? sweep.start : sweep.start - offset;
  return { from: `${pathNumber(from)}deg`, span: `${pathNumber(offset)}deg` };
}
