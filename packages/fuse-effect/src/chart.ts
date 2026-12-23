/**
 * Fuse's cartesian chart for Effect UI, also exported as `BarChart`, `LineChart` and `AreaChart`:
 * React Fuse's `Chart.Root` and its parts, drawn from the same core modules.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: the kit has no chart module, so this is a headless component in the kit's style.
 *   `props` holds Root's data props and `panels`, and the consumer's model holds the selected
 *   series: every change is a `RequestedSelectedKey` event with its `reason`, which the consumer
 *   stores and passes back as `selectedKey`. `ChangedActivePoint` reports the active point.
 * - Runtime: one mount on the frame runs React Fuse's Root runtime, the commit history, the motion
 *   loop, the entrance and the stack floors, over marks the view draws at rest from the same
 *   placement. A data update moves each bar that stays over 480 ms, a change of `xRange` alone
 *   snaps, a resize settles, and reduced motion snaps every update.
 * - Parts and their `data-slot`: `root` (`chart`), `panel`, `barGroup`, `bar`, `line`, `area`,
 *   `dots`, `marker`, `grid`, `referenceLine`, `referenceArea`, `background`, `glow`, `reveal`,
 *   `xAxis`, `yAxis`, `crosshair`, `slotLabel`, `activeDot`, `activeValue`, `activeValueLine`,
 *   `headline`, `headlineValue`, `takeaway`, `empty`, `tooltip`, `legend`, `legendToggleGroup` and
 *   `table`, and `ChartSkeleton`, with React Fuse's markup, `data-slot`s and `chart.css`.
 * - Bars: above 100 slots a Bar draws one path per paint step, as React Fuse's path form does.
 * - Wrappers: `glow` and `reveal` return a `div` that wraps the marks passed to its `.children`, as
 *   React Fuse's `Chart.Glow` and `Chart.Reveal` wrap their children.
 * - Motion: a data update crossfades a Line, an Area, the path form and each mark attached to them,
 *   fading out a copy of the old drawing while the new one fades in.
 * - Server render: the view draws every mark at rest from the same placement, so the first paint
 *   matches React Fuse's server HTML, and the mount hydrates it without replacing a node.
 * - Tab stop: the current option enters the tab order once the browser measures and draws the
 *   plot, as in React Fuse.
 * - Tooltip: the popup rests 8 px above the marks under it, glides between slots, places again when
 *   a tween lands, flips and shifts as React Fuse's does, and keeps a `defaultActiveX` popup shut
 *   while the plot is out of view. Its placement runs the kit's `Positioning` over React Fuse's
 *   anchor, roof and offsets.
 * - Names: the figure is named by the required `label` or `labelledBy`; the plot is one listbox
 *   with one option per keyboard step, named as React Fuse names them.
 *
 * **Decided differences from React Fuse**
 *
 * - The consumer owns selection: there is no `defaultSelectedKey`.
 * - A series' `icon` is an icon function, such as `Lightning`, where React Fuse takes an element.
 * - Panels are data, `props.panels`, in place of Panel registration. A plot part called on the
 *   chart while it has Panels throws `part-outside-panel` when it is built.
 * - `series-drawn-twice` throws when the second mark is built, where React Fuse throws once it
 *   mounts. A part built twice and dropped once throws too.
 * - Escape closes the topmost open layer, so a tooltip in a dialog closes before the dialog does,
 *   and two open tooltips close one by one. In React Fuse, one Escape closes them all while focus is
 *   outside the plot.
 * - A thrown `ChartCompositionError` fails the chart's core, which Effect UI logs, and the chart
 *   shows the fallback its caller gives, where React Fuse's reaches the nearest error boundary.
 * - `intro` and `fade` are props, where React Fuse reads `data-intro` and `data-fade` off the figure.
 * - The XAxis-in-the-last-Panel guidance is not checked, as React Fuse does not check it.
 * - The legend, the table and the tooltip take their content through options: `series` and `item`,
 *   `columns`, and `content`'s parts, where React Fuse takes children.
 * - The crosshair reads `--chart-crosshair-width` at each commit, so a class that changes it alone
 *   shows at the next commit, such as a data or size change.
 * - The tooltip's popup is a popover inside the figure, drawn closed from the first render, where
 *   React Fuse portals it on the first open. The figure's own listeners keep a pointer that moves
 *   into the popup on its slot, because the kit's event payloads carry no `relatedTarget`.
 * - A surface that loses its box closes a `defaultActiveX` popup through a message, which can land
 *   a frame after React Fuse's synchronous close.
 * - The tooltip's roof holds each active dot where it is drawn, where React Fuse's holds the bar
 *   track a dot on a Bar rides.
 * - A crossfade fades an attached mark's old copy out in an element of its own, which each layout
 *   appends after its parts, where React Fuse draws the copy beside the mark. A view owns its
 *   children, so a copy the runtime adds inside a part would not survive its next render.
 * - A Marker and an ActiveValueLine take their value pill as the `valueLabel` option, where React
 *   Fuse takes a `Chart.ValueLabel` child.
 * - The Headline's exposed value is the `headlineValue` part, where React Fuse writes a
 *   `Chart.ActiveValue` inside `Chart.Headline`. `activeValue` is the plot form alone.
 * - `takeaway` takes its sentence as `text`, and `empty` takes its body as `content`, where React
 *   Fuse takes children. `empty` returns `null` while the chart holds data.
 * - Before the plot is measured, the view writes an ActiveValue's rest position as styles, and
 *   from the first measured render on only DrawPlot writes them. React Fuse's render keeps the
 *   styles of its first measured render.
 * - A YAxis whose `format` prints coarser steps than the series' widens its layout's value domain
 *   from the render after the axis mounts, where React Fuse widens it in the commit the axis
 *   mounts in, before paint.
 * - A ReferenceLine or ReferenceArea names its subject, the value or the slots it marks, in a
 *   private descriptor the runtime reads, where React Fuse registers it through context.
 * - `slotLabel` is a sibling part of `crosshair`, since the crosshair's layer is an `svg` that takes
 *   no HTML child. It draws without a crosshair, where React Fuse's renders nothing outside one.
 *   Its `format` defaults to the interval's tick preset, since a part cannot read the XAxis's
 *   `format`; pass the same format to both.
 *
 * The entry also holds the chart families beside the cartesian chart: `GaugeChart`, `PieChart`,
 * `RadialChart`, `RadarChart`, `ClockChart`, `ScatterChart`, `LiveLineChart`, `Sparkline` and `SparklineHover`. Each keeps its compatibility record
 * with React Fuse in its own JSDoc.
 *
 * @module
 */
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import type {
  ChartIntro,
  ChartRowOf,
  ChartScalar,
  ValueFormat,
  XFormat,
} from "@elmeragroup/fuse-core/components/chart/chart-types";
import type { Interval } from "@elmeragroup/fuse-core/components/chart/format/time-format";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { ChartCore } from "./internal/chart-core";
import { deriveChart } from "./internal/chart-derive";
import { legendParts } from "./internal/chart-legend";
import { markParts } from "./internal/chart-mark-parts";
import type { ChartMarkParts } from "./internal/chart-mark-parts";
import { markScope } from "./internal/chart-mark-scope";
import { figureParts } from "./internal/chart-part-figure";
import type { ChartFigureParts } from "./internal/chart-part-figure";
import { seriesReadout } from "./internal/chart-readout";
import { statusText, surfaceNameOf } from "./internal/chart-spoken";
export type { ChartTableColumn, ChartTableOptions } from "./internal/chart-table";
import type { ChartLegendOptions, ChartLegendToggleGroupOptions } from "./internal/chart-legend";
import type { ChartEvents, ChartName } from "./internal/chart-model";
import { KEY, PART, panelOwner, ROOT_OWNER } from "./internal/chart-parts";
import { seriesTablePort, tablePart } from "./internal/chart-table";
import type { ChartTableOptions } from "./internal/chart-table";
import { tooltipPart } from "./internal/chart-tooltip";
import type { ChartTooltipOptions } from "./internal/chart-tooltip";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import type { TagBuilder } from "./internal/styled";
import { Loader } from "./loader";

