/**
 * The glow of a series that a scale or a threshold paints by value. `Chart.Glow`'s CSS drop-shadow
 * casts one color per series, so a series of several colors glows through an SVG filter instead.
 * It blurs the marks' own pixels, so each halo takes the color of the mark it surrounds. For a
 * mark of one color it draws what `drop-shadow(0 0 <deviation> <color at alpha>)` draws, the
 * function's length being the Gaussian's standard deviation. Both renderers draw the filter from
 * `glowFilter`.
 */
import type { SeriesPaint } from "./chart-paint";

/** A halo: the blur's standard deviation in CSS pixels and the halo's alpha. */
export type Halo = { readonly deviation: number; readonly alpha: number };

/**
 * The user space a series' marks draw in: the box they cover, and how many CSS pixels one unit of
 * it spans, 1 for a plot drawn in pixels and the dial's scale for a dial drawn in its own units.
 */
export type GlowRegion = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly unit: number;
};

/**
 * The halo of a Line or an Area. It matches the 9.5 px full-alpha shadow that `chart.css` gives
 * `chart-line-series` and `chart-area-series` inside `Chart.Glow`, so change both together.
 */
export const PATH_GLOW: Halo = { deviation: 9.5, alpha: 1 };

/**
 * The halo of a Bar. It matches the 8 px half-alpha shadow that `chart.css` gives
 * `chart-bar-series` inside `Chart.Glow`, so change both together.
 */
export const BAR_GLOW: Halo = { deviation: 8, alpha: 0.5 };

/** How far a halo reaches, in standard deviations, before it fades below a 1 % alpha. */
const REACH = 3;

/** A glow filter's region in the marks' user space, the blur's deviation there and the halo's alpha. */
export type GlowFilter = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly deviation: number;
  readonly alpha: number;
};

/**
 * The filter a value-painted series' marks glow through: its region in the marks' user space, past
 * the box by the halo's reach, so a flat line, whose box has no height, still glows, and the blur's
 * deviation in that space.
 *
 * @param region - The space the marks draw in.
 * @param halo - `PATH_GLOW` or `BAR_GLOW`.
 * @returns The filter's region, deviation and alpha.
 */
export function glowFilter(region: GlowRegion, halo: Halo): GlowFilter {
  const deviation = halo.deviation / region.unit;
  const margin = deviation * REACH;
  return {
    x: region.x - margin,
    y: region.y - margin,
    width: region.width + 2 * margin,
    height: region.height + 2 * margin,
    deviation,
    alpha: halo.alpha,
  };
}

/** What a series painted by value writes so that `Chart.Glow` blurs it through its own filter. */
export type ValueGlowWiring = {
  /** The series element's `data-paint`, on which `chart.css` swaps the series' shadow for the filter. */
  readonly paint: "value";
  /** The filter's id. */
  readonly id: string;
  /** The series element's `--_glow`, which `chart.css` applies only inside `Chart.Glow`. */
  readonly url: string;
};

/**
 * The glow wiring of one series.
 *
 * @param paint - The series paint.
 * @param prefix - The series' SVG id prefix.
 * @returns The wiring for a scale or a threshold, or null for a role or a role list, which glow
 *   through the CSS shadow.
 */
export function valueGlowWiring(paint: SeriesPaint, prefix: string): ValueGlowWiring | null {
  if (paint.bins === undefined) return null;
  const id = `${prefix}-glow`;
  return { paint: "value", id, url: `url(#${id})` };
}

/**
 * A plot's glow region: its box, drawn in CSS pixels.
 *
 * @param box - The plot's width and height.
 * @returns The region.
 */
export function plotGlowRegion(box: { readonly width: number; readonly height: number }): GlowRegion {
  return { x: 0, y: 0, width: box.width, height: box.height, unit: 1 };
}
