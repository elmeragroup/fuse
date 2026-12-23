/**
 * Fuse's RadialChart for Effect UI: React Fuse's `RadialChart.Root` and its parts, drawn from the
 * same core modules.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: the kit has no chart module, so this is a headless component in the kit's style.
 *   `props` holds Root's data props, and the consumer's model holds the selected category: every
 *   change is a `RequestedSelectedKey` event with its `reason`, which the consumer stores and passes
 *   back as `selectedKey`.
 * - Runtime: the polar Root's mount runs each ring as a mark of its own, which sweeps in from 0 on
 *   its own stagger, tweens to new data over 480 ms, and grows from 0 when it enters in an update.
 *   The radial frame paints every ring of a frame together with the device-pixel floor, and reduced
 *   motion draws every ring at rest at once.
 * - Parts and their `data-slot`: `root` (`radial-chart`), `bar`, `track`, `glow`, `background`,
 *   `center`, `centerValue`, `centerShare`, `centerMax`, `centerLabel`, `centerName`, `empty`,
 *   `headline`, `takeaway`, `legend`, `legendToggleGroup`, `table` and `tooltip`, with React Fuse's
 *   markup, `data-slot`s and `chart.css`. `RadialChartSkeleton` stands in for the chart while it
 *   loads. The runtime paints each glow with its ring's dash in every frame, through the radial
 *   frame's mirror.
 * - Server render: the view draws every ring at rest, so the first paint matches React Fuse's server
 *   HTML, and the stylesheet hides the rings until the entrance writes `data-drawn`.
 * - Tab stop: the current option enters the tab order once the browser measures and draws the
 *   plot, as in React Fuse.
 * - Names: the figure is named by the required `label` or `labelledBy`; the plot is one listbox with
 *   one option per ring, named as React Fuse names them.
 *
 * **Decided differences from React Fuse**
 *
 * - The consumer owns selection: there is no `defaultSelectedKey`.
 * - A category's `icon` is an icon function, such as `Lightning`, where React Fuse takes an element.
 * - `intro` is a prop, where React Fuse reads `data-intro` off the figure.
 * - The ring tracks never scale out on the first entrance, as the pie's tracks never grow: the kit
 *   gives a mount no way to tell hydration from a fresh mount.
 * - `track` is a part of its own, where React Fuse's radial chart reuses `PieChart.Track`.
 * - A Glow names its category in a private `data-chart-series-key` attribute, which the runtime
 *   reads.
 * - The parts the pie shares take their content as the pie's do: `center` after its element,
 *   `takeaway` as `text`, `empty` as `content` and `centerName`'s idle text as `text`.
 * - The tooltip's positioner is a popover inside the figure, which the polar Root's runtime puts on
 *   its lane's corner with the kit's `Positioning.place`, where React Fuse hands the corner to Base
 *   UI as a virtual anchor. The positioner lands there at once, so the popup's placement hold waits
 *   only for its content to be measured.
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

import { radialModel } from "@elmeragroup/fuse-core/components/chart/chart-polar-item";
import { radialDrawingIn } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { ItemModel, RadialRing } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type {
  ChartCategoryKey,
  ChartQualityKey,
  ChartRowOf,
  ChartSeriesKey,
  ValueFormat,
} from "@elmeragroup/fuse-core/components/chart/chart-types";
import { ringTrack } from "@elmeragroup/fuse-core/components/chart/layout/arc-path";
import { CHART_SPRINGS } from "@elmeragroup/fuse-core/components/chart/layout/motion";
import { parseSweep, sweepOf } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import type { Sweep } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { TRACK_GROW, TRACK_GROW_DURATION } from "@elmeragroup/fuse-core/components/chart/layout/polar-motion";
import { DIAL_MARKS, paintAt, segmentsOf } from "@elmeragroup/fuse-core/components/chart/layout/rings";
import type { RingMaxima } from "@elmeragroup/fuse-core/components/chart/layout/rings";
import { numberOf } from "@elmeragroup/fuse-core/components/chart/layout/scalar";
import { springEasing } from "@elmeragroup/fuse-core/components/chart/layout/spring";
import { POP_DURATION, POP_EASING } from "@elmeragroup/fuse-core/dom/chart/chart-pie-frame";
import { ringDash } from "@elmeragroup/fuse-core/dom/chart/chart-ring-frame";
import type { RingPlace } from "@elmeragroup/fuse-core/dom/chart/chart-ring-frame";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import type { SvgBuilder } from "./bespoke-svg";
import type { ChartConfig } from "./chart-config";
import type { ChartName } from "./chart-model";
import { styleOf, withOwnStyle } from "./chart-style";
import { svg } from "./chart-svg";
import { DEFAULT_LOCALE, makeLocaleReader } from "./locale-reader";
import { PolarCore } from "./polar-core";
import { createKeptModels, hatch, itemParts, layerAttrs } from "./polar-item-parts";
import type { PolarItemParts, PolarLayerOptions } from "./polar-item-parts";
import type { PolarEvents } from "./polar-model";
import { attributed } from "./styled";

const LocaleReader = makeLocaleReader("RadialChart");

/** Each ring's maximum: one for every ring, or a column of each row's own. */
type RadialChartMaxima<Row> =
  | {
      /**
       * One maximum for every ring. Without it or `maxKey`, the largest value fills its ring. Pass
       * `max` or `maxKey`, not both.
       */
      readonly max?: number | undefined;
      readonly maxKey?: undefined;
    }
  | {
      /**
       * The column that holds each row's own maximum, such as a budget per ring. Pass `max` or
       * `maxKey`, not both.
       */
      readonly maxKey: ChartSeriesKey<Row>;
      readonly max?: undefined;
    };

