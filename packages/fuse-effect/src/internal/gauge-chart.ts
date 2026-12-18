/**
 * Fuse's GaugeChart for Effect UI: React Fuse's `GaugeChart.Root` and its parts, drawn from the same
 * core modules.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: the kit has no chart module, so this is a headless component in the kit's style. `props`
 *   holds Root's value, domain, format, sweep and entrance, and the gauge sends no events. The meter
 *   is the kit's `Meter`, which Fuse's Meter wraps, drawn bare as React Fuse draws Base UI's.
 * - Runtime: one mount on the cell runs React Fuse's gauge Root: the motion loop that moves the
 *   reading's share, the entrance once the dial comes into view, `data-entering` for the entrance's
 *   span, the measurement that keeps each notch gap whole device pixels, and every part's drawing at
 *   the share the loop shows. A new reading sweeps on from wherever the dial shows, keeping its
 *   momentum mid-sweep, a new sweep keeps the share the dial shows, and reduced motion draws the
 *   reading at rest at once.
 * - Parts and their `data-slot`: `root` (`gauge-chart`), `track`, `fill`, `glow`, `ruler`, `needle`,
 *   `sector`, `progressRing`, `dots`, `zone`, `center`, `centerValue`, `centerLabel`, `empty`,
 *   `headline` and `takeaway`, and `GaugeChartSkeleton`, with React Fuse's markup, `data-slot`s and
 *   `chart.css`.
 * - Server render: the view draws every part at the reading's rest on the nominal dial, so the first
 *   paint matches React Fuse's server HTML, and the mount hydrates it without replacing a node.
 * - Names: the meter carries `label` or `labelledBy` while it shows, with the value's spoken text in
 *   the locale; with no reading the figure carries it. The drawing is hidden from readers, and
 *   nothing in the chart takes focus.
 *
 * **Decided differences from React Fuse**
 *
 * - The track never grows in: the kit gives a mount no way to tell hydration from a fresh mount, so
 *   the figure never takes `data-grow`, and every gauge keeps the tracks its first paint showed, as
 *   React Fuse's server-rendered gauge does.
 * - `intro` is a prop, where React Fuse reads `data-intro` off the figure.
 * - `center` takes its content after its element, `takeaway` takes its sentence as `text`, and
 *   `empty` takes its body as `content`, where React Fuse takes children. `empty` returns `null`
 *   while the gauge has a reading.
 * - Each closed part takes its layer's element in `element`, such as `h.svg.class("…")`, where React
 *   Fuse takes `className` and `style`.
 * - A thrown `ChartCompositionError`, such as `invalid-gauge-domain`, fails the gauge's core, which
 *   Effect UI logs, and the gauge shows the fallback its caller gives, where React Fuse's reaches the
 *   nearest error boundary.
 *
 * @module
 */
import type * as Html from "effect/ui/html/Html";
import { Meter as KitMeter } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import type { ChartGaugeRole } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import {
  formatUnitless,
  formatValue,
  formatValueRun,
} from "@elmeragroup/fuse-core/components/chart/format/value-format";
import type { ValueFormat } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import {
  GAUGE_INSIDE_LABEL,
  GAUGE_NEEDLE,
  GAUGE_RING,
  GAUGE_SOLID,
  GAUGE_ZONE_CORNER,
  needleTurn,
  notchPath,
  notchTurn,
  sectorWedge,
} from "@elmeragroup/fuse-core/components/chart/gauge-marks";
import {
  GAUGE_CLOSED,
  gaugeGeometry,
  gaugeReading,
  REEL_DELAY,
} from "@elmeragroup/fuse-core/components/chart/gauge-model";
import type { GaugeGeometry, GaugeReading } from "@elmeragroup/fuse-core/components/chart/gauge-model";
import { arcPath } from "@elmeragroup/fuse-core/components/chart/layout/arc-path";
import {
  bandPath,
  dotRings,
  GAUGE_RADII,
  GAUGE_SWEEP,
  gaugeAngle,
  gaugeShare,
  insideRulerLabelFit,
  insideRulerReadings,
  NOMINAL_PIXELS,
  notchLayout,
  rangeOffsets,
  reached,
  rulerLabelFit,
  rulerSpacing,
  rulerTicks,
} from "@elmeragroup/fuse-core/components/chart/layout/gauge";
import type { RulerTick } from "@elmeragroup/fuse-core/components/chart/layout/gauge";
import {
  boxPercent,
  parseSweep,
  polarPoint,
  sweepBox,
  viewBoxOf,
} from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { TRACK_GROW, TRACK_GROW_DURATION } from "@elmeragroup/fuse-core/components/chart/layout/polar-motion";
import { DIAL_MARKS, litMarks } from "@elmeragroup/fuse-core/components/chart/layout/rings";
import { pathNumber } from "@elmeragroup/fuse-core/components/chart/layout/rounding";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { Loader } from "../loader";
import { Skeleton } from "../skeleton";
import type { SvgBuilder } from "./bespoke-svg";
import type { ChartName } from "./chart-model";
import { emptyPart, headlinePart, takeawayPart } from "./chart-part-figure";
import { styleOf, withOwnStyle } from "./chart-style";
import { svg } from "./chart-svg";
import { valueRun } from "./chart-value-run";
import { GaugeCore } from "./gauge-chart-core";
import { DEFAULT_LOCALE, makeLocaleReader } from "./locale-reader";
import { attributed } from "./styled";
import type { TagBuilder, WrittenAttributes } from "./styled";

