/**
 * Fuse's RadarChart for Effect UI: React Fuse's `RadarChart.Root` and its parts, drawn from the same
 * core modules.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: the kit has no chart module, so this is a headless component in the kit's style.
 *   `props` holds Root's data props, and the consumer's model holds the selected series: every
 *   change is a `RequestedSelectedKey` event with its `reason`, which the consumer stores and passes
 *   back as `selectedKey`.
 * - Runtime: the polar Root's mount runs each series layer as a mark of its own, which grows from
 *   the center on its series' stagger, moves each spoke's radius to new data, and crossfades when
 *   the spoke count changes. The Grid's hand, the active dots and the tooltip turn on the Root's
 *   angle follower, which a pointer step glides and a key step lands at once.
 * - Parts and their `data-slot`: `root` (`radar-chart`), `grid`, `angleAxis`, `radiusAxis`, `area`,
 *   `line`, `dots`, `activeDot`, `glow`, `background`, `empty`, `headline`, `takeaway`, `legend`,
 *   `legendToggleGroup`, `table` and `tooltip`, with React Fuse's markup, `data-slot`s and
 *   `chart.css`, and `RadarChartSkeleton`.
 * - Server render: the view draws every layer at rest, so the first paint matches React Fuse's
 *   server HTML, and the stylesheet hides the series until the entrance writes `data-drawn`.
 * - Tab stop: the current option enters the tab order once the browser measures and draws the
 *   plot, as in React Fuse.
 * - Names: the figure is named by the required `label` or `labelledBy`; the plot is one listbox with
 *   one option per spoke, named as React Fuse names them, and ArrowUp and ArrowDown focus a series.
 *
 * **Decided differences from React Fuse**
 *
 * - The consumer owns selection: there is no `defaultSelectedKey`.
 * - A series' `icon` is an icon function, such as `Lightning`, where React Fuse takes an element.
 * - `intro` is a prop, where React Fuse reads `data-intro` off the figure.
 * - The config's checks run when the chart renders: a fifth series throws `radar-series-cap` in
 *   development and draws the first four in production, where React Fuse also fails the type of a
 *   fifth literal key, a stack, a projection, an interval or a color that is not a role.
 * - Each closed part takes its layer's element in `element`, such as `h.svg.class("…")`, and `glow`
 *   takes the marks it wraps after its element, where React Fuse takes `className`, `style` and
 *   children.
 * - Each series layer names its series in a private `data-chart-series-key` attribute, which the
 *   runtime reads.
 * - The tooltip's positioner is a popover inside the figure, which the polar Root's runtime puts on
 *   its lane's corner with the kit's `Positioning.place`, where React Fuse hands the corner to Base
 *   UI as a virtual anchor.
 * - Escape closes the topmost open layer, so a tooltip in a dialog closes before the dialog does,
 *   and two open tooltips close one by one. In React Fuse, one Escape closes them all while focus is
 *   outside the plot.
 * - A thrown `ChartCompositionError` fails the chart's core, which Effect UI logs, and the chart
 *   shows the fallback its caller gives, where React Fuse's reaches the nearest error boundary.
 *
 * @module
 */
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { radarDrawingIn } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { SeriesModel } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { radarModel, RADAR_SERIES_CAP } from "@elmeragroup/fuse-core/components/chart/chart-polar-series";
import type {
  ChartCategoryKey,
  ChartRowOf,
  ValueFormat,
} from "@elmeragroup/fuse-core/components/chart/chart-types";
import { formatValue } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import {
  buildCartesianModel,
  layoutTicks,
} from "@elmeragroup/fuse-core/components/chart/layout/cartesian-model";
import {
  ChartDataError,
  DATA_MESSAGES,
  dataMessage,
  isChartDevelopment,
  assertKnownKey,
  issueRecords,
} from "@elmeragroup/fuse-core/components/chart/layout/errors";
import type { IssueRecord } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { labelBound } from "@elmeragroup/fuse-core/components/chart/layout/label-bound";
import { labelWidth } from "@elmeragroup/fuse-core/components/chart/layout/label-width";
import { CHART_SPRINGS } from "@elmeragroup/fuse-core/components/chart/layout/motion";
import { boxPercent, polarPoint, sweepOf } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import {
  rayLabelMaxWidth,
  rayLabelOffset,
  spokeLabelsRoom,
} from "@elmeragroup/fuse-core/components/chart/layout/polar-labels";
import { TRACK_GROW, TRACK_GROW_DURATION } from "@elmeragroup/fuse-core/components/chart/layout/polar-motion";
import {
  radarCover,
  radarRadius,
  radarRingPath,
  radarRingsOf,
  spokeAngle,
} from "@elmeragroup/fuse-core/components/chart/layout/radar";
import { ringAnchor } from "@elmeragroup/fuse-core/components/chart/layout/ring-labels";
import { pathNumber } from "@elmeragroup/fuse-core/components/chart/layout/rounding";
import { springEasing } from "@elmeragroup/fuse-core/components/chart/layout/spring";
import { spokeLabelFit } from "@elmeragroup/fuse-core/components/chart/radar-chart-dial";
import {
  areaPaths,
  dotPaths,
  linePaths,
  radiiOf,
  spokeStatesOf,
} from "@elmeragroup/fuse-core/components/chart/radar-chart-part";
import type { SeriesPaths } from "@elmeragroup/fuse-core/components/chart/radar-chart-part";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import type { SvgBuilder } from "./bespoke-svg";
import type { ChartConfig } from "./chart-config";
import type { ChartName } from "./chart-model";
import { styleOf, withOwnStyle } from "./chart-style";
import { svg } from "./chart-svg";
import { DEFAULT_LOCALE, makeLocaleReader } from "./locale-reader";
import { PolarCore } from "./polar-core";
import { createKeptModels, hatch, layerAttrs } from "./polar-item-parts";
import type { PolarLayerOptions } from "./polar-item-parts";
import { POLAR_SERIES_KEY } from "./polar-model";
import type { PolarEvents } from "./polar-model";
import { seriesParts } from "./polar-series-parts";
import type { PolarSeriesParts } from "./polar-series-parts";
import { attributed } from "./styled";
import type { TagBuilder } from "./styled";