export type {
  ChartActivePoint,
  ChartEvents,
  ChartName,
  ChartSelectionChangeReason,
} from "./internal/chart-model";
export { formatChartSlot, formatChartValue } from "@elmeragroup/fuse-core/components/chart/chart-format";
export type { ChartMarkParts } from "./internal/chart-mark-parts";
export type { ChartAreaOptions } from "./internal/chart-part-area";
export type { ChartXAxisOptions, ChartYAxisOptions } from "./internal/chart-part-axes";
export type { ChartBarGroupOptions, ChartBarOptions } from "./internal/chart-part-bar";
export type { ChartActiveDotOptions, ChartCrosshairOptions } from "./internal/chart-part-follow";
export type { ChartLineOptions } from "./internal/chart-part-line";
export type { ChartDotsOptions, ChartMarkerOptions } from "./internal/chart-part-points";
export type { ChartWrapperOptions } from "./internal/chart-part-effects";
export type { ChartGridOptions } from "./internal/chart-part-grid";
export type { ChartBackgroundOptions } from "./internal/chart-part-background";
export type { ChartActiveValueLineOptions, ChartActiveValueOptions } from "./internal/chart-part-values";
export type { ChartSlotLabelOptions } from "./internal/chart-part-slot-label";
export { GaugeChart, GaugeChartSkeleton } from "./internal/gauge-chart";
export type {
  GaugeChartCenterValueOptions,
  GaugeChartDotsOptions,
  GaugeChartEmptyOptions,
  GaugeChartFillOptions,
  GaugeChartHeadlineOptions,
  GaugeChartName,
  GaugeChartNeedleOptions,
  GaugeChartOptions,
  GaugeChartParts,
  GaugeChartProgressRingOptions,
  GaugeChartProps,
  GaugeChartRulerOptions,
  GaugeChartSectorOptions,
  GaugeChartSkeletonOptions,
  GaugeChartTakeawayOptions,
  GaugeChartTrackOptions,
  GaugeChartZoneOptions,
} from "./internal/gauge-chart";
export { PieChart } from "./internal/pie-chart";
export type {
  PieChartName,
  PieChartOptions,
  PieChartLabelsOptions,
  PieChartParts,
  PieChartPieOptions,
  PieChartProps,
} from "./internal/pie-chart";
export type {
  ChartPolarTooltipOptions,
  PieChartCenterLineOptions,
  PieChartCenterNameOptions,
  PieChartCenterShareOptions,
  PieChartCenterValueOptions,
  PieChartEmptyOptions,
  PieChartGlowOptions,
  PieChartHeadlineOptions,
  PieChartTakeawayOptions,
  PolarItemParts,
  PolarLayerOptions,
  PolarTooltipContent,
} from "./internal/polar-item-parts";
export type { PolarEvents } from "./internal/polar-model";
export { ClockChart } from "./internal/clock-chart";
export type {
  ClockChartActiveDotOptions,
  ClockChartActiveValueOptions,
  ClockChartAngleAxisOptions,
  ClockChartAreaOptions,
  ClockChartColumnOptions,
  ClockChartDotsOptions,
  ClockChartGridOptions,
  ClockChartLineOptions,
  ClockChartMarkerOptions,
  ClockChartName,
  ClockChartNowOptions,
  ClockChartOptions,
  ClockChartParts,
  ClockChartProps,
  ClockChartRadiusAxisOptions,
  ClockChartReferenceAreaOptions,
  ClockChartReferenceLineOptions,
  ClockChartScrubberOptions,
  ClockChartSeriesOptions,
  ClockChartTooltipOptions,
  ClockChartValueLabelOptions,
  ClockTooltipContent,
} from "./internal/clock-chart-types";
export { RadarChart } from "./internal/radar-chart";
export type {
  RadarChartAxisOptions,
  RadarChartDotsOptions,
  RadarChartGridOptions,
  RadarChartLineOptions,
  RadarChartName,
  RadarChartOptions,
  RadarChartParts,
  RadarChartProps,
  RadarChartRadiusAxisOptions,
  RadarChartSeriesOptions,
} from "./internal/radar-chart";
export type { PolarSeriesParts } from "./internal/polar-series-parts";
export { RadialChart } from "./internal/radial-chart";
export type {
  RadialChartBarOptions,
  RadialChartName,
  RadialChartOptions,
  RadialChartParts,
  RadialChartProps,
} from "./internal/radial-chart";
export { LiveLineChart } from "./internal/live-line-chart";
export type {
  LiveLineChartAreaOptions,
  LiveLineChartBadgeOptions,
  LiveLineChartGridOptions,
  LiveLineChartLineOptions,
  LiveLineChartLiveDotOptions,
  LiveLineChartName,
  LiveLineChartOptions,
  LiveLineChartParts,
  LiveLineChartPoint,
  LiveLineChartProps,
  LiveLineChartTableOptions,
  LiveLineChartTooltipOptions,
  LiveLineChartXAxisOptions,
  LiveLineChartYAxisOptions,
} from "./internal/live-line-chart";
export type { LiveLineChartTimeFormat } from "@elmeragroup/fuse-core/components/chart/live-line-chart-text";
export type { LiveLineChartCurve } from "@elmeragroup/fuse-core/components/chart/layout/live-window";
export { ScatterChart } from "./internal/scatter-chart";
export type {
  ScatterChartActiveDotOptions,
  ScatterChartGridOptions,
  ScatterChartLegendEntry,
  ScatterChartLegendOptions,
  ScatterChartLineOptions,
  ScatterChartName,
  ScatterChartOptions,
  ScatterChartParts,
  ScatterChartPointsOptions,
  ScatterChartProps,
  ScatterChartReferenceLineOptions,
  ScatterChartTableOptions,
  ScatterChartTooltipContent,
  ScatterChartTooltipLabelOptions,
  ScatterChartTooltipOptions,
  ScatterChartTooltipValueOptions,
  ScatterChartXAxisOptions,
  ScatterChartYAxisOptions,
} from "./internal/scatter-chart";
export type { ScatterCurve } from "@elmeragroup/fuse-core/components/chart/chart-types";
export { Sparkline } from "./internal/sparkline";
export type { SparklineOptions } from "./internal/sparkline";
export { SparklineHover } from "./internal/sparkline-hover";
export type { SparklineHoverOptions } from "./internal/sparkline-hover";
export {
  ChartSkeleton,
  ClockChartSkeleton,
  PieChartSkeleton,
  RadarChartSkeleton,
  RadialChartSkeleton,
  ScatterChartSkeleton,
} from "./internal/chart-skeleton";
export type {
  ChartSkeletonOptions,
  PolarChartSkeletonOptions,
  RingChartSkeletonOptions,
} from "./internal/chart-skeleton";
export type {
  ChartEmptyOptions,
  ChartHeadlineOptions,
  ChartHeadlineValueOptions,
  ChartTakeawayOptions,
} from "./internal/chart-part-figure";
export type { ChartReferenceAreaOptions, ChartReferenceLineOptions } from "./internal/chart-part-reference";
export type {
  ChartLegendEntry,
  ChartLegendOptions,
  ChartLegendSide,
  ChartLegendToggleGroupOptions,
  ChartSwatchVariant,
} from "./internal/chart-legend";
export type {
  ChartTooltipContent,
  ChartTooltipEntry,
  ChartTooltipItemsOptions,
  ChartTooltipLabelOptions,
  ChartTooltipOptions,
  ChartTooltipShareOptions,
  ChartTooltipTotalOptions,
  ChartTooltipValueOptions,
} from "./internal/chart-tooltip";