/** Root's props, as React Fuse's `RadialChart.Root` takes them. */
export type RadialChartProps<Row extends ChartRowOf<Row>, C extends ChartConfig> = RadialChartMaxima<Row> & {
  /**
   * The rows, one per ring, the first outermost. Sort rings in one unit largest first, so the
   * longest arc holds the largest value. A negative value throws `negative-polar-value`. Each ring
   * fills its value's share of its maximum and never laps. A value past its maximum fills the whole
   * sweep and sets `data-over-max` on its ring, and the center, the tooltip and the table keep the
   * true share. A data update morphs each ring to its new value, and every value above 0 keeps at
   * least one device pixel of arc. With no reading the chart shows `empty` and has no tab stop.
   */
  readonly data: readonly Row[];
  /**
   * One entry per category, keyed by category value. Each entry takes `label`, `color` and
   * optionally `format` and `icon`, and its colors are `ChartPolarColor` roles. Root's `qualityKey`
   * names the quality column.
   */
  readonly config: C;
  /** The column that names each ring. */
  readonly nameKey: ChartCategoryKey<Row>;
  /** The column that fills each ring. */
  readonly valueKey: ChartSeriesKey<Row>;
  /** The column that holds each ring's `ChartQuality`. An estimated ring draws hatched. */
  readonly qualityKey?: ChartQualityKey<Row> | undefined;
  /** The value format. A category's config `format` overrides it. */
  readonly valueFormat?: ValueFormat | undefined;
  /** The fraction of the outer radius where the innermost ring starts. Defaults to 0.3. */
  readonly innerRadius?: number | undefined;
  /**
   * Degrees from 12 o'clock, clockwise, where each ring's sweep starts. An angle that is not a
   * finite number, here or in `endAngle`, throws `invalid-sweep`.
   */
  readonly startAngle?: number | undefined;
  /**
   * Degrees from 12 o'clock, clockwise, where a full ring's sweep ends. A shorter sweep draws a
   * gauge, and the chart keeps the aspect of the sweep's bounding box.
   */
  readonly endAngle?: number | undefined;
  /**
   * The ring that is active before any pointer or key moves. Root reads the key once, at mount. If
   * the data has no ring for the key yet, the ring turns active when the data first has one, unless
   * a reader has already moved the active ring.
   */
  readonly defaultActiveKey?: (keyof C & string) | undefined;
  /** The selected category, which the others dim against, or null. */
  readonly selectedKey?: (keyof C & string) | null | undefined;
  /**
   * `"none"` turns off the entrance, in which the rings sweep in the first time the chart comes into
   * view.
   */
  readonly intro?: "none" | undefined;
  /** Replaces the generated description verbatim. */
  readonly description?: string | undefined;
  /** The locale. Defaults to the nearest `LocaleProvider`'s, else `en-US`. */
  readonly locale?: SupportedLocale | undefined;
};

/** The chart's name: a label, a heading's id, or both. */
export type RadialChartName = ChartName;

/** The Bar's options. */
export type RadialChartBarOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /**
   * The ring's look. `"dotted"` draws 40 dots per sweep and fills the value's share of them, whole
   * dots only. Defaults to `"default"`.
   */
  readonly variant?: "default" | "dotted" | undefined;
};

