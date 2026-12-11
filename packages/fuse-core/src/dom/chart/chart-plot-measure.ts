/**
 * Reads a chart's plot element: its box in layout CSS pixels and the bar spacing it inherits, and
 * whether a new reading draws the same marks as the last. A renderer owns when it reads.
 */
import { sameSnapping } from "../../components/chart/layout/plot-frame";
import type { BarMetrics, ChartPlot } from "../../components/chart/layout/plot-frame";

/** One custom property in CSS pixels or as a share. Registered properties compute to `px` or `%`. */
function lengthOf(style: CSSStyleDeclaration, name: string): number {
  const value = Number.parseFloat(style.getPropertyValue(name));
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

/**
 * Reads the bar spacing an element inherits, from `--chart-band-gap`, `--chart-bar-gap` and
 * `--chart-bar-seam` as Root, a BarGroup or the Bar itself sets them.
 *
 * @param element - The element whose computed style holds the spacing.
 * @param style - The element's computed style, when the caller has it already.
 * @returns The spacing in CSS pixels, the band gap as a share.
 */
export function readBarMetrics(element: Element, style = getComputedStyle(element)): BarMetrics {
  return {
    bandGap: Math.min(1, lengthOf(style, "--chart-band-gap") / 100),
    barGap: lengthOf(style, "--chart-bar-gap"),
    seam: lengthOf(style, "--chart-bar-seam"),
  };
}

/**
 * Whether two spacings draw the same bars.
 *
 * @param a - One spacing.
 * @param b - The other.
 * @returns Whether every field matches.
 */
export function sameMetrics(a: BarMetrics, b: BarMetrics): boolean {
  return a.bandGap === b.bandGap && a.barGap === b.barGap && a.seam === b.seam;
}

/** A plot's size in layout CSS pixels, which no transform scales. */
export type LayoutSize = { readonly width: number; readonly height: number };

/**
 * How far a computed length may lie from the layout's own: the style serializes about three
 * decimals, so a layout size that differs by more is from an older layout.
 */
const SERIALIZED = 0.001;

/**
 * Reads the plot box and the bar spacing from the plot element. Its size is the layout's, which a
 * transformed ancestor leaves alone, so SVG user units stay CSS pixels inside a scaled wrapper.
 * The ResizeObserver's content box holds the layout size in full precision, so a fractional plot,
 * such as one beside a value axis, keeps the size its HTML shares resolve against. Before the
 * observer reports, and while the layout has moved on since it last did, the computed size stands.
 *
 * @param element - The plot element.
 * @param observed - The layout size a ResizeObserver last reported for it, or null before one.
 * @returns The measured plot.
 */
export function measureElement(element: HTMLElement, observed: LayoutSize | null): ChartPlot {
  const style = getComputedStyle(element);
  const rect = element.getBoundingClientRect();
  const computed = {
    width: Number.parseFloat(style.width) || rect.width,
    height: Number.parseFloat(style.height) || rect.height,
  };
  const current =
    observed !== null &&
    Math.abs(observed.width - computed.width) <= SERIALIZED &&
    Math.abs(observed.height - computed.height) <= SERIALIZED;
  const size = current ? observed : computed;
  return {
    box: {
      width: size.width,
      height: size.height,
      dpr: window.devicePixelRatio || 1,
      left: rect.left,
      top: rect.top,
    },
    metrics: readBarMetrics(element, style),
  };
}

/**
 * Whether two measurements draw the same marks. The marks snap to device pixels from the plot's
 * origin, so a scroll by whole device pixels keeps the old measurement and renders nothing. A size
 * the computed style serialized and the observer's full-precision report of it are one size, so
 * the observer's first report draws nothing again, under a transform too.
 *
 * @param a - The last measurement, or null before the first.
 * @param b - The new measurement.
 * @returns Whether the marks drawn for `a` stand for `b`.
 */
export function samePlot(a: ChartPlot | null, b: ChartPlot): boolean {
  return a !== null && sameSnapping(a.box, b.box, SERIALIZED) && sameMetrics(a.metrics, b.metrics);
}