const LocaleReader = makeLocaleReader("Chart");

import type { ChartConfig } from "./internal/chart-config";
export type { ChartConfig, ChartIcon } from "./internal/chart-config";

/**
 * One Panel: a stacked plot with its own y domain that shares the chart's x axis.
 *
 * @template K - The config keys.
 */
export type ChartPanel<K extends string = string> = {
  /** The Panel's key, which `panel` names it by. */
  readonly key: string;
  /** The config keys this Panel draws. List each key in exactly one Panel, and a whole stack in one. */
  readonly series: readonly K[];
  /** As the chart's `yBaseline`, for this Panel. */
  readonly yBaseline?: "zero" | "none" | undefined;
  /** As the chart's `yInclude`, for this Panel. */
  readonly yInclude?: readonly number[] | undefined;
};

/**
 * The series of every Panel whose key type takes `Key`: the one Panel of a literal key, or every
 * series a list of `ChartPanel<K>` declares, whose keys are any string.
 */
type PanelSeries<Panel, Key> = Panel extends {
  readonly key: infer PanelKey;
  readonly series: readonly (infer S)[];
}
  ? Key extends PanelKey
    ? S
    : never
  : never;

/** The Panel keys and the series of one. */
type SeriesOf<P extends readonly ChartPanel[], Key> = PanelSeries<P[number], Key>;