/** What a radial chart's `view` receives. */
export type RadialChartParts<Msg> = PolarItemParts<Msg> & {
  /**
   * The rings, one per row, the first outermost. Each fills its share of its maximum and never laps,
   * and a ring past its maximum fills the sweep with `data-over-max`. A role list paints along the
   * sweep. An estimated ring paints a hatch of its own color, and a missing one draws nothing. The
   * active ring scales to 1.03 and the rings outside it to 1.02 on a spring, and the rest dim.
   */
  readonly bar: <R = never>(options?: RadialChartBarOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /** The unfilled sweep behind each ring, with the ring's caps. It draws at once, before the entrance. */
  readonly track: <R = never>(options?: PolarLayerOptions<Msg, R>) => SvgBuilder<Msg, R>;
};

/** A radial chart's options. */
export type RadialChartOptions<
  Msg,
  Row extends ChartRowOf<Row>,
  C extends ChartConfig,
  RV,
> = RadialChartName & {
  /** The chart's key, unique among the charts in the same view. One in a view needs none. */
  readonly key?: string | undefined;
  readonly props: RadialChartProps<Row, C>;
  readonly onEmit?: ((event: PolarEvents) => NoInfer<Msg> | undefined) | undefined;
  readonly view: (radial: RadialChartParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  /**
   * Shown in place of the chart while it fails, until its `key` changes, such as for a
   * `ChartCompositionError` its props throw. Without it, the failed chart is blank.
   */
  readonly fallback?: (() => View.Content<NoInfer<Msg>, never>) | undefined;
};

/** The rings' hover spring, the Motion table's 400/25, sampled once. */
const HOVER = springEasing(CHART_SPRINGS.pop);

/** A ring's band width. */
const bandOf = (ring: RadialRing) => ring.band.outer - ring.band.inner;

/** The dash attributes a ring path takes at an angle, as React Fuse writes them at first render. */
const dashAttrs = (angle: number, place: RingPlace, sweep: Sweep) => {
  const dash = ringDash(angle, place, sweep, null);
  return {
    pathLength: String(sweep.width),
    "stroke-dasharray": dash.dasharray,
    "stroke-dashoffset": String(dash.dashoffset),
    "stroke-linecap": dash.linecap,
  };
};

/** One ring: its value's path, its mask over segments or dots, and its group. */
const ringMark = (ring: RadialRing, index: number, sweep: Sweep, dotted: boolean, prefix: string) => {
  const look = dotted
    ? "dots"
    : ring.stops !== undefined && ring.quality !== "estimated"
      ? "segments"
      : "solid";
  const place: RingPlace = {
    radius: ring.band.radius,
    band: bandOf(ring),
    mode: look === "dots" ? "dots" : "dash",
  };
  const track = ringTrack(ring.band.radius, sweep);
  const dash = dashAttrs(ring.angle, place, sweep);
  const paint = ring.quality === "estimated" ? `url(#${prefix}-hatch-${String(index)})` : ring.paint;
  const mask = `${prefix}-mask-${String(index)}`;
  const cell = sweep.width / DIAL_MARKS;
  const dots = (faint: boolean) =>
    svg("path").attrs({
      "data-slot": "radial-chart-ring",
      "data-part": "dots",
      "data-faint": faint ? "" : undefined,
      d: track,
      pathLength: String(sweep.width),
      "stroke-dasharray": `0 ${String(cell)}`,
      "stroke-dashoffset": String(-cell / 2),
      mask: faint ? undefined : `url(#${mask})`,
    });
  const group = svg("g")
    .key(ring.key)
    .attrs({
      "data-chart-ring": "",
      "data-over-max": ring.over ? "" : undefined,
      "data-quality": ring.quality,
      style: styleOf([
        ["--chart-slot", index],
        ["--chart-series", ring.series],
        ["--_band", bandOf(ring)],
        ["--_paint", paint],
      ]),
    });
  if (look === "solid")
    return group.children(svg("path").attrs({ "data-slot": "radial-chart-ring", d: track, ...dash }));
  return group.children(
    // The region covers the whole dial and a hovered ring's scale, past the 10% default.
    svg("mask")
      .attrs({ id: mask, maskUnits: "userSpaceOnUse", x: "-1.5", y: "-1.5", width: "3", height: "3" })
      .children(
        svg("path").attrs({ "data-slot": "radial-chart-ring", "data-part": "mask", d: track, ...dash })
      ),
    ...(look === "dots"
      ? [dots(true), dots(false)]
      : [
          svg("g")
            .attr("mask", `url(#${mask})`)
            .children(
              ...segmentsOf(sweep).map((segment) =>
                svg("path")
                  .key(String(segment.start))
                  .attrs({
                    "data-slot": "radial-chart-ring",
                    "data-part": "segment",
                    d: ringTrack(ring.band.radius, sweepOf(segment.start, segment.end)),
                    style: `--_paint:${paintAt(ring.stops ?? [], segment.share)}`,
                  })
              )
            ),
        ])
  );
};

/** The radial models this family keeps, by rows and inputs. */
const keptRadials = createKeptModels<ItemModel>();

/**
 * The radial chart's model, the same object for the same rows and inputs.
 *
 * @throws {ChartCompositionError} `invalid-sweep` for an angle that is not finite, and the item
 *   model's errors for its rows and config.
 */
const radialModelOf = <Row extends ChartRowOf<Row>, C extends ChartConfig>(
  props: RadialChartProps<Row, C>,
  locale: SupportedLocale,
  name: string | undefined
) => {
  const {
    data,
    config,
    nameKey,
    valueKey,
    qualityKey,
    valueFormat,
    innerRadius = 0.3,
    startAngle = 0,
    endAngle = 360,
    max,
    maxKey,
  } = props;
  const key = JSON.stringify([
    config,
    nameKey,
    valueKey,
    qualityKey,
    valueFormat,
    innerRadius,
    startAngle,
    endAngle,
    max,
    maxKey,
    locale,
    name,
  ]);
  return keptRadials(data, key, config, () => {
    const maxima: RingMaxima =
      maxKey !== undefined
        ? { kind: "rows", maxima: data.map((row) => numberOf(row[maxKey]) ?? null) }
        : max !== undefined
          ? { kind: "root", max }
          : { kind: "largest" };
    return radialModel({
      rows: data,
      config,
      nameKey,
      valueKey,
      qualityKey,
      valueFormat,
      sweep: parseSweep("RadialChart.Root", startAngle, endAngle),
      locale,
      name,
      part: "RadialChart.Root",
      maxima,
      innerRadius,
    });
  });
};

/**
 * A radial bar chart: one ring per row, the first outermost, each filling its value's share of its
 * maximum. The entrance sweeps ring i in from 160 ms + i · 100 ms over `--chart-intro`.
 *
 * @param h - The view helper.
 * @param options - The data props, the name, the events and the view that draws the parts.
 * @returns The chart's locale reader around its core.
 */
export const RadialChart = <Msg, Row extends ChartRowOf<Row>, const C extends ChartConfig, RV = never>(
  h: Html.H<Msg>,
  options: RadialChartOptions<Msg, Row, C, RV>
) => {
  const { key, props, onEmit, view, label, labelledBy, fallback } = options;
  return LocaleReader<Msg, RV, never>(h, {
    key,
    fallback,
    view: (reader) => {
      const locale = props.locale ?? reader.locale ?? DEFAULT_LOCALE;
      const polar = radialModelOf(props, locale, label);
      return PolarCore<Msg, RV, never>(h, {
        props: {
          polar,
          selectedKey: props.selectedKey ?? null,
          defaultActive: props.defaultActiveKey ?? null,
          intro: props.intro !== "none",
          description: props.description,
          label,
          labelledBy,
        },
        onEmit,
        fallback,
        view: (core) => {
          const { id, box } = core;
          const radial = radialDrawingIn(polar, "RadialChart.Bar");
          const { sweep } = radial;
          const parts: RadialChartParts<Msg> = {
            ...itemParts(h, core, polar, props.config, radial.innerRadius, labelledBy),
            bar: (options = {}) => {
              const variant = options.variant ?? "default";
              const prefix = `${id}-radial`;
              return withOwnStyle(
                attributed(options.element ?? h.svg, {
                  "data-slot": "radial-chart-bar",
                  "data-variant": variant,
                  ...layerAttrs(box),
                  "data-polar-mark": "",
                }),
                styleOf([
                  ["--_spring-duration", `${String(HOVER.duration)}ms`],
                  ["--_spring-easing", HOVER.easing],
                ])
              ).children(
                svg("defs").children(
                  ...radial.rings.map((ring, index) =>
                    ring.quality === "estimated"
                      ? hatch(`${prefix}-hatch-${String(index)}`, ring.paint)
                      : null
                  )
                ),
                ...radial.rings.map((ring, index) =>
                  ringMark(ring, index, sweep, variant === "dotted", prefix)
                )
              );
            },
            track: (options = {}) =>
              withOwnStyle(
                attributed(options.element ?? h.svg, { "data-layer": "track", ...layerAttrs(box) }),
                styleOf([
                  ["--_spring-duration", POP_DURATION],
                  ["--_spring-easing", POP_EASING],
                  ["--_grow-duration", TRACK_GROW_DURATION],
                  ["--_grow-easing", TRACK_GROW.easing],
                ])
              ).children(
                ...radial.rings.map((ring, index) => {
                  const place: RingPlace = { radius: ring.band.radius, band: bandOf(ring), mode: "dash" };
                  return svg("path")
                    .key(ring.key)
                    .attrs({
                      "data-slot": "pie-chart-track",
                      "data-chart-ring": "",
                      "data-chart-ring-track": "",
                      d: ringTrack(ring.band.radius, sweep),
                      ...dashAttrs(sweep.width, place, sweep),
                      style: styleOf([
                        ["--chart-slot", index],
                        ["--_band", bandOf(ring)],
                      ]),
                    });
                })
              ),
          };
          return view(parts);
        },
      });
    },
  });
};