const LocaleReader = makeLocaleReader("GaugeChart");
const SkeletonLocaleReader = makeLocaleReader("GaugeChart.Skeleton");

/** Root's props, as React Fuse's `GaugeChart.Root` takes them. */
export type GaugeChartProps = {
  /**
   * The reading, in the domain's own unit, such as 3.9 kWh. A value past either end draws at that
   * end and sets `data-over-max` or `data-under-min` on the figure, while the center and the meter's
   * text keep the true number. A new reading sweeps on from wherever the dial shows, also mid-sweep,
   * and the center's digits roll to it. Under reduced motion and in print the dial draws at rest at
   * once. Null shows `empty`, and the dial is no meter until a reading arrives. A value that is not a
   * finite number throws `non-finite-value` in development and draws as null in production.
   */
  readonly value: number | null;
  /** The value at the sweep's start. Defaults to 0. */
  readonly min?: number | undefined;
  /**
   * The value at the sweep's end, above `min`. A `max` at or below `min`, or one that is not a finite
   * number, throws `invalid-gauge-domain`.
   */
  readonly max: number;
  /**
   * The value format, which the center, the meter's text and the ruler's labels read. A screen
   * reader reads the dial as a meter, with its name, its domain and the value in this format.
   */
  readonly valueFormat?: ValueFormat | undefined;
  /**
   * Degrees from 12 o'clock, clockwise, where the sweep starts. Defaults to −135. An angle that is
   * not a finite number, here or in `endAngle`, throws `invalid-sweep`.
   */
  readonly startAngle?: number | undefined;
  /**
   * Degrees from 12 o'clock, clockwise, where the sweep ends. Defaults to 135, a 270° sweep open at
   * the bottom. The chart keeps the aspect of the sweep's bounding box.
   */
  readonly endAngle?: number | undefined;
  /**
   * `"none"` turns off the entrance, in which the fill sweeps from the minimum to the reading the
   * first time the gauge comes into view.
   */
  readonly intro?: "none" | undefined;
  /** The locale. Defaults to the nearest `LocaleProvider`'s, else `en-US`. */
  readonly locale?: SupportedLocale | undefined;
};

/** The gauge's name: a label, a heading's id, or both. */
export type GaugeChartName = ChartName;

/** A dial layer's options: its `svg`. */
type LayerOptions<Msg, R> = {
  /** The layer, an `svg`. */
  readonly element?: SvgBuilder<Msg, R> | undefined;
};

/** A colored layer's options. */
type ColorOptions = {
  /** The color role. Defaults to `chart-1`. */
  readonly color?: ChartGaugeRole | undefined;
};

/** The Track's options. */
export type GaugeChartTrackOptions<Msg, R> = LayerOptions<Msg, R> & {
  /**
   * The track's look, which `fill` and `glow` follow. `notches` draws 40 notches over the sweep,
   * every notch and every gap alike, and the fill lights each notch it passes. `solid` draws one band
   * with rounded ends. Defaults to `notches`.
   */
  readonly variant?: "notches" | "solid" | undefined;
};

/** The Fill's and the Glow's options. */
export type GaugeChartFillOptions<Msg, R> = LayerOptions<Msg, R> & ColorOptions;

/** The Ruler's options. */
export type GaugeChartRulerOptions<Msg, R> = {
  /** The ruler's layer, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * Where the ruler sits. `inside` draws it inside the track, and `outside` at the rim, where the
   * dial makes room for it and its labels. An inside ruler hides labels that would overlap each other
   * or the center value, and keeps every tick. Defaults to `inside`.
   */
  readonly variant?: "inside" | "outside" | undefined;
  /**
   * The intervals between `min` and `max`, a whole number of 1 or more. Defaults to the domain's
   * round step for about five majors, each split by the step's leading digit, so 0 to 5 kWh takes 25,
   * a tick each 0.2 kWh.
   */
  readonly ticks?: number | undefined;
  /** How many intervals one major tick spans, a whole number of 1 or more. Set it with `ticks`. */
  readonly majorEvery?: number | undefined;
  /** The labels' number format, without its unit. Defaults to Root's `valueFormat`. */
  readonly format?: ValueFormat | undefined;
};

