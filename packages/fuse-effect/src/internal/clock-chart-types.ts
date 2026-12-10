// The ClockChart's props, the options each of its parts takes and the parts its `view` receives.
import type * as View from "effect/ui/View";

import type {
  ChartClockCycle,
  ChartClockInterval,
  ChartCurve,
  ChartDatum,
  ChartFallback,
  ChartInstant,
  ChartKeyOf,
  ChartPeriod,
  ChartRowOf,
  ChartTone,
  ChartX,
  ValueFormat,
  XFormat,
} from "@elmeragroup/fuse-core/components/chart/chart-types";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import type { SvgBuilder } from "./bespoke-svg";
import type { ChartConfig } from "./chart-config";
import type { ChartName } from "./chart-model";
import type { ChartTooltipTotalOptions } from "./chart-tooltip";
import type { ChartPolarTooltipOptions, PolarLayerOptions, PolarTooltipContent } from "./polar-item-parts";
import type { PolarEvents } from "./polar-model";
import type { PolarSeriesParts } from "./polar-series-parts";
import type { TagBuilder } from "./styled";

/** Root's props, as React Fuse's `ClockChart.Root` takes them. */
export type ClockChartProps<
  Row extends ChartRowOf<Row>,
  C extends ChartConfig,
  Cy extends ChartClockCycle,
> = {
  /**
   * The rows, one per slot. A row outside the period throws `row-outside-period` in development.
   * With no reading the chart shows `empty` and has no tab stop.
   */
  readonly data: readonly Row[];
  /**
   * Keyed by series, as in `Chart`, with its cartesian fields: `stack`, a series `interval` that
   * nests in the cycle, `projectedFrom`, `qualityKey`, `missing` and a threshold `color`. Its
   * `barVariant` is `"default"` or `"gradient"`. A threshold color paints each wedge by its own
   * value's side. Add a dashed `referenceLine` at the threshold to draw the ring the colors split at.
   */
  readonly config: C;
  /** The instant column. Each row starts a slot. */
  readonly xKey: ChartKeyOf<Row, ChartInstant>;
  /**
   * The dial: a day from midnight, an ISO week from Monday 00:00 or a year from 1 January, in
   * Root's zone, whose start sits at 12 o'clock. Every slot takes an equal angle, so a 25-hour day
   * draws 25 equal slots.
   */
  readonly cycle: Cy;
  /** The slot length, which nests in the cycle. */
  readonly interval: ChartClockInterval<Cy>;
  /**
   * Exactly one cycle. Defaults to the cycle that holds `now`, else the first row's. A live feed
   * filters its rows on the cycle, since a row outside it throws in development.
   */
  readonly period?: ChartPeriod | undefined;
  /**
   * The current instant, which sets `now`'s hand, the pending readings after it and
   * `fallback: "now"`. A live day draws up to `now`.
   */
  readonly now?: ChartInstant | undefined;
  /** The IANA zone of the data's market. Defaults to the nearest `LocaleProvider`'s zone. */
  readonly timeZone?: string | undefined;
  /** The slot label format of options, tooltips and the table. */
  readonly xFormat?: XFormat | undefined;
  /**
   * How the series of a stack id add up. `"diverging"` stacks negative values apart from positive
   * ones. `"expand"` scales each slot's stack to a total of 1, so each part reads as its share.
   */
  readonly stackOffset?: "diverging" | "expand" | undefined;
  /**
   * `"zero"` puts 0 in the radius domain, and `"none"` fits the data. A `column` or an `area` under
   * `"none"` throws `baseline-required`, since each draws its value as the length from 0.
   */
  readonly yBaseline?: "zero" | "none" | undefined;
  /** Values the radius domain must hold, such as a threshold. */
  readonly yInclude?: readonly number[] | undefined;
  /** The hole's radius as a share of the dial's, where the domain's minimum sits. Defaults to 0.3. */
  readonly innerRadius?: number | undefined;
  /**
   * How a value's radius grows. `"radial"` keeps area true, so a ring twice the value covers twice
   * the area, and `"linear"` keeps radius true, so a negative value hangs inward from the zero ring.
   */
  readonly radiusScale?: "radial" | "linear" | undefined;
  /**
   * The slot that is active before any pointer or key moves. Root reads the x once, at mount. If the
   * dial has no slot at that x yet, the slot turns active when the dial first has one, unless a
   * reader has already moved the active slot. While the slot is active by default, the tooltip opens
   * only while enough of the plot shows.
   */
  readonly defaultActiveX?: ChartInstant | undefined;
  /** The selected series, which the others dim against, or null. */
  readonly selectedKey?: (keyof C & string) | null | undefined;
  /**
   * `"none"` turns off the entrance, in which each slot rises from its base as a clockwise wedge
   * opens the first time the chart comes into view.
   */
  readonly intro?: "none" | undefined;
  /** `"past"` fades the Column wedges whose slot ended before `now`. */
  readonly fade?: "past" | undefined;
  /** Replaces the generated description verbatim. */
  readonly description?: string | undefined;
  /** The locale. Defaults to the nearest `LocaleProvider`'s, else `en-US`. */
  readonly locale?: SupportedLocale | undefined;
};

