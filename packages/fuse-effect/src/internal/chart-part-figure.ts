// The parts around the plot: the Headline and its value, the Takeaway and the Empty state. Each is
// stateless markup over the consumer's builder, drawn from the chart's derivation and its point.
// Every chart family draws these parts from here.
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { fallbackSlot, readingAt } from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import type { ChartFallback } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import { formatValue } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import type { ValueFormat } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { assertKnownKey } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { Empty } from "../empty";
import type { Core } from "./chart-legend";
import type { TagBuilder } from "./styled";

/** A Headline's options. */
export type ChartHeadlineOptions<Msg, R> = {
  /** The headline's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
};

/** A Takeaway's options. */
export type ChartTakeawayOptions<Msg, R> = {
  /** The takeaway's element, a `p`. */
  readonly element?: TagBuilder<Msg, R, "p"> | undefined;
  /** The takeaway sentence. Interpolated strings and numbers pass, and elements fail the type. */
  readonly text: string | number | readonly (string | number)[];
};

/** The Headline's value's options. */
export type ChartHeadlineValueOptions<Msg, R, K extends string> = {
  /** The value's element, a `span`. */
  readonly element?: TagBuilder<Msg, R, "span"> | undefined;
  /** The series to print. */
  readonly dataKey: K;
  /**
   * The datum to print when nothing is active: the first or last reading, the lowest or highest, or
   * the slot that contains the chart's `now`. Defaults to `last`.
   */
  readonly fallback?: ChartFallback | undefined;
  /** The value format. Defaults to the series' config `format`. */
  readonly format?: ValueFormat | undefined;
};

/** The Empty state's options. */
export type ChartEmptyOptions<Msg, R, RC> = {
  /** The plot cell's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * What Fuse Empty holds, in place of the dictionary's "Ingen data for perioden" as an Empty
   * description.
   */
  readonly content?: View.Content<Msg, RC> | undefined;
};

/** The figure parts a chart's `view` receives beside its marks. */
export type ChartFigureParts<Msg, K extends string> = {
  /**
   * The key figure above the chart, such as `1,78 kr` over `Spotpris nå 16:00–16:15`. Add its
   * children with `.children`: a figure formatted with `formatChartValue` and `formatChartSlot`, or
   * `headlineValue`. The headline's own text takes the theme's heading 2 role, and every child after
   * the first takes the small muted paragraph role.
   */
  readonly headline: <R = never>(options?: ChartHeadlineOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /**
   * The value at the active slot, or the `fallback` value while nothing is active, as exposed text
   * for a Headline, with a visually hidden spoken twin wherever the spoken form differs, such as a
   * negative price.
   */
  readonly headlineValue: <R = never>(
    options: ChartHeadlineValueOptions<Msg, R, K>
  ) => TagBuilder<Msg, R, "span">;
  /**
   * The takeaway in words, such as `Prisen er lavest kl. 03`. Fuse never writes one and never copies
   * it into the description. It takes the theme's default paragraph role.
   */
  readonly takeaway: <R = never>(options: ChartTakeawayOptions<Msg, R>) => TagBuilder<Msg, R, "p">;
  /**
   * Fuse Empty in the plot cell, shown when no slot holds a reading, which covers no rows and rows
   * whose every value is missing. While any slot holds a reading it draws nothing.
   */
  readonly empty: <R = never, RC = never>(
    options?: ChartEmptyOptions<Msg, R, RC>
  ) => TagBuilder<Msg, R | RC, "div"> | null;
};

/**
 * The Headline part.
 *
 * @param h - The view helper.
 * @returns The part.
 */
export const headlinePart =
  <Msg>(h: Html.H<Msg>) =>
  <R = never>(options: ChartHeadlineOptions<Msg, R> = {}): TagBuilder<Msg, R, "div"> =>
    (options.element ?? h.div).attrs(chartPart("headline"));

/**
 * The Takeaway part.
 *
 * @param h - The view helper.
 * @returns The part.
 */
export const takeawayPart =
  <Msg>(h: Html.H<Msg>) =>
  <R = never>(options: ChartTakeawayOptions<Msg, R>): TagBuilder<Msg, R, "p"> =>
    (options.element ?? h.p)
      .attr("data-slot", "chart-takeaway")
      .children(Array.isArray(options.text) ? options.text.join("") : String(options.text));

/**
 * The Empty part, which draws Fuse Empty while the chart holds nothing and nothing otherwise.
 *
 * @param h - The view helper.
 * @param empty - Whether the chart holds nothing.
 * @param noData - The dictionary's words for no data.
 * @returns The part.
 */
export const emptyPart =
  <Msg>(h: Html.H<Msg>, empty: boolean, noData: string) =>
  <R = never, RC = never>(
    options: ChartEmptyOptions<Msg, R, RC> = {}
  ): TagBuilder<Msg, R | RC, "div"> | null =>
    empty
      ? (options.element ?? h.div)
          .attr("data-slot", "chart-empty")
          .children(Empty.Root(h).children(options.content ?? Empty.Description(h).children(noData)))
      : null;

/**
 * The figure parts of one render.
 *
 * @param h - The view helper.
 * @param core - The chart core's parts for this render.
 * @returns The parts.
 */
export const figureParts = <Msg, K extends string>(h: Html.H<Msg>, core: Core): ChartFigureParts<Msg, K> => {
  const { derived } = core;
  return {
    headline: headlinePart(h),
    headlineValue: (options) => {
      const { dataKey, fallback = "last", format } = options;
      assertKnownKey("Chart.ActiveValue", derived.config, dataKey);
      const slot = core.point.slot ?? fallbackSlot(derived.text, dataKey, fallback);
      const reading = slot === null ? undefined : readingAt(derived.text, dataKey, slot);
      const label =
        reading?.kind === "reading"
          ? formatValue(
              derived.text.locale,
              reading.value,
              format ?? derived.config[dataKey]?.format ?? {},
              "full"
            )
          : null;
      return (options.element ?? h.span)
        .attr("data-slot", "chart-active-value")
        .children(
          label === null || label.text === label.spoken
            ? (label?.text ?? null)
            : [
                h.span.attr("aria-hidden", "true").children(label.text),
                h.span.attr("data-spoken", "").children(label.spoken),
              ]
        );
    },
    takeaway: takeawayPart(h),
    empty: emptyPart(h, derived.model.empty, CHART_STRINGS[derived.text.locale].noData),
  };
};