/** What a chart's `view` receives. */
export type ChartParts<Msg, K extends string, P extends readonly ChartPanel<K>[]> = ChartMarkParts<Msg, K> &
  ChartFigureParts<Msg, K> & {
    /**
     * The figure: the description, the instructions, the frame with the plot, the surface and
     * `body`, then the live status. The figure's own `onMount` keeps working: the chart's mount sits
     * in a layer of its own.
     */
    readonly root: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
      element: TagBuilder<Msg, R, "figure">,
      ...body: C
    ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "figure">;
    /**
     * One Panel, named by its key in `props.panels`. Its body draws its own series only, which the
     * callback's parts take in their type.
     */
    readonly panel: <const Key extends P[number]["key"], R = never, RB = never>(
      key: Key,
      element: TagBuilder<Msg, R, "div">,
      body: (panel: ChartMarkParts<Msg, SeriesOf<P, Key> & string>) => ReadonlyArray<View.Input<Msg, RB>>
    ) => TagBuilder<Msg, R | RB, "div">;
    /**
     * A static list of the series: one item per listed key, a series colored by a threshold listing
     * its `above` side first, each with the side's label and swatch. The list is visible text, so
     * screen readers read it, and its swatches are decoration.
     */
    readonly legend: <R = never>(options?: ChartLegendOptions<Msg, R, K>) => TagBuilder<Msg, R, "ul">;
    /**
     * Fuse's ToggleGroup over the chart's `selectedKey`: each toggle asks for its series through
     * `RequestedSelectedKey` with reason `"legend"`, and pressing the pressed toggle asks for none. One
     * toggle is pressed at a time. While the group is drawn, Enter on the plot's option and a plot
     * click select a series too. Each change is announced through the chart's status region, and
     * hovering or focusing a toggle highlights its series. The group is one tab stop, and the arrows
     * move between toggles.
     */
    readonly legendToggleGroup: <R = never>(
      options?: ChartLegendToggleGroupOptions<Msg, R, K>
    ) => View.Content<Msg, R>;
    /**
     * A "Show as table" button and the chart's data as a table, which stays in the accessibility tree
     * while it is visually collapsed. The table lists every slot of the full data, pages past 500 rows
     * by calendar period, and carries one column per series and per multi-series stack total. It
     * draws nothing while the chart has no data.
     */
    readonly table: <R = never>(options?: ChartTableOptions<Msg, R>) => TagBuilder<Msg, R, "div"> | null;
    /**
     * The popup over the active slot, which a pointer can move into. It is hidden from screen
     * readers, which read the same values from the plot's option. It flips below the plot when the
     * viewport has no room above, and on a horizontal chart it sits above or below the active row.
     * The popup stays while the pointer is on the plot or inside it, and while the option has focus.
     * Escape closes it. Touch passes through the popup to the plot, except on a popup that scrolls,
     * where a drag scrolls it and a tap dismisses it.
     */
    readonly tooltip: <R = never, RB = never>(
      options?: ChartTooltipOptions<Msg, R, RB>
    ) => View.Content<Msg, R | RB>;
    /** The active slot, or null. */
    readonly active: number | null;
  };