/** The Needle's options. */
export type GaugeChartNeedleOptions<Msg, R> = LayerOptions<Msg, R> & {
  /** The needle's shape, a `line` with round ends or a slim `triangle`. Defaults to `line`. */
  readonly variant?: "line" | "triangle" | undefined;
};

/** The Sector's options. */
export type GaugeChartSectorOptions<Msg, R> = ColorOptions & {
  /** The sector's layer, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * The wedge's look. `conic` brightens toward the reading's edge, `radial` brightens toward the rim,
   * and `flat` paints one tint. Defaults to `conic`.
   */
  readonly variant?: "conic" | "radial" | "flat" | undefined;
};

/**
 * The ProgressRing's options. Its color role draws the reading as a thin ring outside the track,
 * its remainder dimmed. With `startAngle: 0` and `endAngle: 360` the ring closes.
 */
export type GaugeChartProgressRingOptions<Msg, R> = LayerOptions<Msg, R> & ColorOptions;

/** The Dots' options. */
export type GaugeChartDotsOptions<Msg, R> = LayerOptions<Msg, R> &
  ColorOptions & {
    /** How many rings of dots, 1 to 6, the outermost just inside the track. Defaults to 4. */
    readonly rings?: number | undefined;
    /**
     * The rings' look. `even` draws every ring alike, and `fade` each ring fainter toward the center.
     * Defaults to `even`.
     */
    readonly variant?: "even" | "fade" | undefined;
  };

/** A Zone's options. */
export type GaugeChartZoneOptions<Msg, R> = LayerOptions<Msg, R> & {
  /**
   * Where the range starts, in the domain's unit. A Zone draws at the rim, and the track scales in
   * to make room for it.
   */
  readonly from: number;
  /** Where the range ends, in the domain's unit. */
  readonly to: number;
  /** The band's color role, such as `chart-sentiment-negative` for the step above a limit. */
  readonly color: ChartGaugeRole;
};

/** The CenterValue's options. */
export type GaugeChartCenterValueOptions<Msg, R> = {
  /** The value's element, a `span`. */
  readonly element?: TagBuilder<Msg, R, "span"> | undefined;
  /** The value format. Defaults to Root's `valueFormat`. */
  readonly format?: ValueFormat | undefined;
};

/** The Empty state's options. */
export type GaugeChartEmptyOptions<Msg, R, RC> = {
  /** The Empty state's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * What Fuse Empty holds, in place of the dictionary's "Ingen data for perioden" as an Empty
   * description.
   */
  readonly content?: View.Content<Msg, RC> | undefined;
};