/** The chart's name: a label, a heading's id, or both. */
export type ClockChartName = ChartName;

/** A series layer's options: its series and its `svg`. */
export type ClockChartSeriesOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /** The series the layer draws, a config key. An unknown key throws `unknown-key`. */
  readonly dataKey: string;
};

/** The Line's options. */
export type ClockChartLineOptions<Msg, R> = ClockChartSeriesOptions<Msg, R> & {
  /**
   * The line's look. `"dashed"` dashes the whole line, `"flowing"` runs its dashes along it, which
   * reduced motion stops, and `"quiet"` draws a thin, faint line for a reference series such as
   * last week. Defaults to `"default"`.
   */
  readonly variant?: "default" | "dashed" | "flowing" | "quiet" | undefined;
  /** The curve through the readings round the dial. Defaults to `"monotone"`. */
  readonly curve?: ChartCurve | undefined;
};

/** The Area's options. */
export type ClockChartAreaOptions<Msg, R> = ClockChartSeriesOptions<Msg, R> & {
  /**
   * The fill's look. `"gradient"` fades from the value toward the zero ring, and `"gradient-reverse"`
   * fades the other way. `"solid"` fills at `--chart-area-opacity`, and `"dotted"`, `"lines"` and
   * `"hatched"` fill with a texture of the series color. Defaults to `"gradient"`.
   */
  readonly variant?: "gradient" | "gradient-reverse" | "solid" | "dotted" | "lines" | "hatched" | undefined;
  /** The curve along the area's edge. Pass the Line's curve, so the fill's edge meets the line. */
  readonly curve?: ChartCurve | undefined;
};

/** The Column's options. */
export type ClockChartColumnOptions<Msg, R> = ClockChartSeriesOptions<Msg, R> & {
  /**
   * The slots to emphasize. `"now"` selects the slot that holds Root's `now`, and `"max"` and
   * `"min"` select every tied slot. An x string throws `x-type-mismatch`.
   */
  readonly emphasis?: ChartDatum | undefined;
  /** The word the option appends to an emphasized slot. Defaults to the dictionary's "uthevet". */
  readonly emphasisLabel?: string | undefined;
};

/** The Dots' options. */
export type ClockChartDotsOptions<Msg, R> = ClockChartSeriesOptions<Msg, R> & {
  /** The dot's look. `"ring"` is hollow and `"halo"` sits in a faint halo. */
  readonly variant?: "default" | "ring" | "halo" | undefined;
};

/** The Marker's options. */
export type ClockChartMarkerOptions<Msg, R> = ClockChartSeriesOptions<Msg, R> & {
  /** The slots to mark. An x string throws `x-type-mismatch`. */
  readonly at: ChartDatum;
  /**
   * The dot's look. `"ring"` is hollow, `"halo"` sits in a faint halo, and `"ping"` sends a ring out
   * from the dot once a second.
   */
  readonly variant?: "default" | "ring" | "halo" | "ping" | undefined;
};

/** The ValueLabel's options: its Marker's series and slots, and its format. */
export type ClockChartValueLabelOptions<Msg, R> = {
  /** The labels' element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** The Marker's series. */
  readonly dataKey: string;
  /** The Marker's slots. */
  readonly at: ChartDatum;
  /** The value format. Defaults to the series' config `format`. */
  readonly format?: ValueFormat | undefined;
};

