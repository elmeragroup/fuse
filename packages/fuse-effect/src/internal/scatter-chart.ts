/**
 * Fuse's ScatterChart for Effect UI: React Fuse's `ScatterChart.Root` and its parts, drawn from the
 * same core modules.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: the kit has no chart module, so this is a headless component in the kit's style.
 *   `props` holds Root's data props. A scatter chart has no selection, so it sends no event.
 * - Runtime: one mount on the frame runs React Fuse's Root runtime. It measures the plot, glides
 *   the domains to fit a data update once the chart has entered, plays the entrance, and writes
 *   every coordinate the parts draw at, so the view never builds a path. A hover or a key step
 *   writes the active dot, the option's place and the popup's, and no mark.
 * - Parts and their `data-slot`: `root` (`chart`), `grid`, `xAxis`, `yAxis`, `referenceLine`,
 *   `points`, `line`, `activeDot`, `tooltip`, `legend`, `table`, `empty`, `headline`, `takeaway`
 *   and `background`, with React Fuse's markup, `data-slot`s and `chart.css`.
 *   `ScatterChartSkeleton` stands in for the chart while it loads.
 * - Walk: the keys, the pointer, the pin, the dismissal and the walk's carry through a data update
 *   run core's transitions, which React Fuse's store runs.
 * - Server render: the view draws the figure, the axes' labels and the parts' layers, and the
 *   marks draw once the browser measures the plot, as React Fuse's Root does.
 * - Tab stop: the current option enters the tab order once the browser measures and draws the
 *   plot, as in React Fuse.
 * - Dismissal: a press outside the chart and Escape close the tooltip, a pinned one too, as in React
 *   Fuse. Escape does so wherever focus is.
 * - Names: the figure is named by the required `label` or `labelledBy`; the plot is one listbox
 *   with one option per keyboard step, named as React Fuse names them.
 *
 * **Decided differences from React Fuse**
 *
 * - `intro` is a prop, where React Fuse reads `data-intro` off the figure.
 * - The legend, the table and the tooltip take their content through options: `series` and `item`,
 *   and `content`'s parts, where React Fuse takes children.
 * - Mid-glide, a tick or grid line outside the drawn domains hides with `display: none`, where
 *   React Fuse leaves it out, so a glide restyles the guides and adds or drops no node.
 * - A series' layer names its series, dot size and curve, and a reference line its form, in private
 *   `data-chart-*` attributes, which the runtime reads.
 * - The tooltip's popup is a popover inside the figure, drawn closed from the first render, where
 *   React Fuse portals it on the first open. The figure's own listeners pick the points under a
 *   pointer that scrubs across the popup, because the kit's event payloads carry no
 *   `relatedTarget`.
 * - Escape closes the topmost open layer, so a tooltip in a dialog closes before the dialog does,
 *   and two open tooltips close one by one. In React Fuse, one Escape closes them all while focus is
 *   outside the plot.
 * - A thrown `ChartCompositionError` fails the chart's core, which Effect UI logs, and the chart
 *   shows the fallback its caller gives, where React Fuse's reaches the nearest error boundary.
 *
 * @module
 */
import * as Equal from "effect/Equal";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import type { ChartTableModel } from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import type {
  ChartCategoryKey,
  ChartRowOf,
  ChartSeriesKey,
  ChartTone,
  ScatterCurve,
  ValueFormat,
} from "@elmeragroup/fuse-core/components/chart/chart-types";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import type { FormattedText } from "@elmeragroup/fuse-core/components/chart/format/formatted-text";
import { seriesLabel } from "@elmeragroup/fuse-core/components/chart/format/series-label";
import { formatValue, valueTickStep } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { layoutTicks } from "@elmeragroup/fuse-core/components/chart/layout/cartesian-model";
import { assertKnownKey } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { valueTop } from "@elmeragroup/fuse-core/components/chart/layout/plot-geometry";
import type { ReferenceForm } from "@elmeragroup/fuse-core/components/chart/layout/scatter-frame";
import { buildScatterModel, pointOf } from "@elmeragroup/fuse-core/components/chart/layout/scatter-model";
import type { ScatterModel } from "@elmeragroup/fuse-core/components/chart/layout/scatter-model";
import { domainShare, thinValueTicks } from "@elmeragroup/fuse-core/components/chart/layout/tick-fit";
import { POINT_SIZE, scatterPaint } from "@elmeragroup/fuse-core/components/chart/scatter-chart-marks";
import type { ScatterMark } from "@elmeragroup/fuse-core/components/chart/scatter-chart-marks";
import { scatterTable } from "@elmeragroup/fuse-core/components/chart/scatter-chart-table";
import { axisNames, xValueText, yFormatOf } from "@elmeragroup/fuse-core/components/chart/scatter-chart-text";
import type { ScatterText } from "@elmeragroup/fuse-core/components/chart/scatter-chart-text";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { Loader } from "../loader";
import type { SvgBuilder } from "./bespoke-svg";
import type { ChartConfig } from "./chart-config";
import { createKept } from "./chart-kept";
import type { KeptEntries } from "./chart-kept";
import type { ChartIconConfig, ChartLegendSide } from "./chart-legend";
import type { ChartName } from "./chart-model";
import { backgroundOf } from "./chart-part-background";
import type { ChartBackgroundOptions } from "./chart-part-background";
import { emptyPart, headlinePart, takeawayPart } from "./chart-part-figure";
import { statusText, surfaceNameOf } from "./chart-spoken";
import { styleOf, withOwnStyle } from "./chart-style";
import { svg } from "./chart-svg";
import { tablePart } from "./chart-table";
import type { ChartTableOptions } from "./chart-table";
import { tooltipShell } from "./chart-tooltip";
import { DEFAULT_LOCALE, makeLocaleReader } from "./locale-reader";
import type {
  PieChartEmptyOptions,
  PieChartHeadlineOptions,
  PieChartTakeawayOptions,
  PolarLayerOptions,
} from "./polar-item-parts";
import { ScatterCore } from "./scatter-core";
import {
  SCATTER_CURVE,
  SCATTER_DOT,
  SCATTER_REFERENCE,
  SCATTER_SERIES_KEY,
  SCATTER_TICK,
} from "./scatter-model";
import { attributed } from "./styled";
import type { TagBuilder } from "./styled";