const LocaleReader = makeLocaleReader("RadarChart");

/** Root's props, as React Fuse's `RadarChart.Root` takes them. */
export type RadarChartProps<Row extends ChartRowOf<Row>, C extends ChartConfig> = {
  /**
   * The rows, one per spoke. The first row's spoke points to 12 o'clock and the rest follow
   * clockwise, so a cyclic profile such as the days of a week puts its last spoke beside its first.
   * Negative values draw inside a zero ring. With no reading the chart shows `empty` and has no tab
   * stop.
   */
  readonly data: readonly Row[];
  /**
   * Keyed by series, as in `Chart`. Each entry takes `label`, `color` and optionally `format`, `icon`,
   * `missing` and `qualityKey`. A radar compares at most 4 series: a fifth key throws
   * `radar-series-cap` in development and draws the first four in production. It takes no `stack`,
   * `projectedFrom`, `interval` or scale.
   */
  readonly config: C;
  /** The column that names each spoke. */
  readonly nameKey: ChartCategoryKey<Row>;
  /**
   * The radius maximum. The niced maximum of the data is the default. A `max` at or above the data
   * maximum ends the domain at `max`, and when the data exceeds `max` the niced data maximum wins,
   * so no reading is clamped. The center is 0, or the niced minimum when a value is negative, and
   * then the grid draws a zero ring.
   */
  readonly max?: number | undefined;
  /**
   * The spoke that is active before any pointer or key moves. Root reads the name once, at mount. If
   * no row names the spoke yet, it turns active when a row first does, unless a reader has already
   * moved the active spoke. While the spoke is active by default, the tooltip opens only while enough
   * of the plot shows.
   */
  readonly defaultActiveName?: string | undefined;
  /** The selected series, which the others dim against, or null. */
  readonly selectedKey?: (keyof C & string) | null | undefined;
  /** `"none"` turns off the entrance, in which each series grows from the center the first time. */
  readonly intro?: "none" | undefined;
  /** Replaces the generated description verbatim. */
  readonly description?: string | undefined;
  /** The locale. Defaults to the nearest `LocaleProvider`'s, else `en-US`. */
  readonly locale?: SupportedLocale | undefined;
};

