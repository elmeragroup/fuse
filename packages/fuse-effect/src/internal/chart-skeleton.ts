// The chart's loading sketch, which renders in place of a chart: Fuse Skeleton shapes that readers
// skip, and one Fuse Loader that names the wait.
import type * as Html from "effect/ui/html/Html";

import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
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

/**
 * A loading placeholder that renders in place of a chart, for example while its data loads. Its
 * marks are Fuse Skeleton shapes that readers skip, and one Fuse Loader names the wait.
 *
 * @param h - The consumer's view helper.
 * @param options - The variant, the name and its language, and the element.
 * @returns The placeholder, or the reader that draws it in the nearest provider's language.
 */
export const ChartSkeleton = <Msg, R = never>(h: Html.H<Msg>, options: ChartSkeletonOptions<Msg, R> = {}) => {
  const { variant = "bar", label, locale, key } = options;
  const draw = (name: string) =>
    (options.element ?? h.div).attrs({ "data-slot": "chart-skeleton", "data-variant": variant }).children(
      ...(variant === "bar"
        ? SKELETON_BARS.map((height, index) =>
            // The bars never reorder, so the position is their identity.
            Skeleton(h, {
              element: h.div.key(String(index)).attr("style", `--chart-skeleton-height:${String(height)}%`),
            }).attr("data-slot", "chart-skeleton-mark")
          )
        : [Skeleton(h).attr("data-slot", "chart-skeleton-mark")]),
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