const LocaleReader = makeLocaleReader("ScatterChart");

/** Root's props, as React Fuse's `ScatterChart.Root` takes them. */
export type ScatterChartProps<Row extends ChartRowOf<Row>, C extends ChartConfig> = {
  /**
   * Long rows, one per point: an x, a y and the series the point belongs to. Repeated x values and
   * repeated points are valid, and every one draws. A row whose x or y is null or undefined has no
   * point. On a data update the axes glide to fit the new points over the chart's update time. They
   * move at once under reduced motion and when the chart holds more than 5,000 points.
   */
  readonly data: readonly Row[];
  /**
   * One entry per series, keyed by the values of the `seriesKey` column. Each entry takes `label`,
   * `color` and optionally `format` and `icon`, and its color is a role. The legend lists the keys
   * in config order.
   */
  readonly config: C;
  /** The number column the x axis reads. */
  readonly xKey: ChartSeriesKey<Row>;
  /** The number column the y axis reads. */
  readonly yKey: ChartSeriesKey<Row>;
  /** The string column that names each row's series, one of the config keys. */
  readonly seriesKey: ChartCategoryKey<Row>;
  /**
   * How x values print on the axis, in the tooltip, the options and the table. The x axis steps
   * its ticks no finer than this format prints.
   */
  readonly xFormat?: ValueFormat | undefined;
  /**
   * How y values print. A series' config `format` overrides it. The y axis steps its ticks no finer
   * than this format prints.
   */
  readonly valueFormat?: ValueFormat | undefined;
  /**
   * The x measure's name, which the tooltip, the options, the description and the table's header
   * print. The dictionary's "x-verdi" is the default. The axis title is `xAxis`'s own `label`.
   */
  readonly xLabel?: string | undefined;
  /** The y measure's name. The dictionary's "y-verdi" is the default. */
  readonly yLabel?: string | undefined;
  /**
   * Values the x domain must reach, such as 0 °C. A `referenceLine` outside the domains draws
   * nothing, so list its x here to bring it in.
   */
  readonly xInclude?: readonly number[] | undefined;
  /**
   * Values the y domain must reach. A scatter leaves 0 out unless it is listed here. A
   * `referenceLine` outside the domains draws nothing, so list its y here to bring it in.
   */
  readonly yInclude?: readonly number[] | undefined;
  /**
   * `"none"` turns the entrance off. By default the marks sweep in from the left, by x, the first
   * time a third of the plot is in view, and reduced motion draws them at rest.
   */
  readonly intro?: "none" | undefined;
  /** Replaces the generated description verbatim. */
  readonly description?: string | undefined;
  /** The locale. Defaults to the nearest `LocaleProvider`'s, else `en-US`. */
  readonly locale?: SupportedLocale | undefined;
};

/** The chart's name: a label, a heading's id, or both. */
export type ScatterChartName = ChartName;

/** The Grid's options. */
export type ScatterChartGridOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /**
   * Which lines to draw, in screen directions. `"horizontal"` draws lines at the y ticks,
   * `"vertical"` at the x ticks, and `"both"` at both. Defaults to `"both"`.
   */
  readonly orientation?: "horizontal" | "vertical" | "both" | undefined;
  /** The line style. Defaults to `"solid"`. */
  readonly variant?: "solid" | "dashed" | undefined;
};

/** The XAxis's options. */
export type ScatterChartXAxisOptions<Msg, R> = {
  /** The axis element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * The tick label format. Root's `xFormat` is the default and sets the finest tick step. The
   * axis shows only the ticks this format prints without rounding, so a format coarser than Root's
   * can leave a narrow axis with one label or none.
   */
  readonly format?: ValueFormat | undefined;
  /** The axis title, such as "Ukemiddeltemperatur (°C)". */
  readonly label?: string | undefined;
  /** The tick mark. `"dot"` draws a dot at each tick. Defaults to `"none"`. */
  readonly tick?: "none" | "dot" | undefined;
};