/** The ActiveDot's options. */
export type ClockChartActiveDotOptions<Msg, R> = ClockChartSeriesOptions<Msg, R> & {
  /**
   * The dot's look. `"ring"` is hollow, `"halo"` sits in a faint halo, and `"ping"` sends a ring out
   * from the dot once a second.
   */
  readonly variant?: "default" | "ring" | "halo" | "ping" | undefined;
};

/** The Grid's options. */
export type ClockChartGridOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /** The rings' and spokes' line style. The zero ring stays solid. Defaults to `"solid"`. */
  readonly variant?: "solid" | "dashed" | undefined;
};

/** The Scrubber's options. */
export type ClockChartScrubberOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /** `"line"` draws a hand through the active slot, and `"band"` its whole sector. Defaults to `"line"`. */
  readonly variant?: "line" | "band" | undefined;
};

/** The AngleAxis' options. */
export type ClockChartAngleAxisOptions<Msg, R> = {
  /** The layer's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * The label format. Defaults to the cycle's own: hours, weekdays or months. The labels thin by one
   * stride for the whole dial. Each label follows its slot, so on a 25-hour day 06 sits at 100.8°
   * and the repeated 02 labels once.
   */
  readonly format?: XFormat | undefined;
};

/** The RadiusAxis' options. */
export type ClockChartRadiusAxisOptions<Msg, R> = {
  /** The layer's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * The tick label format. Defaults to the first series' `format`. The values show beside the 12
   * o'clock spoke, or the 6 o'clock one when the marks leave that more room, and only where they
   * clear the marks and the labels, so a crowded dial shows fewer values.
   */
  readonly format?: ValueFormat | undefined;
};

/** Now's options. */
export type ClockChartNowOptions<Msg, R> = {
  /** The layer's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * The visible label on the hand inside its tip, such as "Nå". It shows only where it clears the
   * hole, so on a narrow dial the hand and its dot mark Now alone.
   */
  readonly label?: string | undefined;
  /** The hand's tone. A muted label keeps the full muted text, and only the hand fades. */
  readonly tone?: ChartTone | undefined;
};

/** The ActiveValue's and the HeadlineValue's options. */
export type ClockChartActiveValueOptions<Msg, R> = {
  /** The value's element, a `span`. */
  readonly element?: TagBuilder<Msg, R, "span"> | undefined;
  /** The series to print. */
  readonly dataKey: string;
  /** The datum to print when nothing is active. Defaults to `"now"`. */
  readonly fallback?: ChartFallback | undefined;
  /** The value format. Defaults to the series' config `format`. */
  readonly format?: ValueFormat | undefined;
};

/** What a reference line or area takes beside its value: its label, its tone and its `div`. */
type ReferenceOptions<Msg, R> = {
  /** The layer's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** The visible label. `{value}` prints the ring's, the spoke's or the band's value. */
  readonly label?: string | undefined;
  /** The tone. */
  readonly tone?: ChartTone | undefined;
};

/** The ReferenceLine's options. It takes either `y` or `x`. */
export type ClockChartReferenceLineOptions<Msg, R> = ReferenceOptions<Msg, R> & {
  /** The line style. Defaults to `"solid"`. */
  readonly variant?: "solid" | "dashed" | undefined;
} & (
    | {
        /**
         * The value the ring marks. A `y` outside the radius domain draws nothing, so widen the
         * domain with Root's `yInclude` to show it.
         */
        readonly y: number;
        readonly x?: undefined;
        /** How `{value}` in `label` prints the ring's value. */
        readonly format?: ValueFormat | undefined;
      }
    | {
        /**
         * The instant the spoke marks. A string throws `x-type-mismatch`, and an `x` outside the
         * cycle draws nothing.
         */
        readonly x: ChartX;
        readonly y?: undefined;
        /**
         * How `{value}` in `label` prints the spoke's instant, by default in "time" on a dial of
         * slots shorter than a day and as its slot's label on a coarser dial.
         */
        readonly format?: XFormat | undefined;
      }
  );