/** The Headline's options. */
export type GaugeChartHeadlineOptions<Msg, R> = {
  /** The headline's element, a `div`. Give it an `id` to name the gauge through `labelledBy`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
};

/** The Takeaway's options. */
export type GaugeChartTakeawayOptions<Msg, R> = {
  /** The takeaway's element, a `p`. */
  readonly element?: TagBuilder<Msg, R, "p"> | undefined;
  /** The takeaway sentence. Interpolated strings and numbers pass, and elements fail the type. */
  readonly text: string | number | readonly (string | number)[];
};

/** What a gauge's `view` receives. */
export type GaugeChartParts<Msg> = {
  /**
   * The figure: the frame with the cell, which holds the meter, then `body`, the gauge's parts. The
   * figure's own `onMount` keeps working, as the gauge's mount sits on the cell.
   */
  readonly root: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    element: TagBuilder<Msg, R, "figure">,
    ...body: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "figure">;
  /**
   * The unfilled sweep, in the muted role: 40 notches, every notch and every gap alike, each gap a
   * whole number of device pixels, or with `variant: "solid"` one band with rounded ends. It sits
   * inside a `progressRing`, a `zone` band and an outside `ruler`, which the dial makes room for at
   * the rim. A gauge may leave it out and draw the reading with a `sector`, a `progressRing` or
   * `dots`. Put it in Root's body, as every part, so `fill` and `glow` follow its variant.
   */
  readonly track: <R = never>(options?: GaugeChartTrackOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * The reading on the track: the notches it passes, lit, at least one for any value above `min`, or
   * the band up to it. It sweeps in from `min` on first view, lighting each notch as it passes, and
   * sweeps on from where it shows to each new value.
   */
  readonly fill: <R = never>(options?: GaugeChartFillOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * A glow behind the fill: the lit notches or the band, cast in their own paint at half alpha and
   * blurred. It moves with the fill in every frame.
   */
  readonly glow: <R = never>(options?: GaugeChartFillOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * A tick each interval from `min` to `max`, a longer one and a label at each major, and each tick
   * and label the fill has passed in the foreground role, the rest muted. Labels print the number
   * alone in the locale, since the center names the unit. `inside` hangs the ticks in from inside the
   * track; `outside` stands them at the rim, outside a `zone` band, with the labels past them.
   */
  readonly ruler: <R = never>(options?: GaugeChartRulerOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /**
   * The needle, in the foreground role. It floats from inside the track toward the center, clear of
   * the center's text, and turns with the fill in every frame. A reading past either end rests on
   * that end. It hides while the gauge has no reading.
   */
  readonly needle: <R = never>(options?: GaugeChartNeedleOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /** A wedge from `min` to the reading, filling the dial inside the track. */
  readonly sector: <R = never>(options?: GaugeChartSectorOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /** The reading as a thin ring outside the track, its remainder dimmed. */
  readonly progressRing: <R = never>(options?: GaugeChartProgressRingOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /** Rings of dots inside the track, each lit once the reading reaches it. */
  readonly dots: <R = never>(options?: GaugeChartDotsOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * A band at the rim over a range of the domain, clamped to it, such as the step above a limit. A
   * range wholly outside the domain draws no band.
   */
  readonly zone: <R = never>(options: GaugeChartZoneOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * The text in the dial's middle, hidden from readers, who read the same value from the meter. Its
   * content sits in a box inside the needle's reach, kept to the sweep's box. Its text never shrinks
   * below 12 px: when the lines overflow the box it drops every line but the value, and then the
   * value.
   */
  readonly center: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    element: TagBuilder<Msg, R, "div">,
    ...content: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "div">;
  /**
   * The reading in Root's value format, its true number even past either end of the dial, its unit
   * small beside the number. Its digits count up with the entrance's sweep and roll to each new
   * value. It prints nothing while the gauge has no reading.
   */
  readonly centerValue: <R = never>(
    options?: GaugeChartCenterValueOptions<Msg, R>
  ) => TagBuilder<Msg, R, "span">;
  /**
   * The consumer's `h.span`, drawn as a text line in the center, such as what the reading measures.
   * It is left out of a center narrower than 4rem, and when the lines overflow the center.
   */
  readonly centerLabel: <R = never>(element: TagBuilder<Msg, R, "span">) => TagBuilder<Msg, R, "span">;
  /**
   * Fuse Empty, shown while the value is null. While the gauge has a reading it draws nothing.
   */
  readonly empty: <R = never, RC = never>(
    options?: GaugeChartEmptyOptions<Msg, R, RC>
  ) => TagBuilder<Msg, R | RC, "div"> | null;
  /**
   * The key figure above the gauge. Add its children with `.children`. The headline's own text takes
   * the theme's heading 2 role, and every child after the first takes the small muted paragraph role.
   */
  readonly headline: <R = never>(options?: GaugeChartHeadlineOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /** The takeaway in words. Fuse never writes one. It takes the theme's default paragraph role. */
  readonly takeaway: <R = never>(options: GaugeChartTakeawayOptions<Msg, R>) => TagBuilder<Msg, R, "p">;
  /** The reading, or null while the gauge has none. */
  readonly value: number | null;
};

/** A gauge's options. */
export type GaugeChartOptions<Msg, RV> = GaugeChartName & {
  /** The gauge's key, unique among the gauges in the same view. One in a view needs none. */
  readonly key?: string | undefined;
  readonly props: GaugeChartProps;
  readonly view: (gauge: GaugeChartParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  /**
   * Shown in place of the gauge while it fails, until its `key` changes, such as for a
   * `ChartCompositionError` its props throw. Without it, the failed gauge is blank.
   */
  readonly fallback?: (() => View.Content<NoInfer<Msg>, never>) | undefined;
};

/** The paint a colored layer takes. */
const paintOf = (color: ChartGaugeRole) => `--_paint:var(--${color})`;

/** The attributes every dial layer writes. */
const layerAttrs = (geometry: GaugeGeometry): WrittenAttributes => ({
  "data-polar-layer": "",
  "aria-hidden": "true",
  focusable: "false",
  viewBox: viewBoxOf(geometry.box),
});

/** One render's view of the reading the parts draw at rest. */
type Rest = {
  readonly geometry: GaugeGeometry;
  readonly reading: GaugeReading;
  /** The reading's offset at rest, in degrees from the sweep's start. */
  readonly offset: number;
  readonly format: ValueFormat;
  readonly locale: SupportedLocale;
};

/**
 * A dial layer: the notches and the solid band, which the stylesheet shows one of by the Track's
 * variant, drawn on the nominal dial at the reading's rest. The mount lays them out for the
 * measured dial and paints them at the share the loop shows.
 */
const dialLayer = <Msg, R>(
  element: SvgBuilder<Msg, R>,
  rest: Rest,
  slot: "gauge-chart-track" | "gauge-chart-fill" | "gauge-chart-glow",
  reach: "track" | "reading"
) => {
  const { sweep } = rest.geometry;
  const layout = notchLayout(sweep, DIAL_MARKS, NOMINAL_PIXELS);
  const path = notchPath(layout);
  const lit = reach === "track" ? 0 : litMarks(rest.offset, sweep.width, DIAL_MARKS);
  const band = bandPath(reach === "track" ? sweep.width : rest.offset, GAUGE_SOLID, sweep, null);
  return attributed(element, {
    "data-slot": slot,
    ...layerAttrs(rest.geometry),
    "data-polar-mark": reach === "reading" ? "" : undefined,
  }).children(
    svg("g")
      .attr("data-part", "gauge-dial")
      .children(
        svg("g")
          .attr("data-part", "notches")
          .children(
            ...Array.from({ length: DIAL_MARKS }, (_, index) =>
              // The notches never reorder, so the position is their identity.
              svg("path")
                .key(String(index))
                .attrs({
                  "data-slot": "gauge-chart-notch",
                  "data-lit": index < lit ? "" : undefined,
                  d: path,
                  transform: notchTurn(sweep, layout, index),
                })
            )
          ),
        svg("path").attrs({ "data-part": "solid", d: band })
      )
  );
};

/** The ruler's ticks and labels at rest. */
const rulerLayer = <Msg, R>(
  h: Html.H<Msg>,
  element: TagBuilder<Msg, R, "div">,
  rest: Rest,
  options: GaugeChartRulerOptions<Msg, R>
) => {
  const { variant = "inside", format } = options;
  const { domain, sweep, box } = rest.geometry;
  const fallback = rulerSpacing(domain);
  const marks = rulerTicks(domain, sweep, {
    ticks: options.ticks ?? fallback.ticks,
    majorEvery: options.majorEvery ?? fallback.majorEvery,
  });
  const outside = variant === "outside";
  // The outside ticks start at the rim and the inside ticks start inside the track, and both run inward.
  const top = outside ? 1 : GAUGE_RADII.rulerInside;
  const labelFormat = format ?? rest.format;
  const text = (mark: RulerTick): string => formatUnitless(rest.locale, mark.value, labelFormat).text;
  // An outside ruler's labels ask the frame for the gutter their numbers need. The frame keeps it
  // down to the narrowest figure that shows a number asking for it. Each label hides in a figure
  // too narrow to hold it. An inside ruler's labels thin where they would overlap each other or the
  // center, and a label that no figure shows draws none.
  const fit = outside ? rulerLabelFit(sweep, marks, text) : undefined;
  const shownFrom =
    fit?.shownFrom ??
    insideRulerLabelFit(
      sweep,
      marks,
      text,
      GAUGE_INSIDE_LABEL,
      insideRulerReadings(rest.locale, domain, rest.format)
    );
  const room = fit?.room;
  const roomFrom = fit?.roomFrom;
  return withOwnStyle(
    element.attrs({
      "data-slot": "gauge-chart-ruler",
      "data-variant": variant,
      "data-room": room === undefined ? undefined : String(room),
      "data-room-from": roomFrom === undefined ? undefined : String(roomFrom),
      "data-polar-layer": "",
      "aria-hidden": "true",
    }),
    styleOf([
      ["--_box-l", box.left],
      ["--_box-t", box.top],
      ["--_box-w", box.right - box.left],
      ["--_box-h", box.bottom - box.top],
    ])
  ).children(
    svg("svg")
      .attrs({ viewBox: viewBoxOf(box), focusable: "false" })
      .children(
        svg("g")
          .attr("data-part", "gauge-dial")
          .children(
            ...marks.map((mark, index) => {
              const angle = gaugeAngle(sweep, mark.offset);
              const length = mark.major ? GAUGE_RADII.majorTick : GAUGE_RADII.minorTick;
              const from = polarPoint(angle, top);
              const to = polarPoint(angle, top - length);
              return svg("line")
                .key(String(index))
                .attrs({
                  "data-slot": "gauge-chart-tick",
                  "data-tick": String(index),
                  "data-major": mark.major ? "" : undefined,
                  "data-passed": reached(mark.offset, rest.offset) ? "" : undefined,
                  x1: pathNumber(from.x),
                  y1: pathNumber(from.y),
                  x2: pathNumber(to.x),
                  y2: pathNumber(to.y),
                });
            })
          )
      ),
    ...marks.flatMap((mark, index) => {
      // A minor tick has no label, and neither has a label that no figure shows.
      const min = shownFrom[index];
      if (min === undefined) return [];
      const angle = gaugeAngle(sweep, mark.offset);
      const at = polarPoint(angle, outside ? 1 : GAUGE_INSIDE_LABEL);
      // The label extends from its anchor outward past the rim, or inward inside the track.
      const away = polarPoint(angle, outside ? 1 : -1);
      return [
        h.span
          .key(`label-${String(index)}`)
          .attrs({
            "data-slot": "gauge-chart-ruler-label",
            "data-tick": String(index),
            "data-min": String(min),
            "data-passed": reached(mark.offset, rest.offset) ? "" : undefined,
            style: styleOf([
              ["--_x", pathNumber(at.x)],
              ["--_y", pathNumber(at.y)],
              ["--_dx", pathNumber(away.x)],
              ["--_dy", pathNumber(away.y)],
            ]),
          })
          .children(text(mark)),
      ];
    })
  );
};

/** The gauge's parts for one render. */
const gaugeParts = <Msg>(
  h: Html.H<Msg>,
  rest: Rest,
  root: GaugeChartParts<Msg>["root"],
  hole: <R>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">
): GaugeChartParts<Msg> => {
  const { geometry, reading } = rest;
  const { sweep, box, domain } = geometry;
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  return {
    root,
    track: (options = {}) => {
      const { variant = "notches" } = options;
      return dialLayer(options.element ?? h.svg, rest, "gauge-chart-track", "track").attr(
        "data-variant",
        variant
      );
    },
    fill: (options = {}) =>
      withOwnStyle(
        dialLayer(options.element ?? h.svg, rest, "gauge-chart-fill", "reading"),
        paintOf(options.color ?? "chart-1")
      ),
    glow: (options = {}) =>
      withOwnStyle(
        dialLayer(options.element ?? h.svg, rest, "gauge-chart-glow", "reading"),
        paintOf(options.color ?? "chart-1")
      ),
    ruler: (options = {}) => rulerLayer(h, options.element ?? h.div, rest, options),
    needle: (options = {}) => {
      const { variant = "line" } = options;
      return attributed(options.element ?? h.svg, {
        "data-slot": "gauge-chart-needle",
        "data-variant": variant,
        ...layerAttrs(geometry),
        "data-polar-mark": "",
      }).children(
        svg("g")
          .attr("data-part", "gauge-dial")
          .children(
            svg("g")
              .attrs({ "data-part": "hand", transform: needleTurn(sweep, rest.offset) })
              .children(
                variant === "line"
                  ? svg("line").attrs({
                      x1: "0",
                      y1: String(GAUGE_NEEDLE.base),
                      x2: "0",
                      y2: String(GAUGE_NEEDLE.tip),
                    })
                  : svg("polygon").attr("points", GAUGE_NEEDLE.points)
              )
          )
      );
    },
    sector: (options = {}) => {
      const { color = "chart-1", variant = "conic" } = options;
      const wedge = sectorWedge(sweep, rest.offset);
      const [cx, cy] = boxPercent(box, 0, 0);
      return withOwnStyle(
        (options.element ?? h.div).attrs({
          "data-slot": "gauge-chart-sector",
          "data-variant": variant,
          "data-direction": sweep.direction === 1 ? "clockwise" : "counter-clockwise",
          "data-polar-layer": "",
          "data-polar-mark": "",
          "aria-hidden": "true",
        }),
        styleOf([
          ["--_paint", `var(--${color})`],
          // The dial's center and the sector's radius, as shares of the box.
          ["--_cx", cx],
          ["--_cy", cy],
          ["--_rx", GAUGE_RADII.sector / width],
          ["--_ry", GAUGE_RADII.sector / height],
          // The hole the wedge leaves round the center, as a share of its reach.
          ["--_hole", GAUGE_RADII.sectorInner / GAUGE_RADII.sector],
          ["--_sector-from", wedge.from],
          ["--_sector-span", wedge.span],
        ])
      );
    },
    progressRing: (options = {}) =>
      withOwnStyle(
        attributed(options.element ?? h.svg, {
          "data-slot": "gauge-chart-progress-ring",
          ...layerAttrs(geometry),
        }).children(
          svg("g")
            .attr("data-part", "gauge-dial")
            .children(
              svg("path").attrs({ "data-part": "rest", d: bandPath(sweep.width, GAUGE_RING, sweep, null) }),
              svg("path").attrs({
                "data-part": "value",
                "data-polar-mark": "",
                d: bandPath(rest.offset, GAUGE_RING, sweep, null),
              })
            )
        ),
        paintOf(options.color ?? "chart-1")
      ),
    dots: (options = {}) => {
      const { color = "chart-1", variant = "even" } = options;
      const rings = dotRings(sweep, options.rings ?? 4);
      return withOwnStyle(
        attributed(options.element ?? h.svg, {
          "data-slot": "gauge-chart-dots",
          "data-variant": variant,
          ...layerAttrs(geometry),
        }),
        styleOf([
          ["--_paint", `var(--${color})`],
          ["--_rings", rings.length],
        ])
      ).children(
        svg("g")
          .attr("data-part", "gauge-dial")
          .children(
            ...rings.flatMap((ring, index) =>
              ring.offsets.map((offset, dot) => {
                const at = polarPoint(gaugeAngle(sweep, offset), ring.radius);
                return svg("circle")
                  .key(`${String(index)}-${String(dot)}`)
                  .attrs({
                    "data-slot": "gauge-chart-dot",
                    "data-lit": reached(offset, rest.offset) ? "" : undefined,
                    cx: pathNumber(at.x),
                    cy: pathNumber(at.y),
                    r: String(GAUGE_RADII.dotRadius),
                    style: `--_ring:${String(index)}`,
                  });
              })
            )
          )
      );
    },
    zone: (options) => {
      const range = rangeOffsets(domain, sweep, options.from, options.to);
      const band =
        range === null
          ? null
          : (() => {
              const start = gaugeAngle(sweep, range.start);
              const end = gaugeAngle(sweep, range.end);
              return svg("path").attrs({
                "data-slot": "gauge-chart-zone-band",
                d: arcPath({
                  innerRadius: GAUGE_RADII.zoneInner,
                  outerRadius: 1,
                  startAngle: Math.min(start, end),
                  endAngle: Math.max(start, end),
                  cornerRadius: GAUGE_ZONE_CORNER,
                }),
              });
            })();
      return withOwnStyle(
        attributed(options.element ?? h.svg, {
          "data-slot": "gauge-chart-zone",
          ...layerAttrs(geometry),
        }).children(svg("g").attr("data-part", "gauge-dial").children(band)),
        paintOf(options.color)
      );
    },
    center: (element, ...content) =>
      withOwnStyle(
        element.attrs({ "data-slot": "gauge-chart-center", "data-polar-layer": "", "aria-hidden": "true" }),
        styleOf([
          ["--_box-l", box.left],
          ["--_box-t", box.top],
          ["--_box-r", box.right],
          ["--_box-b", box.bottom],
        ])
      ).children(hole(h.div).children(...content)),
    centerValue: (options = {}) => {
      const run =
        reading.kind === "value"
          ? formatValueRun(rest.locale, reading.value, options.format ?? rest.format, "full")
          : null;
      return (options.element ?? h.span)
        .attr("data-slot", "gauge-chart-center-value")
        .children(...(run === null ? [] : valueRun(h, run)));
    },
    centerLabel: (element) => element.attr("data-slot", "gauge-chart-center-label"),
    empty: emptyPart(h, reading.kind === "empty", CHART_STRINGS[rest.locale].noData),
    headline: headlinePart(h),
    takeaway: takeawayPart(h),
    value: reading.kind === "value" ? reading.value : null,
  };
};

/**
 * A gauge: one reading on a dial from `min` to `max`, named as a meter, with a notched or solid
 * track, its fill, zones at the rim, a ruler, a needle and the reading in the middle. Every part draws
 * from one share of the domain the gauge's loop moves: on first view the fill sweeps in from `min`
 * over `--chart-intro`, and a new value sweeps on from wherever the dial shows over
 * `--chart-update`. Reduced motion and print draw the reading at rest at once.
 *
 * @param h - The view helper.
 * @param options - The props, the name and the view that draws the parts.
 * @returns The gauge's locale reader around its core.
 */
export const GaugeChart = <Msg, RV = never>(h: Html.H<Msg>, options: GaugeChartOptions<Msg, RV>) => {
  const { key, props, view, label, labelledBy, fallback } = options;
  const {
    value,
    min = 0,
    max,
    valueFormat = {},
    startAngle = GAUGE_SWEEP.startAngle,
    endAngle = GAUGE_SWEEP.endAngle,
  } = props;
  return LocaleReader<Msg, RV, never>(h, {
    key,
    fallback,
    view: (reader) => {
      const locale = props.locale ?? reader.locale ?? DEFAULT_LOCALE;
      const geometry = gaugeGeometry("GaugeChart.Root", min, max, startAngle, endAngle);
      const { reading, nonFinite } = gaugeReading("GaugeChart.Root", geometry, value);
      const share = reading.kind === "value" ? gaugeShare(geometry.domain, reading.value) : 0;
      const rest: Rest = {
        geometry,
        reading,
        offset: share * geometry.sweep.width,
        format: valueFormat,
        locale,
      };
      const { box, domain } = geometry;
      return GaugeCore<Msg, RV, never>(h, {
        props: { rest: share, min, max, startAngle, endAngle, intro: props.intro !== "none", nonFinite },
        fallback,
        view: (core) => {
          // While a reading shows, the meter carries the name, so a reader hears it once with the
          // value. With none, the figure carries it, so an empty gauge among others still says which.
          const meter =
            reading.kind === "value"
              ? KitMeter<Msg, never, never>(h, {
                  props: {
                    value: reading.value,
                    min: domain.min,
                    max: domain.max,
                    valueText: formatValue(locale, reading.value, valueFormat, "full").spoken,
                  },
                  view: (kit) =>
                    kit.root(
                      h.div.attrs({
                        "data-slot": "gauge-chart-meter",
                        "aria-label": label,
                        "aria-labelledby": labelledBy,
                      })
                    ),
                })
              : null;
          const empty = reading.kind === "empty";
          const frame = h.div
            .attrs({
              "data-slot": "chart-polar-frame",
              style: styleOf([
                ["--chart-polar-aspect", `${String(box.right - box.left)} / ${String(box.bottom - box.top)}`],
                ["--_grow-duration", TRACK_GROW_DURATION],
                ["--_grow-easing", TRACK_GROW.easing],
                ["--_gauge-closed", GAUGE_CLOSED],
                ["--_reel-delay", REEL_DELAY],
              ]),
            })
            .children(core.cell(h.div).children(meter));
          const root: GaugeChartParts<Msg>["root"] = (element, ...body) =>
            element
              .attrs({
                "data-slot": "gauge-chart",
                "data-polar": "",
                "data-drawn": core.drawn ? "" : undefined,
                "data-empty": empty ? "" : undefined,
                "data-over-max": reading.kind === "value" && reading.place === "over" ? "" : undefined,
                "data-under-min": reading.kind === "value" && reading.place === "under" ? "" : undefined,
                "aria-label": empty ? label : undefined,
                "aria-labelledby": empty ? labelledBy : undefined,
              })
              .children(frame.children(...body));
          return view(gaugeParts(h, rest, root, core.hole));
        },
      });
    },
  });
};

/** A gauge Skeleton's options. */
export type GaugeChartSkeletonOptions<Msg, R> = {
  /** The placeholder's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** The sweep's start, as on the gauge. Defaults to −135. A non-finite angle throws `invalid-sweep`. */
  readonly startAngle?: number | undefined;
  /** The sweep's end, as on the gauge. Defaults to 135. */
  readonly endAngle?: number | undefined;
  /** The loader's name. Defaults to the dictionary's "Laster diagram". */
  readonly label?: string | undefined;
  /** The language of the default name, which wins over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
  /**
   * The key of the `LocaleReader` that draws the default name, unique among the gauge Skeletons in
   * the same view. One in a view needs none.
   */
  readonly key?: string | undefined;
};

/** A share as a percentage, to 3 decimals. */
const percent = (value: number) => `${(value * 100).toFixed(3)}%`;

/**
 * A loading placeholder that renders in place of a gauge, such as while its reading loads. One Fuse
 * Skeleton band sketches the track over the gauge's sweep, in the box the gauge keeps, and one Fuse
 * Loader names the wait.
 *
 * @param h - The consumer's view helper.
 * @param options - The sweep, the name and its language, and the element.
 * @returns The placeholder, or the reader that draws it in the nearest provider's language.
 */
export const GaugeChartSkeleton = <Msg, R = never>(
  h: Html.H<Msg>,
  options: GaugeChartSkeletonOptions<Msg, R> = {}
) => {
  const { label, locale, key } = options;
  const sweep = parseSweep(
    "GaugeChart.Skeleton",
    options.startAngle ?? GAUGE_SWEEP.startAngle,
    options.endAngle ?? GAUGE_SWEEP.endAngle
  );
  const box = sweepBox(sweep);
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  const [left, top] = boxPercent(box, -1, -1);
  const draw = (name: string) =>
    withOwnStyle(
      (options.element ?? h.div).attrs({ "data-slot": "chart-skeleton", "data-variant": "gauge" }),
      styleOf([
        ["--chart-skeleton-hole", GAUGE_RADII.notchInner],
        ["--_aspect", `${String(width)} / ${String(height)}`],
        ["--_left", left],
        ["--_top", top],
        ["--_width", percent(2 / width)],
        ["--_height", percent(2 / height)],
        ["--_from", `${String(sweep.direction === 1 ? sweep.start : sweep.end)}deg`],
        ["--_sweep", `${String(sweep.width)}deg`],
      ])
    ).children(
      Skeleton(h).attr("data-slot", "chart-skeleton-mark"),
      Loader(h, { element: h.div.attr("aria-label", name) })
    );
  const known = label ?? (locale === undefined ? undefined : CHART_STRINGS[locale].loading);
  return known === undefined
    ? SkeletonLocaleReader(h, {
        key: key === undefined ? "gauge-chart-skeleton" : `gauge-chart-skeleton:${key}`,
        view: (reader) => draw(CHART_STRINGS[reader.locale ?? DEFAULT_LOCALE].loading),
      })
    : draw(known);
};