/** The YAxis's options. */
export type ScatterChartYAxisOptions<Msg, R> = {
  /** The axis element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * The tick label format. Root's `valueFormat` is the default and sets the finest tick step. The
   * axis shows only the ticks this format prints without rounding, so a format coarser than Root's
   * can leave a narrow axis with one label or none.
   */
  readonly format?: ValueFormat | undefined;
  /** The axis title, such as "kWh per uke". */
  readonly label?: string | undefined;
  /** `"start"` draws the axis at the left edge and `"end"` at the right. Defaults to `"start"`. */
  readonly side?: "start" | "end" | undefined;
};

/** A ReferenceLine's options: a `y`, an `x`, or a `from` and a `to`, and its look. */
export type ScatterChartReferenceLineOptions<Msg, R> = ReferenceForm & {
  /** The line's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** The visible label. `{value}` prints the line's value in Root's formats. */
  readonly label?: string | undefined;
  /** The line style. Defaults to `"solid"`. */
  readonly variant?: "solid" | "dashed" | undefined;
  /** The line's tone. Defaults to `"default"`. */
  readonly tone?: ChartTone | undefined;
};

/** The Points' options. */
export type ScatterChartPointsOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /**
   * The series the points draw. An unknown key throws `unknown-key`. A series draws all its points
   * as one SVG path, so 100,000 points stay one element per series, and a data update redraws the
   * path in place.
   */
  readonly dataKey: string;
  /** The dots' diameter. `"sm"` is 5 px, `"md"` 8 px and `"lg"` 11 px. Defaults to `"md"`. */
  readonly size?: "sm" | "md" | "lg" | undefined;
  /** The dots' look. `"quiet"` draws them pale, for a reference series such as last year. */
  readonly variant?: "default" | "quiet" | undefined;
};

/** The Line's options. */
export type ScatterChartLineOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /**
   * The series the line joins. An unknown key throws `unknown-key`. Fuse fits nothing, so compute a
   * fitted line in the app and pass its points as a series of their own.
   */
  readonly dataKey: string;
  /** The d3 curve through the points, in x order, ties by y. Defaults to `"linear"`. */
  readonly curve?: ScatterCurve | undefined;
  /**
   * The line's look. `"dashed"` dashes the whole line, `"flowing"` runs its dashes along it, which
   * reduced motion stops, and `"quiet"` draws a thin, faint line. Defaults to `"default"`.
   */
  readonly variant?: "default" | "dashed" | "flowing" | "quiet" | undefined;
};

/** The ActiveDot's options. */
export type ScatterChartActiveDotOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /**
   * The mark on the active point. `"ring"` draws a ring around the point in its series' color.
   * `"dot"` draws a filled dot inside a ring of the surface the chart rests on, for a series a Line
   * draws alone. Defaults to `"ring"`.
   */
  readonly variant?: "ring" | "dot" | undefined;
};

/** A tooltip line's options: its element. */
export type ScatterChartTooltipLabelOptions<Msg, R> = {
  /** The line's element, a `span`. */
  readonly element?: TagBuilder<Msg, R, "span"> | undefined;
};

/** A tooltip value's options. */
export type ScatterChartTooltipValueOptions<Msg, R> = ScatterChartTooltipLabelOptions<Msg, R> & {
  /** Which coordinate of the active point to print. */
  readonly axis: "x" | "y";
  /**
   * The value format. Defaults to Root's `xFormat`, or to the series' config `format` over Root's
   * `valueFormat`.
   */
  readonly format?: ValueFormat | undefined;
};

/** What a scatter tooltip's `content` receives: its parts at the shown point. */
export type ScatterChartTooltipContent<Msg> = {
  /** The shown point's series: its swatch and its label. */
  readonly label: <R = never>(
    options?: ScatterChartTooltipLabelOptions<Msg, R>
  ) => TagBuilder<Msg, R, "span">;
  /** One coordinate of the shown point, x or y, in its format. */
  readonly value: <R = never>(options: ScatterChartTooltipValueOptions<Msg, R>) => TagBuilder<Msg, R, "span">;
  /** The x and y measures' names, from Root's `xLabel` and `yLabel`. */
  readonly names: { readonly x: string; readonly y: string };
};

/** A scatter Tooltip's options. */
export type ScatterChartTooltipOptions<Msg, R, RB> = {
  /** The popup element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * The popup's surface. `"frosted"` is translucent, so its cut-outs show the surface beneath the
   * popup. Defaults to `"default"`.
   */
  readonly variant?: "default" | "frosted" | undefined;
  /** The popup's content. Defaults to the label over one row for x and one for y. */
  readonly content?:
    | ((tooltip: ScatterChartTooltipContent<Msg>) => ReadonlyArray<View.Input<Msg, RB>>)
    | undefined;
};