/** The x axis's scale and the format its labels take, a number format on a linear axis. */
export type ChartAxisProps =
  | {
      /** `"band"` slots, the default, or `"point"` slots. */
      readonly xScale?: "band" | "point" | undefined;
      /** A time format for a time axis's labels. */
      readonly xFormat?: XFormat | undefined;
    }
  | {
      /**
       * A numeric x axis, which places each row at its x number. It takes a line or an area, and a
       * bar under it throws `bar-on-linear-axis`.
       */
      readonly xScale: "linear";
      /** A number format for the axis's labels. */
      readonly xFormat?: ValueFormat | undefined;
    };

/** Root's data props, as React Fuse's `Chart.Root` takes them, with `panels` as data. */
export type ChartProps<
  Row,
  C extends ChartConfig,
  P extends readonly ChartPanel<keyof C & string>[],
> = ChartAxisProps & {
  readonly data: readonly Row[];
  readonly config: C;
  readonly xKey: keyof Row & string;
  readonly panels?: P | undefined;
  /** The selected series, which the consumer stores from `RequestedSelectedKey`. */
  readonly selectedKey: (keyof C & string) | null;
  readonly orientation?: "vertical" | "horizontal" | undefined;
  readonly stackOffset?: "diverging" | "expand" | undefined;
  readonly yBaseline?: "zero" | "none" | undefined;
  readonly yInclude?: readonly number[] | undefined;
  readonly xRange?: readonly [ChartScalar, ChartScalar] | undefined;
  readonly defaultXRange?: readonly [ChartScalar, ChartScalar] | undefined;
  readonly defaultActiveX?: ChartScalar;
  readonly interval?: Interval | undefined;
  readonly period?: readonly [ChartScalar, ChartScalar] | undefined;
  readonly now?: ChartScalar;
  /** The time zone of a time axis. Defaults to the nearest `LocaleProvider`'s. */
  readonly timeZone?: string | undefined;
  readonly xLabel?: string | undefined;
  readonly xInclude?: readonly number[] | undefined;
  readonly description?: string | undefined;
  /** The entrance wipe origin; `"none"` turns the entrance off. */
  readonly intro?: ChartIntro | undefined;
  readonly fade?: "past" | undefined;
  /** The locale. Defaults to the nearest `LocaleProvider`'s, else `en-US`. */
  readonly locale?: SupportedLocale | undefined;
};