/** The ReferenceArea's options. It takes either `y1` and `y2` or `x1` and `x2`. */
export type ClockChartReferenceAreaOptions<Msg, R> = ReferenceOptions<Msg, R> &
  (
    | {
        /** The annulus's first value. The annulus clips to the radius domain, and one outside it draws nothing. */
        readonly y1: number;
        /** The annulus's last value. */
        readonly y2: number;
        readonly x1?: undefined;
        readonly x2?: undefined;
        /**
         * How `{value}` in `label` prints the range: low to high in this value format, joined by an
         * en dash, with a shared unit printed once.
         */
        readonly format?: ValueFormat | undefined;
      }
    | {
        /** The sector's first instant. A string throws `x-type-mismatch`, and a sector outside the cycle draws nothing. */
        readonly x1: ChartX;
        /** The sector's last instant. */
        readonly x2: ChartX;
        readonly y1?: undefined;
        readonly y2?: undefined;
        /**
         * How `{value}` in `label` prints the range. A sector prints the first slot's start and the
         * last slot's end, joined by the locale's range separator; by default in "time" on a dial of
         * slots shorter than a day, and as the first and the last slot's labels on a coarser dial.
         */
        readonly format?: XFormat | undefined;
      }
  );

/** What a clock tooltip's `content` receives: its parts at the active slot. */
export type ClockTooltipContent<Msg> = PolarTooltipContent<Msg> & {
  /** One stack's net total at the active slot, with "(incomplete)" when a part is missing. */
  readonly total: <R = never>(options?: ChartTooltipTotalOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /** The ids of the stacks of two or more series, in config order. */
  readonly stacks: readonly string[];
};

/** A clock Tooltip's options. */
export type ClockChartTooltipOptions<Msg, R, RB> = Omit<ChartPolarTooltipOptions<Msg, R, RB>, "content"> & {
  /**
   * The popup's content. Defaults to the slot's label over one row per series, then one total per
   * stack of two or more series.
   */
  readonly content?: ((tooltip: ClockTooltipContent<Msg>) => ReadonlyArray<View.Input<Msg, RB>>) | undefined;
};

/** What a clock's `view` receives. */
export type ClockChartParts<Msg> = Omit<PolarSeriesParts<Msg>, "tooltip"> & {
  /**
   * The rings at the value ticks, the spokes at the cycle's labels, and a solid zero ring when the
   * domain spans 0. Every stroke keeps 1 px at any dial size.
   */
  readonly grid: <R = never>(options?: ClockChartGridOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * The cycle's labels past the rim, with hours on their slot's start round a day, and weekdays and
   * months centered on their span. They never rotate, thin by stride as the dial narrows, keep the
   * cycle's first label, and take the frame's gutter beside the dial.
   */
  readonly angleAxis: <R = never>(options?: ClockChartAngleAxisOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /**
   * The ring values beside the 12 o'clock spoke, each on its ring, or beside the 6 o'clock spoke when
   * the marks leave that more room. A value shows only at the widths where it clears its neighbors,
   * the marks, the cycle labels and the center's text.
   */
  readonly radiusAxis: <R = never>(
    options?: ClockChartRadiusAxisOptions<Msg, R>
  ) => TagBuilder<Msg, R, "div">;
  /**
   * One series as a curve round the dial. The loop closes across 12 o'clock when both end slots hold
   * readings. A missing reading leaves a gap unless the series' config sets `missing: "connect"`,
   * which bridges it dashed, and the segments that touch an estimated or projected reading dash too.
   * A series painted by a threshold or a scale strokes through a radial gradient hard at each step.
   */
  readonly line: <R = never>(options: ClockChartLineOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * One series as an area between its curve and its base: the zero ring, or the stack under it. The
   * spans beside an estimated or projected reading hatch over the fill.
   */
  readonly area: <R = never>(options: ClockChartAreaOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * One series as wedges, one per slot, each with the slot's whole angle less a pad that keeps every
   * gap one width from hole to rim. Each wedge paints its own value's step, keeps one device pixel
   * along its radius away from zero, and stacks through config `stack`. Past 2,000 slots the wedges
   * decimate by M4 to the dial's circumference.
   */
  readonly column: <R = never>(options: ClockChartColumnOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /** A dot on every reading of one series, at the vertex its curve passes, in its value's step. */
  readonly dots: <R = never>(options: ClockChartDotsOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /** A dot on the slots `at` names. Add `valueLabel` with the same `dataKey` and `at` for its values. */
  readonly marker: <R = never>(options: ClockChartMarkerOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * The value of each slot a Marker marks, as a pill past the dot at rest, reading away from the
   * center. The pills hide while the Marker's dots enter or tween to new data.
   */
  readonly valueLabel: <R = never>(options: ClockChartValueLabelOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /**
   * The dot on one series at the active slot, on the curve its Line draws, or its Area's top edge, at
   * the Root's follower angle, so a step carries it along the curve with the hand. A missing reading
   * at the active slot shows no dot.
   */
  readonly activeDot: <R = never>(options: ClockChartActiveDotOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * A wrapper that glows the clock marks inside it. A series painted by value glows through a filter
   * that blurs its own pixels, so each halo takes its mark's step.
   */
  readonly glow: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    element: TagBuilder<Msg, R, "div">,
    ...marks: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "div">;
  /**
   * The active slot's hand, or its whole sector under `"band"`. It turns the short way round on the
   * Root's angle follower, so it turns with the active dots. A key step turns it at once.
   */
  readonly scrubber: <R = never>(options?: ClockChartScrubberOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * A hand at Root's `now`, with a ping at its tip and an optional label on the hand just inside the
   * rim, which shows only where it keeps clear of the hole. It draws nothing when `now` lies outside
   * the cycle.
   */
  readonly now: <R = never>(options?: ClockChartNowOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /**
   * The text in the dial's hole, laid in the square inscribed in the hole. With no content it prints
   * the first series' value at the active slot, or at `now`, over the slot's label. Its text never
   * shrinks below 12 px, and when the lines overflow the square it drops every line but the value,
   * and then the value.
   */
  readonly center: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    element: TagBuilder<Msg, R, "div">,
    ...content: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "div">;
  /** One series' value at the active slot, or at the `fallback` slot, as plot output readers skip. */
  readonly activeValue: <R = never>(
    options: ClockChartActiveValueOptions<Msg, R>
  ) => TagBuilder<Msg, R, "span">;
  /**
   * One series' value at the active slot, or at the `fallback` slot, as exposed text for a Headline,
   * with a visually hidden spoken twin wherever the spoken form differs.
   */
  readonly headlineValue: <R = never>(
    options: ClockChartActiveValueOptions<Msg, R>
  ) => TagBuilder<Msg, R, "span">;
  /**
   * A ring at a value, as `y`, or a spoke at an instant's slot start, as `x`, with an optional label.
   * Readers hear it as a visually hidden sentence that always carries the value.
   */
  readonly referenceLine: <R = never>(
    options: ClockChartReferenceLineOptions<Msg, R>
  ) => TagBuilder<Msg, R, "div">;
  /**
   * An annulus between two values, as `y1` and `y2`, or a sector from one instant's slot to another's,
   * as `x1` and `x2`, with an optional label. Readers hear it as a visually hidden sentence with the
   * range.
   */
  readonly referenceArea: <R = never>(
    options: ClockChartReferenceAreaOptions<Msg, R>
  ) => TagBuilder<Msg, R, "div">;
  /**
   * The popup over the active slot, with one row per series and, by default, one total per stack of
   * two or more series. It rests in a side lane beside the dial at the height where the hand meets
   * the rim, moving with the hand, or below the dial, or above the chart, and never covers its dial,
   * its labels or its title. Escape closes it and keeps the reader's place.
   */
  readonly tooltip: <R = never, RB = never>(
    options?: ClockChartTooltipOptions<Msg, R, RB>
  ) => View.Content<Msg, R | RB>;
};

/** A clock chart's options. */
export type ClockChartOptions<
  Msg,
  Row extends ChartRowOf<Row>,
  C extends ChartConfig,
  Cy extends ChartClockCycle,
  RV,
> = ClockChartName & {
  /** The chart's key, unique among the charts in the same view. One in a view needs none. */
  readonly key?: string | undefined;
  readonly props: ClockChartProps<Row, C, Cy>;
  readonly onEmit?: ((event: PolarEvents) => NoInfer<Msg> | undefined) | undefined;
  readonly view: (clock: ClockChartParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  /**
   * Shown in place of the chart while it fails, until its `key` changes, such as for a
   * `ChartCompositionError` its props throw. Without it, the failed chart is blank.
   */
  readonly fallback?: (() => View.Content<NoInfer<Msg>, never>) | undefined;
};