/** One legend entry's parts. */
export type ScatterChartLegendEntry<Msg> = {
  /** The entry's series. */
  readonly key: string;
  /**
   * The series' swatch, in the look its mark draws in: a dot for points, or a short line for a
   * series a Line draws alone. Screen readers skip it.
   */
  readonly swatch: <R = never>(
    options?: ScatterChartTooltipLabelOptions<Msg, R>
  ) => TagBuilder<Msg, R, "span">;
  /** The series' visible label. */
  readonly label: <R = never>(
    options?: ScatterChartTooltipLabelOptions<Msg, R>
  ) => TagBuilder<Msg, R, "span">;
};

/** The Legend's options. */
export type ScatterChartLegendOptions<Msg, R, K extends string> = {
  /** The list element, a `ul`. */
  readonly element?: TagBuilder<Msg, R, "ul"> | undefined;
  /** Where the legend sits around the plot. Defaults to `"bottom"`. */
  readonly side?: ChartLegendSide | undefined;
  /** The series the legend lists, in order. Defaults to every config key. An unknown key throws `unknown-key`. */
  readonly series?: readonly K[] | undefined;
  /**
   * Draws one entry on the item element it is given, an `li` that already carries the entry's
   * `data-slot` and `data-series`. Defaults to the swatch and the label.
   */
  readonly item?:
    | ((item: TagBuilder<Msg, R, "li">, entry: ScatterChartLegendEntry<Msg>) => TagBuilder<Msg, R, "li">)
    | undefined;
};

/** The Table's options. */
export type ScatterChartTableOptions<Msg, R> = Pick<
  ChartTableOptions<Msg, R>,
  "element" | "showLabel" | "hideLabel"
> & {
  /** Replaces the generated caption, the chart's name and its point count. */
  readonly caption?: string | undefined;
};