/** A chart's options. */
export type ChartOptions<
  Msg,
  Row,
  C extends ChartConfig,
  P extends readonly ChartPanel<keyof C & string>[],
  RV,
> = ChartName & {
  readonly key?: string | undefined;
  readonly props: ChartProps<Row, C, P>;
  readonly onEmit?:
    | ((event: ChartEvents) => NoInfer<Msg> | undefined)
    | {
        readonly RequestedSelectedKey: (
          event: Extract<ChartEvents, { _tag: "RequestedSelectedKey" }>
        ) => NoInfer<Msg> | undefined;
        readonly ChangedActivePoint: (
          event: Extract<ChartEvents, { _tag: "ChangedActivePoint" }>
        ) => NoInfer<Msg> | undefined;
      }
    | undefined;
  readonly view: (chart: ChartParts<Msg, keyof C & string, P>) => View.Content<NoInfer<Msg>, RV>;
  /**
   * Shown in place of the chart while it fails, until its `key` changes, such as for a
   * `ChartCompositionError` a part throws. Without it, the failed chart is blank.
   */
  readonly fallback?: (() => View.Content<NoInfer<Msg>, never>) | undefined;
};

/**
 * A cartesian chart: bars over a shared x axis, in one plot or in Panels.
 *
 * @param h - The view helper.
 * @param options - The data props, the name, the events and the view that draws the parts.
 * @returns The chart's locale reader around its core.
 */
