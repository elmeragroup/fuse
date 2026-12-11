// The chart's loading sketch, which renders in place of a chart: Fuse Skeleton shapes that readers
// skip, and one Fuse Loader that names the wait.
import type * as Html from "effect/ui/html/Html";

import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import { SCATTER_SKELETON_DOTS } from "@elmeragroup/fuse-core/components/chart/scatter-chart-marks";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { Loader } from "../loader";
import { Skeleton } from "../skeleton";
import { DEFAULT_LOCALE, makeLocaleReader } from "./locale-reader";
import type { TagBuilder } from "./styled";

const LocaleReader = makeLocaleReader("ChartSkeleton");

/**
 * The bar heights of the placeholder in percent of the plot, 12 bars between 20 and 80 %. The list
 * is fixed, so the server and the client agree.
 */
const SKELETON_BARS = [42, 64, 35, 78, 52, 30, 68, 46, 74, 38, 58, 26] as const;

/** A chart Skeleton's options. */
export type ChartSkeletonOptions<Msg, R> = {
  /** The placeholder's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** The mark the placeholder sketches. Defaults to `bar`. */
  readonly variant?: "bar" | "line" | "area" | undefined;
  /** The loader's name. Defaults to the dictionary's "Laster diagram". */
  readonly label?: string | undefined;
  /** The language of the default name, which wins over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
  /**
   * The key of the `LocaleReader` that draws the default name, unique among the Skeletons of one
   * chart family and variant in the same view. One of each in a view needs none.
   */
  readonly key?: string | undefined;
};

/** A polar family's Skeleton's options: the cartesian ones less the variant, which the family names. */
export type PolarChartSkeletonOptions<Msg, R> = Omit<ChartSkeletonOptions<Msg, R>, "variant">;

/** A pie's or a radial chart's Skeleton's options: the polar ones and the Root's hole. */
export type RingChartSkeletonOptions<Msg, R> = PolarChartSkeletonOptions<Msg, R> & {
  /** The hole as a fraction of the outer radius. Pass Root's `innerRadius`. */
  readonly innerRadius?: number | undefined;
};

/** The sketch of a variant: its marks, with the hole a pie or radial mark leaves, and its loader. */
const skeletonOf = <Msg, R>(
  h: Html.H<Msg>,
  variant: string,
  options: PolarChartSkeletonOptions<Msg, R>,
  hole?: number
) => {
  const { label, locale, key } = options;
  const draw = (name: string) =>
    (options.element ?? h.div).attrs({ "data-slot": "chart-skeleton", "data-variant": variant }).children(
      ...(variant === "bar"
        ? SKELETON_BARS.map((height, index) =>
            // The bars never reorder, so the position is their identity.
            Skeleton(h, {
              element: h.div.key(String(index)).attr("style", `--chart-skeleton-height:${String(height)}%`),
            }).attr("data-slot", "chart-skeleton-mark")
          )
        : variant === "points"
          ? SCATTER_SKELETON_DOTS.map(([left, top], index) =>
              // The dots never reorder, so the position is their identity.
              Skeleton(h, {
                element: h.div
                  .key(String(index))
                  .attr("style", `--chart-skeleton-x:${String(left)};--chart-skeleton-y:${String(top)}`),
              }).attr("data-slot", "chart-skeleton-mark")
            )
          : [
              (hole === undefined
                ? Skeleton(h)
                : Skeleton(h, { element: h.div.attr("style", `--chart-skeleton-hole:${String(hole)}`) })
              ).attr("data-slot", "chart-skeleton-mark"),
            ]),
      Loader(h, { element: h.div.attr("aria-label", name) })
    );
  const known = label ?? (locale === undefined ? undefined : CHART_STRINGS[locale].loading);
  return known === undefined
    ? LocaleReader(h, {
        // The variant keeps each family's reader apart, so Skeletons of several families sit side by side.
        key: key === undefined ? `chart-skeleton:${variant}` : `chart-skeleton:${variant}:${key}`,
        view: (reader) => draw(CHART_STRINGS[reader.locale ?? DEFAULT_LOCALE].loading),
      })
    : draw(known);
};

/**
 * A loading placeholder that renders in place of a chart, for example while its data loads. Its
 * marks are Fuse Skeleton shapes that readers skip, and one Fuse Loader names the wait.
 *
 * @param h - The consumer's view helper.
 * @param options - The variant, the name and its language, and the element.
 * @returns The placeholder, or the reader that draws it in the nearest provider's language.
 */
export const ChartSkeleton = <Msg, R = never>(h: Html.H<Msg>, options: ChartSkeletonOptions<Msg, R> = {}) =>
  skeletonOf(h, options.variant ?? "bar", options);

/**
 * A loading placeholder that renders in place of a RadarChart, such as while its data loads. One
 * Fuse Skeleton hexagon sketches the polygons, and one Fuse Loader names the wait.
 *
 * @param h - The consumer's view helper.
 * @param options - The name and its language, and the element.
 * @returns The placeholder, or the reader that draws it in the nearest provider's language.
 */
export const RadarChartSkeleton = <Msg, R = never>(
  h: Html.H<Msg>,
  options: PolarChartSkeletonOptions<Msg, R> = {}
) => skeletonOf(h, "radar", options);

/**
 * A loading placeholder that renders in place of a ClockChart, such as while its data loads. One
 * Fuse Skeleton annulus sketches the dial, and one Fuse Loader names the wait.
 *
 * @param h - The consumer's view helper.
 * @param options - The name and its language, and the element.
 * @returns The placeholder, or the reader that draws it in the nearest provider's language.
 */
export const ClockChartSkeleton = <Msg, R = never>(
  h: Html.H<Msg>,
  options: PolarChartSkeletonOptions<Msg, R> = {}
) => skeletonOf(h, "clock", options);

/**
 * A loading placeholder that renders in place of a PieChart, for example while its data loads. One
 * Fuse Skeleton disc, with the Root's hole for a donut, sketches the pie, and one Fuse Loader names
 * the wait.
 *
 * @param h - The consumer's view helper.
 * @param options - The hole, the name and its language, and the element.
 * @returns The placeholder, or the reader that draws it in the nearest provider's language.
 */
export const PieChartSkeleton = <Msg, R = never>(
  h: Html.H<Msg>,
  options: RingChartSkeletonOptions<Msg, R> = {}
) => skeletonOf(h, "pie", options, options.innerRadius ?? 0);

/**
 * A loading placeholder that renders in place of a RadialChart, such as while its data loads. One
 * Fuse Skeleton annulus from the Root's hole to the rim sketches the rings, and one Fuse Loader names
 * the wait.
 *
 * @param h - The consumer's view helper.
 * @param options - The hole, the name and its language, and the element.
 * @returns The placeholder, or the reader that draws it in the nearest provider's language.
 */
export const RadialChartSkeleton = <Msg, R = never>(
  h: Html.H<Msg>,
  options: RingChartSkeletonOptions<Msg, R> = {}
) => skeletonOf(h, "radial", options, options.innerRadius ?? 0.3);

/**
 * A loading placeholder that renders in place of a ScatterChart, such as while its data loads. Its
 * dots are Fuse Skeleton shapes that readers skip, and one Fuse Loader names the wait.
 *
 * @param h - The consumer's view helper.
 * @param options - The name and its language, and the element.
 * @returns The placeholder, or the reader that draws it in the nearest provider's language.
 */
export const ScatterChartSkeleton = <Msg, R = never>(
  h: Html.H<Msg>,
  options: PolarChartSkeletonOptions<Msg, R> = {}
) => skeletonOf(h, "points", options);