/** What a scatter chart's `view` receives. */
export type ScatterChartParts<Msg, K extends string = string> = {
  /**
   * The figure: the description, the instructions, the frame with the plot and its listbox, then
   * `body`, the chart's parts, and the status region. The plot is one tab stop. Its current option
   * enters the tab order once the browser measures and draws the plot. ArrowRight and ArrowLeft
   * move to the next and previous point, by x and then y, and Home and End go to the first and last
   * point. ArrowDown and ArrowUp move the series focus, all series first, and the walk then stays
   * in the focused series. Enter and Space pin the tooltip, and Escape hides it.
   */
  readonly root: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    element: TagBuilder<Msg, R, "figure">,
    ...body: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "figure">;
  /**
   * Lines at the x and y ticks, behind the marks. Every line is a hairline on the device pixel grid,
   * and the y line at 0 draws solid.
   */
  readonly grid: <R = never>(options?: ScatterChartGridOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * The x axis along the bottom, with d3 nice ticks over the data. When the labels do not fit, the
   * axis shows fewer. Screen readers skip it and read the same values from the option and the table.
   */
  readonly xAxis: <R = never>(options?: ScatterChartXAxisOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /** The y axis at the left edge, or the right under `side: "end"`, with d3 nice ticks over the data. */
  readonly yAxis: <R = never>(options?: ScatterChartYAxisOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /**
   * A reference line: a horizontal line at a y value, a vertical line at an x value, or a segment
   * between two points. Readers hear it as a visually hidden sentence. A line outside the domains
   * draws nothing and keeps its sentence, and a segment that crosses an edge draws its part inside.
   */
  readonly referenceLine: <R = never>(
    options: ScatterChartReferenceLineOptions<Msg, R>
  ) => TagBuilder<Msg, R, "div">;
  /**
   * One series' points, drawn as one path of round dots. The layer clips at the plot, past it by a
   * dot's radius, so a point the domains glide toward stays inside the chart until they reach it.
   */
  readonly points: <R = never>(options: ScatterChartPointsOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /** One series' points joined in x order, ties by y. */
  readonly line: <R = never>(options: ScatterChartLineOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /** The mark on the active point: a ring around a point, or a dot on a line's vertex. */
  readonly activeDot: <R = never>(options?: ScatterChartActiveDotOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * The popup over the active point, which rests clear of the point. A pointer that scrubs across
   * it picks the points under it, unless it moved straight toward the popup from the active point.
   * A tap on a popup that scrolls dismisses it. Screen readers skip it and read the same values from
   * the option.
   */
  readonly tooltip: <R = never, RB = never>(
    options?: ScatterChartTooltipOptions<Msg, R, RB>
  ) => View.Content<Msg, R | RB>;
  /**
   * A static list of the series, one entry per config key by default. The list is visible text, so
   * screen readers read it, and its swatches are decoration.
   */
  readonly legend: <R = never>(options?: ScatterChartLegendOptions<Msg, R, K>) => TagBuilder<Msg, R, "ul">;
  /**
   * A "Vis som tabell" button and every point as a table, which stays in the accessibility tree
   * while it is visually collapsed. One row per point, in the walk order, under the series, x and y
   * columns. Past 500 points it pages by row range. An empty chart draws none.
   */
  readonly table: <R = never>(options?: ScatterChartTableOptions<Msg, R>) => TagBuilder<Msg, R, "div"> | null;
  /** Fuse Empty in the plot cell, shown when the chart has no point. While any point draws it draws nothing. */
  readonly empty: <R = never, RC = never>(
    options?: PieChartEmptyOptions<Msg, R, RC>
  ) => TagBuilder<Msg, R | RC, "div"> | null;
  /** The key figure above the chart. Add its children with `.children`. */
  readonly headline: <R = never>(options?: PieChartHeadlineOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /** The takeaway in words. Fuse never writes one. */
  readonly takeaway: <R = never>(options: PieChartTakeawayOptions<Msg, R>) => TagBuilder<Msg, R, "p">;
  /** A plot background: dots, a grid, lines or diagonal hatching, behind the marks. */
  readonly background: <R = never>(options?: ChartBackgroundOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /** The active point's id, or null while none is active. */
  readonly active: number | null;
};

/** A scatter chart's options. */
export type ScatterChartOptions<
  Msg,
  Row extends ChartRowOf<Row>,
  C extends ChartConfig,
  RV,
> = ScatterChartName & {
  /** The chart's key, unique among the charts in the same view. One in a view needs none. */
  readonly key?: string | undefined;
  readonly props: ScatterChartProps<Row, C>;
  readonly view: (scatter: ScatterChartParts<Msg, keyof C & string>) => View.Content<NoInfer<Msg>, RV>;
  /**
   * Shown in place of the chart while it fails, until its `key` changes, such as for a
   * `ChartCompositionError` its props throw. Without it, the failed chart is blank.
   */
  readonly fallback?: (() => View.Content<NoInfer<Msg>, never>) | undefined;
};

const models = createKept(new WeakMap<readonly unknown[], KeptEntries<ScatterModel>>());
const texts = createKept(new WeakMap<ScatterModel, KeptEntries<ScatterText>>());
const tables = new WeakMap<ScatterText, Map<string, ChartTableModel>>();

/**
 * The chart's model, the same object for the same rows and inputs, so a render that changes only
 * the walk rebuilds no path and no index. The model reads the config's keys and the finest step of
 * each Root format, so a format change that keeps its digits keeps the model.
 */
const modelOf = <Row extends ChartRowOf<Row>, C extends ChartConfig>(props: ScatterChartProps<Row, C>) => {
  const { data, xKey, yKey, seriesKey, xInclude = [], yInclude = [] } = props;
  const keys = Object.keys(props.config);
  const xFinestStep = valueTickStep(props.xFormat ?? {});
  const yFinestStep = valueTickStep(props.valueFormat ?? {});
  const key = JSON.stringify([xKey, yKey, seriesKey, keys, xInclude, yInclude, xFinestStep, yFinestStep]);
  return models(data, key, [], () =>
    buildScatterModel({
      rows: data,
      xKey,
      yKey,
      seriesKey,
      keys,
      xInclude,
      yInclude,
      xFinestStep,
      yFinestStep,
    })
  );
};

/**
 * The chart's words over its model, the same object for equal formats, labels and config, so the
 * core and its runtime see no change while only the walk moves.
 */
const textOf = (
  model: ScatterModel,
  config: ChartIconConfig & ChartConfig,
  locale: SupportedLocale,
  props: Pick<ScatterChartProps<never, ChartConfig>, "xFormat" | "valueFormat" | "xLabel" | "yLabel">
): ScatterText => {
  const xFormat = props.xFormat ?? {};
  const valueFormat = props.valueFormat ?? {};
  const key = JSON.stringify([config, locale, xFormat, valueFormat, props.xLabel, props.yLabel]);
  const icons = Object.values(config).map((entry) => entry.icon);
  // Marked by reference, so the core's props comparison never walks the model's points.
  return texts(model, key, icons, () =>
    Equal.byReferenceUnsafe({
      model,
      config,
      locale,
      xFormat,
      valueFormat,
      xLabel: props.xLabel,
      yLabel: props.yLabel,
    })
  );
};

/** The table over a chart's words and name, built once for both. */
const tableOf = (text: ScatterText, name: string | undefined): ChartTableModel => {
  const byName = tables.get(text) ?? new Map<string, ChartTableModel>();
  tables.set(text, byName);
  const key = name ?? "";
  const known = byName.get(key);
  if (known !== undefined) return known;
  const table = scatterTable(text, name);
  byName.set(key, table);
  return table;
};

/** A series' swatch in its paint and in the look its mark draws in, on the given `span`. */
const swatchOf = <Msg, R>(
  element: TagBuilder<Msg, R, "span">,
  paint: string,
  mark: ScatterMark | undefined
) =>
  element.attrs({
    "data-slot": "chart-swatch",
    "data-variant": mark?.kind === "line" ? "line" : "circle",
    "data-look": mark === undefined || mark.variant === "default" ? undefined : mark.variant,
    "aria-hidden": "true",
    style: `--chart-swatch-paint:${paint}`,
  });

/** Whether a domain holds a value, past a rounding error. */
const inside = (domain: readonly [number, number], value: number): boolean => {
  const share = domainShare(domain, value);
  return share >= -1e-9 && share <= 1 + 1e-9;
};

/**
 * A scatter chart, which also draws curves over a numeric x. It reads the points from `data`,
 * `xKey`, `yKey` and `seriesKey`, and the marks draw once the browser measures the plot.
 *
 * @param h - The view helper.
 * @param options - The data props, the name and the view that draws the parts.
 * @returns The chart's locale reader around its core.
 */
export const ScatterChart = <Msg, Row extends ChartRowOf<Row>, const C extends ChartConfig, RV = never>(
  h: Html.H<Msg>,
  options: ScatterChartOptions<Msg, Row, C, RV>
) => {
  const { key, props, view, label, labelledBy, fallback } = options;
  return LocaleReader<Msg, RV, never>(h, {
    key,
    fallback,
    view: (reader) => {
      const locale = props.locale ?? reader.locale ?? DEFAULT_LOCALE;
      const model = modelOf(props);
      const text = textOf(model, props.config, locale, props);
      return ScatterCore<Msg, RV, never>(h, {
        props: {
          text,
          intro: props.intro !== "none",
          description: props.description,
          label,
          labelledBy,
        },
        fallback,
        view: (core) => {
          const { id, strings } = core;
          const { measured, marks } = core.model;
          const scatter = text.model;
          const names = axisNames(text);
          const shown = core.shown;
          const status = core.model.announcement;
          const known = (part: string, dataKey: string) => {
            assertKnownKey(part, text.config, dataKey);
            const series = scatter.series.find((entry) => entry.key === dataKey);
            return { series, index: series?.seriesIndex ?? -1, paint: scatterPaint(text.config, dataKey) };
          };
          const surface =
            core.model.place === null
              ? null
              : core
                  .surface(h.div)
                  .children(
                    labelledBy === undefined ? null : surfaceNameOf(h, id, strings.surfaceName),
                    ...core.optionViews().map((option) => h.div.key(option.id).attrs(option.attributes))
                  );
          const tooltipLabel = <R = never>({
            element = h.span,
          }: ScatterChartTooltipLabelOptions<Msg, R> = {}) => {
            const dataKey = shown === null ? null : pointOf(scatter, shown).key;
            return element
              .attrs(chartPart("tooltip-label"))
              .children(
                ...(dataKey === null
                  ? []
                  : [
                      swatchOf(h.span, scatterPaint(text.config, dataKey), undefined),
                      seriesLabel(text, dataKey).text,
                    ])
              );
          };
          const tooltipValue = <R = never>({
            element = h.span,
            axis,
            format,
          }: ScatterChartTooltipValueOptions<Msg, R>) => {
            let printed: string | null = null;
            if (shown !== null) {
              const point = pointOf(scatter, shown);
              const value = axis === "x" ? point.x : point.y;
              const fallbackFormat = axis === "x" ? text.xFormat : yFormatOf(text, point.key);
              printed = formatValue(locale, value, format ?? fallbackFormat, "full").text;
            }
            return element.attr("data-slot", "chart-tooltip-value").children(printed);
          };
          const content: ScatterChartTooltipContent<Msg> = {
            label: tooltipLabel,
            value: tooltipValue,
            names,
          };
          const defaultContent = (
            parts: ScatterChartTooltipContent<Msg>
          ): ReadonlyArray<View.Input<Msg, never>> => [
            parts.label(),
            h.div
              .attr("data-slot", "chart-tooltip-items")
              .children(
                h.div
                  .attr("data-slot", "chart-tooltip-item")
                  .children(h.span.children(parts.names.x), parts.value({ axis: "x" })),
                h.div
                  .attr("data-slot", "chart-tooltip-item")
                  .children(h.span.children(parts.names.y), parts.value({ axis: "y" }))
              ),
          ];
          let backgrounds = 0;
          const parts: ScatterChartParts<Msg, keyof C & string> = {
            active: core.model.active,
            root: (element, ...body) =>
              core
                .root(element)
                .children(
                  h.p
                    .attrs({ id: core.description, "data-slot": "chart-description" })
                    .children(core.descriptionText),
                  h.p.attrs(core.instructions).children(strings.instructionsCartesian),
                  core
                    .frame(h.div)
                    .children(
                      core
                        .plot(h.div)
                        .children(
                          measured || scatter.empty
                            ? null
                            : Loader(h, { element: h.div.attr("aria-hidden", "true"), label: "" })
                        ),
                      surface,
                      ...body
                    ),
                  core.status(h.div).children(statusText(status))
                ),
            grid: <R = never>({
              element,
              orientation = "both",
              variant = "solid",
            }: ScatterChartGridOptions<Msg, R> = {}) => {
              // The runtime writes each line's place and hides one outside the drawn domains.
              const line = (axis: "value" | "x", tick: number) =>
                svg("line")
                  .key(`${axis === "value" ? "y" : "x"}-${String(tick)}`)
                  .attrs({
                    "data-slot": "chart-grid-line",
                    "data-axis": axis,
                    "data-zero": axis === "value" && tick === 0 ? "" : undefined,
                    [SCATTER_TICK]: String(tick),
                  });
              return attributed(element ?? h.svg, {
                "data-slot": "chart-grid",
                "data-variant": variant,
                "data-direction": orientation,
                "aria-hidden": "true",
              }).children(
                ...(measured
                  ? [
                      ...(orientation === "vertical"
                        ? []
                        : scatter.y.ticks.map((tick) => line("value", tick))),
                      ...(orientation === "horizontal" ? [] : scatter.x.ticks.map((tick) => line("x", tick))),
                    ]
                  : [])
              );
            },
            xAxis: <R = never>({
              element = h.div,
              format,
              label: title,
              tick = "none",
            }: ScatterChartXAxisOptions<Msg, R> = {}) => {
              const { domain } = scatter.x;
              const effective = format ?? text.xFormat;
              const ticks = layoutTicks(scatter.x, effective);
              const labels = thinValueTicks(
                ticks,
                domain,
                ticks.map((value) => formatValue(locale, value, effective, "tick").text)
              );
              return element
                .attrs({ "data-slot": "chart-x-axis", "data-tick": tick, "aria-hidden": "true" })
                .children(
                  ...labels.map(({ value, text: printed, visibility }) =>
                    h.span
                      .key(String(value))
                      .attrs({
                        "data-slot": "chart-x-tick",
                        "data-min": visibility === "always" ? undefined : String(visibility),
                        [SCATTER_TICK]: String(value),
                        style: inside(domain, value)
                          ? `--chart-at:${String(domainShare(domain, value))}`
                          : "display:none",
                      })
                      .children(printed)
                  ),
                  title === undefined ? null : h.span.attr("data-slot", "chart-axis-label").children(title)
                );
            },
            yAxis: <R = never>({
              element = h.div,
              format,
              label: title,
              side = "start",
            }: ScatterChartYAxisOptions<Msg, R> = {}) => {
              const { domain } = scatter.y;
              const effective = format ?? yFormatOf(text, undefined);
              const labels = layoutTicks(scatter.y, effective).map((value) => ({
                value,
                printed: formatValue(locale, value, effective, "tick").text,
              }));
              return element
                .attrs({ "data-slot": "chart-y-axis", "data-side": side, "aria-hidden": "true" })
                .children(
                  h.span
                    .attr("data-slot", "chart-axis-sizer")
                    .children(
                      ...labels.map(({ value, printed }) => h.span.key(String(value)).children(printed))
                    ),
                  ...labels.map(({ value, printed }) =>
                    h.span
                      .key(`tick-${String(value)}`)
                      .attrs({
                        "data-slot": "chart-y-tick",
                        [SCATTER_TICK]: String(value),
                        style: inside(domain, value)
                          ? `--chart-at:${String(valueTop(domain, value))}%`
                          : "display:none",
                      })
                      .children(printed)
                  ),
                  title === undefined ? null : h.span.attr("data-slot", "chart-axis-label").children(title)
                );
            },
            referenceLine: (options) => {
              const { element = h.div, label: shownLabel, variant = "solid", tone = "default" } = options;
              const form: ReferenceForm =
                options.y !== undefined
                  ? { y: options.y }
                  : options.x !== undefined
                    ? { x: options.x }
                    : { from: options.from, to: options.to };
              const xText = (value: number) => xValueText(text, value, "full");
              const yText = (value: number) => formatValue(locale, value, yFormatOf(text, undefined), "full");
              let axis: "value" | "slot" | "segment";
              let value: FormattedText;
              if (form.y !== undefined) {
                axis = "value";
                value = yText(form.y);
              } else if (form.x !== undefined) {
                axis = "slot";
                value = xText(form.x);
              } else {
                const [fromX, fromY] = form.from;
                const [toX, toY] = form.to;
                axis = "segment";
                value = {
                  text: CHART_STRINGS[locale].valueRange(
                    `${xText(fromX).text} ${yText(fromY).text}`,
                    `${xText(toX).text} ${yText(toY).text}`
                  ),
                  spoken: CHART_STRINGS[locale].valueRange(
                    `${xText(fromX).spoken} ${yText(fromY).spoken}`,
                    `${xText(toX).spoken} ${yText(toY).spoken}`
                  ),
                };
              }
              const heard =
                shownLabel === undefined ? value.spoken : shownLabel.replace("{value}", value.spoken);
              const visible = shownLabel === undefined ? null : shownLabel.replace("{value}", value.text);
              // The runtime writes the place, `data-outside` and the rule from the drawn domains.
              return element
                .attrs({
                  "data-slot": "chart-reference-line",
                  "data-axis": axis,
                  "data-variant": variant,
                  "data-tone": tone,
                  [SCATTER_REFERENCE]: JSON.stringify(form),
                })
                .children(
                  svg("svg")
                    .attr("aria-hidden", "true")
                    .children(measured ? svg("line").attr("data-slot", "chart-reference-rule") : null),
                  h.span.attrs({ ...chartPart("reference-label"), "aria-hidden": "true" }).children(visible),
                  h.span.attr("data-slot", "chart-reference-text").children(strings.referenceLine(heard))
                );
            },
            points: ({ element, dataKey, size = "md", variant = "default" }) => {
              const { series, index, paint } = known("ScatterChart.Points", dataKey);
              const nominal = POINT_SIZE[size];
              return withOwnStyle(
                attributed(element ?? h.svg, {
                  "data-slot": "chart-points",
                  "data-series": String(index),
                  "data-size": size,
                  "data-variant": variant,
                  [SCATTER_SERIES_KEY]: dataKey,
                  [SCATTER_DOT]: String(nominal),
                  "aria-hidden": "true",
                }),
                styleOf([
                  ["--chart-series-paint", paint],
                  ["--chart-series", index],
                  ["--_bleed", `${String(nominal / 2 + 1)}px`],
                ])
              ).children(
                measured && series !== undefined
                  ? svg("path").attrs({ "data-slot": "chart-points-path", d: "" })
                  : null
              );
            },
            line: ({ element, dataKey, curve = "linear", variant = "default" }) => {
              const { series, index, paint } = known("ScatterChart.Line", dataKey);
              return withOwnStyle(
                attributed(element ?? h.svg, {
                  ...chartPart("line-series"),
                  "data-series": String(index),
                  "data-variant": variant,
                  [SCATTER_SERIES_KEY]: dataKey,
                  [SCATTER_CURVE]: curve,
                  "aria-hidden": "true",
                }),
                styleOf([
                  ["--chart-series-paint", paint],
                  ["--chart-series", index],
                ])
              ).children(
                measured && series !== undefined && series.xs.length > 0
                  ? svg("path").attrs({ "data-slot": "chart-line", "data-part": "solid", d: "" })
                  : null
              );
            },
            activeDot: <R = never>({
              element,
              variant = "ring",
            }: ScatterChartActiveDotOptions<Msg, R> = {}) =>
              attributed(element ?? h.svg, {
                ...chartPart("active-dot"),
                "data-variant": variant,
                "aria-hidden": "true",
              }).children(measured ? svg("circle").attrs({ "data-slot": "chart-dot", r: "0" }) : null),
            tooltip: (options = {}) =>
              tooltipShell(
                h,
                {
                  popup: core.tooltipPopup(options.element ?? h.div),
                  variant: options.variant ?? "default",
                  open: core.open,
                  held: core.model.tooltip.held !== null,
                  openedBy: core.model.tooltip.openedBy,
                  pointerType: core.model.input,
                  positioner: {},
                },
                (options.content ?? defaultContent)(content)
              ),
            legend: <R = never>({
              element = h.ul,
              side = "bottom",
              series,
              item,
            }: ScatterChartLegendOptions<Msg, R, keyof C & string> = {}) => {
              const keys: readonly string[] = series ?? Object.keys(text.config);
              return element.attrs({ ...chartPart("legend"), "data-side": side }).children(
                ...keys.map((dataKey) => {
                  const { paint } = known("ScatterChart.LegendItem", dataKey);
                  const index = scatter.series.findIndex((entry) => entry.key === dataKey);
                  const entry: ScatterChartLegendEntry<Msg> = {
                    key: dataKey,
                    swatch: ({ element: swatch = h.span } = {}) => swatchOf(swatch, paint, marks[dataKey]),
                    label: ({ element: name = h.span } = {}) =>
                      name.attr("data-slot", "chart-series-label").children(seriesLabel(text, dataKey).text),
                  };
                  const li = h.li
                    .key(dataKey)
                    .attrs({ "data-slot": "chart-legend-item", "data-series": String(index) });
                  return item === undefined ? li.children(entry.swatch(), entry.label()) : item(li, entry);
                })
              );
            },
            table: (options = {}) =>
              tablePart(h, {
                id,
                locale,
                table: () => (scatter.empty ? null : tableOf(text, label)),
                shown: core.model.table.shown,
                page: core.model.table.page,
                tableToggle: core.tableToggle,
                tableContent: core.tableContent,
                tablePage: core.tablePage,
              })(options),
            empty: emptyPart(h, scatter.empty, strings.noData),
            headline: headlinePart(h),
            takeaway: takeawayPart(h),
            background: (options) => {
              backgrounds += 1;
              return backgroundOf(h, `${id}-bg-${String(backgrounds)}`.replace(/[^\w-]/gu, "_"), options);
            },
          };
          return view(parts);
        },
      });
    },
  });
};