/** The chart's name: a label, a heading's id, or both. */
export type RadarChartName = ChartName;

/** A series layer's options: its series and its `svg`. */
export type RadarChartSeriesOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /** The series the layer draws, a config key. */
  readonly dataKey: string;
};

/** The Line's options. */
export type RadarChartLineOptions<Msg, R> = RadarChartSeriesOptions<Msg, R> & {
  /**
   * The outline's look. `"dashed"` dashes every edge, and `"quiet"` draws a thin, faint reference,
   * such as last year's series. Defaults to `"default"`.
   */
  readonly variant?: "default" | "dashed" | "quiet" | undefined;
};

/** The Dots' options. */
export type RadarChartDotsOptions<Msg, R> = RadarChartSeriesOptions<Msg, R> & {
  /** The dot's look. `"ring"` draws each dot hollow, in a ring of the series' color. */
  readonly variant?: "default" | "ring" | undefined;
};

/** The Grid's options. */
export type RadarChartGridOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /**
   * The ring shape, polygons through the spokes or circles. When the radius domain reaches below 0
   * the zero ring draws solid. Defaults to `"polygon"`.
   */
  readonly variant?: "polygon" | "circle" | undefined;
};

/** An axis layer's options: its `div`. */
export type RadarChartAxisOptions<Msg, R> = {
  /** The layer's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
};

/** The RadiusAxis' options. */
export type RadarChartRadiusAxisOptions<Msg, R> = RadarChartAxisOptions<Msg, R> & {
  /**
   * The tick label format. The first series' `format` is the default. Without Root's `max`, the
   * series' format also sets the finest ring step. Under `max`, the rings take the steps that fit
   * the radius, whatever the format. The axis shows only the ring values this format prints without
   * rounding. A format coarser than the series' can leave the axis with one label or none, and so
   * can a `max` whose rings fall between the values this format prints.
   */
  readonly format?: ValueFormat | undefined;
};

/** What a radar's `view` receives. */
export type RadarChartParts<Msg> = PolarSeriesParts<Msg> & {
  /**
   * The rings and spokes. When the radius domain reaches below 0 it draws the zero ring solid. Its
   * hand marks the active spoke and turns to the next one the short way round, with the active dots.
   * A key step turns it at once.
   */
  readonly grid: <R = never>(options?: RadarChartGridOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * The spoke labels, one per row, each centered on its spoke past the rim, its nearest edge 6 px
   * out. They never rotate, and they take the frame's gutter beside the dial.
   */
  readonly angleAxis: <R = never>(options?: RadarChartAxisOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /**
   * The ring values beside the first spoke, each on its ring, 0 among them when the domain spans it,
   * or beside the opposite spoke when the series leave that more room. A value shows only at the
   * widths where it clears its neighbors, the series' edges and dots, and the spoke labels.
   */
  readonly radiusAxis: <R = never>(
    options?: RadarChartRadiusAxisOptions<Msg, R>
  ) => TagBuilder<Msg, R, "div">;
  /**
   * Fills between the zero polygon and the series edge. A filled radar is an `area` and a `line` of
   * the same series. An estimated spoke hatches the two quadrilaterals beside it.
   */
  readonly area: <R = never>(options: RadarChartSeriesOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * The series polygon's outline. An estimated spoke dashes the two edges beside it, and a missing
   * one leaves them out.
   */
  readonly line: <R = never>(options: RadarChartLineOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /** A dot on every reading of one series. `"ring"` draws each hollow, in a ring of the series' color. */
  readonly dots: <R = never>(options: RadarChartDotsOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * The dot on one series at the active spoke, on the polygon's edge at the Root's follower angle, so
   * a step carries it along the edges to the new spoke the short way round. Over an edge beside a
   * missing reading it fades out and back in past it, and a missing reading at the active spoke shows
   * no dot.
   */
  readonly activeDot: <R = never>(options: RadarChartSeriesOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * A wrapper that glows the drawn layer of the radar marks inside it. Each wrapped series casts its
   * own color, blurred as `Chart`'s glow blurs a line.
   */
  readonly glow: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    element: TagBuilder<Msg, R, "div">,
    ...marks: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "div">;
};

/** A radar chart's options. */
export type RadarChartOptions<
  Msg,
  Row extends ChartRowOf<Row>,
  C extends ChartConfig,
  RV,
> = RadarChartName & {
  /** The chart's key, unique among the charts in the same view. One in a view needs none. */
  readonly key?: string | undefined;
  readonly props: RadarChartProps<Row, C>;
  readonly onEmit?: ((event: PolarEvents) => NoInfer<Msg> | undefined) | undefined;
  readonly view: (radar: RadarChartParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  /**
   * Shown in place of the chart while it fails, until its `key` changes, such as for a
   * `ChartCompositionError` its props throw. Without it, the failed chart is blank.
   */
  readonly fallback?: (() => View.Content<NoInfer<Msg>, never>) | undefined;
};

/** The Grid's extend spring, sampled once. */
const EXTEND = springEasing(CHART_SPRINGS.extend);

/** A role list's stops as a gradient's, each painting `--_stop`. */
const stopsOf = (stops: readonly string[]) =>
  // A role list may name a role twice, so a stop's place keys it.
  stops.map((stop, index) =>
    svg("stop")
      .key(String(index))
      .attrs({
        offset: String(stops.length < 2 ? 0 : index / (stops.length - 1)),
        style: `--_stop:${stop}`,
      })
  );

/** The radar models this family keeps, by rows and inputs. */
const keptRadars = createKeptModels<SeriesModel>();

/**
 * The radar's model, the same object for the same rows and inputs.
 *
 * @throws {ChartDataError} `radar-series-cap` in development for a fifth series.
 * @throws {ChartCompositionError} The series model's errors for its rows and config.
 */
const radarModelOf = <Row extends ChartRowOf<Row>, C extends ChartConfig>(
  props: RadarChartProps<Row, C>,
  locale: SupportedLocale,
  name: string | undefined
): SeriesModel => {
  const { data, config, nameKey, max } = props;
  const key = JSON.stringify([config, nameKey, max, locale, name]);
  return keptRadars(data, key, config, () => {
    const issues: IssueRecord[] = [];
    const keys = Object.keys(config);
    let drawn: ChartConfig = config;
    if (keys.length > RADAR_SERIES_CAP) {
      const message = DATA_MESSAGES["radar-series-cap"];
      if (isChartDevelopment()) throw new ChartDataError("RadarChart.Root", "radar-series-cap", message);
      issues.push({ rule: "radar-series-cap", subject: "config", message: `RadarChart.Root ${message}` });
      drawn = Object.fromEntries(Object.entries(config).slice(0, RADAR_SERIES_CAP));
    }
    const spokes = buildCartesianModel({
      rows: data,
      series: Object.entries(drawn).map(([key, entry]) => [key, { qualityKey: entry.qualityKey }] as const),
      xKey: nameKey,
      stackOffset: "diverging",
      baseline: "zero",
      include: [],
    });
    const records = issueRecords("RadarChart.Root", spokes.issues, (issue, count) =>
      dataMessage(issue, spokes.rowAt, count)
    );
    // A loop appends, since a spread of many records overflows the stack.
    for (const record of records) issues.push(record);
    return radarModel({
      model: spokes,
      config: drawn,
      known: config,
      rows: data,
      locale,
      sweep: sweepOf(0, 360),
      max,
      name,
      issues,
    });
  });
};

/**
 * A radar chart: at most 4 series over one spoke per row, the first at 12 o'clock and the rest
 * clockwise. The entrance grows series s from the center from 600 ms + s · 150 ms over
 * `--chart-intro`.
 *
 * @param h - The view helper.
 * @param options - The data props, the name, the events and the view that draws the parts.
 * @returns The chart's locale reader around its core.
 */
export const RadarChart = <Msg, Row extends ChartRowOf<Row>, const C extends ChartConfig, RV = never>(
  h: Html.H<Msg>,
  options: RadarChartOptions<Msg, Row, C, RV>
) => {
  const { key, props, onEmit, view, label, labelledBy, fallback } = options;
  return LocaleReader<Msg, RV, never>(h, {
    key,
    fallback,
    view: (reader) => {
      const locale = props.locale ?? reader.locale ?? DEFAULT_LOCALE;
      const polar = radarModelOf(props, locale, label);
      return PolarCore<Msg, RV, never>(h, {
        props: {
          polar,
          selectedKey: props.selectedKey ?? null,
          defaultActive: props.defaultActiveName ?? null,
          intro: props.intro !== "none",
          description: props.description,
          label,
          labelledBy,
        },
        onEmit,
        fallback,
        view: (core) => {
          const { id, box } = core;
          const shared = seriesParts(h, core, polar, props.config, labelledBy);
          /** A series layer at rest: its paint servers, its live group's paths and its outgoing group. */
          const seriesLayer = <R>(
            part: string,
            slot: string,
            layer: RadarChartSeriesOptions<Msg, R>,
            variant: string | undefined,
            paths: (spokes: ReturnType<typeof spokeStatesOf>, radii: readonly number[]) => SeriesPaths,
            look: { readonly hatch: boolean; readonly gradient: "radial" | "linear" | null },
            draw: (first: SeriesPaths) => ReadonlyArray<ReturnType<typeof svg>>
          ) => {
            assertKnown(part, layer.dataKey);
            const radar = radarDrawingIn(polar, part);
            const series = radar.series.find(({ key: name }) => name === layer.dataKey);
            const first = paths(spokeStatesOf(radar, series), radiiOf(radar, series));
            const index = series?.index ?? 0;
            const prefix = `${id}-radar-${slot}-${String(index)}`;
            const stops = series?.stops;
            const gradient =
              stops === undefined || look.gradient === null
                ? null
                : look.gradient === "radial"
                  ? svg("radialGradient")
                      .attrs({ id: `${prefix}-paint`, cx: "0.5", cy: "0.5", r: "0.5" })
                      .children(...stopsOf(stops.toReversed()))
                  : svg("linearGradient")
                      .attrs({ id: `${prefix}-paint`, x1: "0", y1: "0", x2: "1", y2: "1" })
                      .children(...stopsOf(stops));
            return withOwnStyle(
              attributed(layer.element ?? h.svg, {
                "data-slot": slot,
                "data-variant": variant,
                "data-radar-series": "",
                [POLAR_SERIES_KEY]: layer.dataKey,
                ...layerAttrs(box),
                "data-polar-mark": "",
              }),
              styleOf([
                ["--chart-series", index],
                [
                  "--_paint",
                  stops === undefined ? (series?.paint ?? "currentColor") : `url(#${prefix}-paint)`,
                ],
                ["--_base", series?.paint ?? "currentColor"],
                ["--_hatch-paint", `url(#${prefix}-hatch)`],
              ])
            ).children(
              svg("defs").children(
                look.hatch && series !== undefined ? hatch(`${prefix}-hatch`, series.paint) : null,
                gradient
              ),
              svg("g").children(...draw(first)),
              svg("g")
            );
          };
          /** The readout's check of a part's series, as every React Fuse series part makes it. */
          const assertKnown = (part: string, dataKey: string) =>
            assertKnownKey(part, polar.reader.known, dataKey);
          const pathOf = (slot: string, part: string, first: SeriesPaths) =>
            svg("path")
              .key(part)
              .attrs({ "data-slot": slot, "data-part": part, d: first.get(part) ?? "" });
          const parts: RadarChartParts<Msg> = {
            ...shared,
            grid: (options = {}) => {
              const variant = options.variant ?? "polygon";
              const radar = radarDrawingIn(polar, "RadarChart.Grid");
              const { count } = radar;
              return withOwnStyle(
                attributed(options.element ?? h.svg, {
                  "data-slot": "radar-chart-grid",
                  "data-variant": variant,
                  ...layerAttrs(box),
                }),
                styleOf([
                  ["--_grow-duration", TRACK_GROW_DURATION],
                  ["--_grow-easing", TRACK_GROW.easing],
                  ["--_extend-duration", `${String(EXTEND.duration)}ms`],
                  ["--_extend-easing", EXTEND.easing],
                ])
              ).children(
                ...radarRingsOf(radar).map(({ radius, zero }, index) =>
                  svg("path")
                    .key(`ring-${String(radius)}`)
                    .attrs({
                      "data-slot": "radar-chart-grid-ring",
                      "data-zero": zero ? "" : undefined,
                      d: radarRingPath(radius, count, variant),
                      style: `--chart-slot:${String(index)}`,
                    })
                ),
                ...Array.from({ length: count }, (_, index) => {
                  const { x, y } = polarPoint(spokeAngle(index, count), 1);
                  return svg("line")
                    .key(`spoke-${String(index)}`)
                    .attrs({
                      "data-slot": "radar-chart-spoke",
                      x1: "0",
                      y1: "0",
                      x2: pathNumber(x),
                      y2: pathNumber(y),
                      style: `--chart-slot:${String(index)}`,
                    });
                }),
                svg("line").key("hand").attrs({
                  "data-slot": "radar-chart-spoke",
                  "data-part": "hand",
                  x1: "0",
                  y1: "0",
                  x2: "0",
                  y2: "-1",
                })
              );
            },
            angleAxis: (options = {}) => {
              const radar = radarDrawingIn(polar, "RadarChart.AngleAxis");
              const shown = spokeLabelFit(radar);
              // The labels ask the frame for the gutter their widest on the nominal dial needs.
              const room = spokeLabelsRoom(radar.labels, shown);
              return core
                .labelInk(options.element ?? h.div)
                .attrs({
                  "data-slot": "radar-chart-angle-axis",
                  "data-polar-layer": "",
                  "data-outside": "",
                  "data-room": room === undefined ? undefined : String(room),
                  "aria-hidden": "true",
                })
                .children(
                  ...radar.labels.map((text, index) => {
                    const angle = spokeAngle(index, radar.count);
                    const rim = polarPoint(angle, 1);
                    const [left, top] = boxPercent(box, rim.x, rim.y);
                    const offset = rayLabelOffset(angle, labelWidth(text.text), "outside");
                    const min = shown[index] ?? "none";
                    return h.span
                      .key(String(index))
                      .attrs({
                        ...chartPart("radar-angle-label"),
                        "data-min": min === "always" || min === "none" ? undefined : String(min),
                        "data-hidden": min === "none" ? "" : undefined,
                        style: styleOf([
                          ["--_x", `calc(${left} + ${offset.x})`],
                          ["--_y", `calc(${top} + ${offset.y})`],
                          ["--_align-x", "-50%"],
                          ["--_align-y", "-50%"],
                          ["--_max-w", rayLabelMaxWidth(angle)],
                          ["--chart-slot", index],
                        ]),
                      })
                      .children(text.text);
                  })
                );
            },
            radiusAxis: (options = {}) => {
              const radar = radarDrawingIn(polar, "RadarChart.RadiusAxis");
              const radius = radarRadius(radar.domain, 1);
              const format = options.format ?? radar.format;
              // The rings keep every tick, and the axis drops the ones its own format cannot print without
              // rounding.
              const ticks = layoutTicks(radar, format);
              const tickText = (tick: number) => formatValue(locale, tick, format, "tick").text;
              const spokes = spokeLabelFit(radar);
              const { anchor, shown } = ringAnchor(
                ticks.map((tick) => ({ radius: radius(tick), width: labelBound(tickText(tick)) })),
                {
                  inner: 0,
                  angles: radar.labels.map((text, index) => ({
                    angle: spokeAngle(index, radar.count),
                    width: labelBound(text.text),
                    shownAt: spokes[index] ?? "none",
                  })),
                  marks: radarCover(radar),
                }
              );
              return (options.element ?? h.div)
                .attrs({
                  "data-slot": "radar-chart-radius-axis",
                  "data-polar-layer": "",
                  "aria-hidden": "true",
                })
                .children(
                  ...ticks.map((tick, index) => {
                    const [left, top] = boxPercent(box, 0, anchor === 180 ? radius(tick) : -radius(tick));
                    const min = shown[index] ?? "none";
                    return h.span
                      .key(String(tick))
                      .attrs({
                        ...chartPart("radar-radius-label"),
                        "data-min": min === "none" ? undefined : String(min),
                        "data-hidden": min === "none" ? "" : undefined,
                        style: styleOf([
                          ["--_x", left],
                          ["--_y", top],
                          ["--chart-slot", index],
                        ]),
                      })
                      .children(tickText(tick));
                  })
                );
            },
            area: (options) =>
              seriesLayer(
                "RadarChart.Area",
                "radar-chart-area",
                options,
                undefined,
                areaPaths,
                { hatch: true, gradient: "radial" },
                (first) => [
                  pathOf("radar-chart-area-path", "solid", first),
                  pathOf("radar-chart-area-path", "marked", first),
                ]
              ),
            line: (options) =>
              seriesLayer(
                "RadarChart.Line",
                "radar-chart-line",
                options,
                options.variant ?? "default",
                linePaths,
                { hatch: false, gradient: "linear" },
                (first) => [
                  pathOf("radar-chart-line-path", "solid", first),
                  pathOf("radar-chart-line-path", "marked", first),
                  pathOf("radar-chart-line-path", "lone", first),
                ]
              ),
            dots: (options) =>
              seriesLayer(
                "RadarChart.Dots",
                "radar-chart-dots",
                options,
                options.variant ?? "default",
                dotPaths,
                { hatch: false, gradient: null },
                (first) => [
                  svg("path")
                    .key("halo")
                    .attrs({
                      "data-slot": "radar-chart-dot",
                      "data-part": "halo",
                      d: first.get("dots") ?? "",
                    }),
                  svg("path")
                    .key("dots")
                    .attrs({
                      "data-slot": "radar-chart-dot",
                      "data-part": "dots",
                      d: first.get("dots") ?? "",
                    }),
                ]
              ),
            activeDot: (options) => {
              assertKnown("RadarChart.ActiveDot", options.dataKey);
              const radar = radarDrawingIn(polar, "RadarChart.ActiveDot");
              const series = radar.series.find(({ key: name }) => name === options.dataKey);
              return withOwnStyle(
                attributed(options.element ?? h.svg, {
                  "data-slot": "radar-chart-active-dot",
                  "data-radar-series": "",
                  [POLAR_SERIES_KEY]: options.dataKey,
                  ...layerAttrs(box),
                  "data-polar-mark": "",
                }),
                styleOf([
                  ["--chart-series", series?.index ?? 0],
                  ["--_base", series?.paint ?? "currentColor"],
                ])
              ).children(
                svg("g")
                  .attr("data-follow", "")
                  .children(
                    svg("path")
                      .key("halo")
                      .attrs({ "data-slot": "radar-chart-dot", "data-part": "halo", d: "" }),
                    svg("path")
                      .key("dots")
                      .attrs({ "data-slot": "radar-chart-dot", "data-part": "dots", d: "" })
                  )
              );
            },
            glow: (element, ...marks) => element.attr("data-slot", "radar-chart-glow").children(...marks),
          };
          return view(parts);
        },
      });
    },
  });
};