export const Chart = <
  Msg,
  Row extends ChartRowOf<Row>,
  const C extends ChartConfig,
  const P extends readonly ChartPanel<keyof C & string>[] = [],
  RV = never,
>(
  h: Html.H<Msg>,
  options: ChartOptions<Msg, Row, C, P, RV>
) => {
  const { key, props, onEmit, view, label, labelledBy, fallback } = options;
  return LocaleReader<Msg, RV, never>(h, {
    key,
    fallback,
    view: (reader) => {
      const formats =
        props.xScale === "linear"
          ? { timeFormat: undefined, valueFormat: props.xFormat }
          : { timeFormat: props.xFormat, valueFormat: undefined };
      const derived = deriveChart({
        data: props.data,
        config: props.config,
        xKey: props.xKey,
        xScale: props.xScale,
        orientation: props.orientation,
        stackOffset: props.stackOffset,
        yBaseline: props.yBaseline,
        yInclude: props.yInclude,
        xRange: props.xRange,
        defaultXRange: props.defaultXRange,
        interval: props.interval,
        period: props.period,
        now: props.now,
        timeZone: props.timeZone,
        providerTimeZone: reader.timeZone,
        ...formats,
        xLabel: props.xLabel,
        xInclude: props.xInclude,
        description: props.description,
        intro: props.intro,
        fade: props.fade,
        panels: props.panels,
        locale: props.locale ?? reader.locale ?? DEFAULT_LOCALE,
      });
      return ChartCore<Msg, RV, never>(h, {
        props: {
          derived,
          selectedKey: props.selectedKey,
          defaultActiveX: props.defaultActiveX ?? null,
          label,
          labelledBy,
        },
        onEmit,
        fallback,
        view: (core) => {
          const { id, model } = core;
          const scope = markScope(h, core);
          const loader = (owner: string) =>
            scope.frame(owner) === null && !derived.model.empty
              ? Loader(h, { element: h.div.attr("aria-hidden", "true"), label: "" })
              : null;
          const marks = (owner: string) => markParts(scope, owner);
          // The surface draws while the window holds a reading, as React Fuse's `ChartSurface` does.
          const surface =
            derived.model.window === null || derived.model.empty
              ? null
              : core
                  .surface(h.div)
                  .children(
                    labelledBy === undefined ? null : surfaceNameOf(h, id, core.strings.surfaceName),
                    ...core.optionViews().map((option) => h.div.key(option.id).attrs(option.attributes))
                  );
          const status = model.announcement;
          const parts: ChartParts<Msg, string, readonly ChartPanel[]> = {
            ...marks(ROOT_OWNER),
            ...legendParts(h, seriesReadout(core), props.config),
            ...figureParts(h, core),
            table: tablePart(h, seriesTablePort(core, label)),
            tooltip: tooltipPart(h, core, props.config),
            active: core.point.slot,
            root: (element, ...body) =>
              core
                .root(element)
                .children(
                  h.p
                    .attrs({ id: core.description, "data-slot": "chart-description" })
                    .children(derived.description),
                  h.p.attrs(core.instructions).children(core.strings.instructionsCartesian),
                  core
                    .frame(h.div)
                    .children(
                      core.plot(h.div, ROOT_OWNER).children(loader(ROOT_OWNER)),
                      surface,
                      ...body,
                      ...scope.outgoing(ROOT_OWNER)
                    ),
                  core.status(h.div).children(statusText(status))
                ),
            panel: (panelKey, element, body) => {
              const owner = panelOwner(panelKey);
              return element
                .attrs({ ...chartPart("panel"), [PART]: "panel", [KEY]: panelKey })
                .children(
                  core.plot(h.div, owner).children(loader(owner)),
                  ...body(marks(owner)),
                  ...scope.outgoing(owner)
                );
            },
          };
          return view(parts);
        },
      });
    },
  });
};

/** The cartesian chart drawing bars. */
export const BarChart = Chart;
/** The cartesian chart drawing lines. */
export const LineChart = Chart;
/** The cartesian chart drawing areas. */
export const AreaChart = Chart;
