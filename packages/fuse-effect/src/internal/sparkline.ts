/**
 * Fuse's Sparkline for Effect UI: a small chart drawn in one view, with `role="img"` and a name
 * that ends in a generated range sentence.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, and stateless markup, so `Sparkline(h, options)` returns the
 *   consumer's `h.svg` with the drawing as its children. It reads no locale provider, runs no mount
 *   and takes no tab stop, so the server draws it whole and the browser needs no script for it,
 *   as React Fuse's server component does.
 * - Parts and their `data-slot`: `sparkline` on the svg, and `sparkline-path`, `sparkline-bar`,
 *   `sparkline-dot`, `sparkline-reference`, `sparkline-value` and `sparkline-crosshair`, with
 *   React Fuse's markup, its `data-part`s and `chart.css`, from core's layout.
 * - Name: the svg's `aria-label` is `label` and the range sentence, which names the lowest and
 *   highest values in `locale`, and their slots when `start`, `interval` and `timeZone` are given.
 *   `description` replaces the sentence verbatim.
 * - Hover: CSS shows a dashed crosshair, a dot and the hovered value's segment or bar on a device
 *   that hovers, from one region per value, as React Fuse's does. A `SparklineHover` around it
 *   glides one set of marks instead, once it mounts.
 * - Entrance: a line wipes in from the left, an area fills behind it and bars grow from the
 *   baseline whenever the svg enters the document, unless `intro` is `"none"`. Reduced motion draws
 *   the marks at rest.
 *
 * **Decided differences from React Fuse**
 *
 * - The name's label is the `label` option, where React Fuse takes `aria-label`. `hover` and
 *   `intro` are options that write `data-hover` and `data-intro`, where React Fuse takes those
 *   attributes as props. Write `id`, a class or a style on the `element` builder.
 *
 * @module
 */
import * as Html from "effect/ui/html/Html";

import type {
  ChartCurve,
  ChartFallback,
  ChartInstant,
  ChartRole,
} from "@elmeragroup/fuse-core/components/chart/chart-types";
import type { Interval } from "@elmeragroup/fuse-core/components/chart/format/time-format";
import type { ValueFormat } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import {
  sparklineLayout,
  sparklineSentence,
} from "@elmeragroup/fuse-core/components/chart/layout/sparkline-layout";
import type {
  SparklineBarReading,
  SparklinePoint,
  SparklineReading,
} from "@elmeragroup/fuse-core/components/chart/layout/sparkline-layout";
import {
  SPARKLINE_PART,
  SPARKLINE_SLOT,
  sparklineName,
} from "@elmeragroup/fuse-core/components/chart/sparkline-marks";
import type { SparklineMarkPlace } from "@elmeragroup/fuse-core/components/chart/sparkline-marks";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import type { SvgBuilder } from "./bespoke-svg";

/** What every Sparkline takes. */
type SparklineBase<Msg, R> = {
  /** The svg, `h.svg` when left out. Its `id`, class and style stay. */
  readonly element?: SvgBuilder<Msg, R> | undefined;
  /**
   * The Sparkline's name. A Sparkline is an image with no keyboard stop, and its accessible name is
   * this text followed by the generated range sentence, which names the lowest and highest values.
   */
  readonly label: string;
  /**
   * Evenly spaced values. Null leaves a gap. No values, or only nulls, draw nothing and read the
   * dictionary's `noData`.
   */
  readonly data: readonly (number | null)[];
  /** The locale of the range sentence. */
  readonly locale: SupportedLocale;
  /** How the range sentence prints values. */
  readonly format?: ValueFormat | undefined;
  /**
   * The mark. An area fades from its values toward 0, above and below the zero line, and an engine
   * that masks no SVG element, such as WebKit, keeps a flat 0.3 fill. A bar rounds the corners of
   * its far end by `--chart-bar-radius`.
   */
  readonly variant?: "line" | "area" | "bar" | undefined;
  /** The curve through the values. */
  readonly curve?: ChartCurve | undefined;
  /** The paint. */
  readonly color?: ChartRole | undefined;
  /** A dot on one value, by keyword or by index. */
  readonly emphasis?: Exclude<ChartFallback, "now"> | number | undefined;
  /** A flat dashed line, such as Norgespris against spot. */
  readonly reference?: number | undefined;
  /** The text that replaces the generated range sentence verbatim. */
  readonly description?: string | undefined;
  /**
   * The hover mode. `"none"` leaves hover out. With hover, a pointer over a value shows a dashed
   * crosshair and a dot there, fades the rest of the series and draws the line around the value, or
   * the value's bar, at full strength, all in CSS. It writes a region of five elements per value,
   * about 660 bytes per value on a line and 450 on bars, so pass `"none"` where many Sparklines
   * render at once, such as one per row of a long table.
   */
  readonly hover?: "none" | undefined;
  /**
   * The entrance mode. `"none"` turns the entrance off. The entrance plays whenever the svg enters
   * the document, so it replays when the element is inserted again, as a keyed row that a sort
   * moves is. Pass `"none"` where that happens, such as a Sparkline in a sortable table.
   */
  readonly intro?: "none" | undefined;
};

/** The slots the range sentence names: all three, or none. */
type SparklineSlotOptions =
  | {
      /**
       * The first value's slot start. Pass `start`, `interval` and `timeZone` together, and the
       * range sentence names the slots of the lowest and highest values.
       */
      readonly start?: never;
      /** Each value's slot length. Pass it with `start` and `timeZone`. */
      readonly interval?: never;
      /** The IANA zone the slot labels read in. Pass it with `start` and `interval`. */
      readonly timeZone?: never;
    }
  | {
      /**
       * The first value's slot start. Pass `start`, `interval` and `timeZone` together, and the
       * range sentence names the slots of the lowest and highest values.
       */
      readonly start: ChartInstant;
      /** Each value's slot length. Pass it with `start` and `timeZone`. */
      readonly interval: Interval;
      /** The IANA zone the slot labels read in. Pass it with `start` and `interval`. */
      readonly timeZone: string;
    };

/** A Sparkline's options. `start`, `interval` and `timeZone` come together or not at all. */
export type SparklineOptions<Msg, R = never> = SparklineBase<Msg, R> & SparklineSlotOptions;

/** An svg child, which carries no message of its own. */
const svg = (tag: string) => new Html.Element<never, never, Html.SvgEvents, Element, string>(tag);

/** A percentage as an svg length attribute writes it. */
const pct = (value: number) => `${String(value)}%`;

/** A dot: the round cap of a stroke of no length, at its own place or at the one it inherits. */
const dot = (part: string | undefined, at?: SparklinePoint) =>
  svg("path").attrs({
    ...SPARKLINE_SLOT.dot,
    "data-part": part,
    d: "M0,0Z",
    style: at === undefined ? undefined : `--_value-x:${String(at.x)};--_value-y:${String(at.y)}`,
  });

/** A dashed crosshair down the box, which the inherited `--_value-x` places. */
const crosshair = (part?: string) =>
  svg("line").attrs({
    ...SPARKLINE_SLOT.crosshair,
    "data-part": part,
    x1: "0",
    x2: "0",
    y1: "0",
    y2: "100%",
  });

/** A flat line across the box at a height in percent: the zero line, or the dashed reference. */
const rule = (at: number, part?: string) =>
  svg("line").attrs({
    ...SPARKLINE_SLOT.reference,
    "data-part": part,
    x1: "0",
    x2: "100%",
    y1: pct(at),
    y2: pct(at),
  });

/** A bar, its far end rounded, below the baseline for a negative value. */
const bar = (reading: SparklineBarReading, part?: string) =>
  svg("rect").attrs({
    ...SPARKLINE_SLOT.bar,
    "data-part": part,
    "data-negative": reading.negative ? "" : undefined,
    x: pct(reading.bar.x),
    y: pct(reading.bar.y),
    width: pct(reading.bar.width),
    height: pct(reading.bar.height),
  });

/** The custom properties a value region writes from its reading's place. */
const placeStyle = (place: SparklineMarkPlace) =>
  place.band === undefined
    ? `--_value-x:${String(place.x)};--_value-y:${String(place.y)}`
    : `--_value-x:${String(place.x)};--_value-y:${String(place.y)};--_band-start:${String(place.band[0])};--_band-end:${String(place.band[1])}`;

/**
 * One reading's hover region: its cell, which takes the pointer, and the marks its hover shows, a
 * dashed crosshair, a dot and the reading's own segment of the line or its bar at full strength.
 * Hover has no script, so each region carries its own marks, which CSS shows while the region is
 * hovered, and the regions sit side by side, so the markup's depth stays the same at any length.
 */
const hoverRegion = (
  reading: SparklineReading & SparklineMarkPlace,
  highlight: Html.Element<never, never, Html.SvgEvents, Element, string>
) =>
  svg("g")
    .key(String(reading.index))
    .attrs({ ...SPARKLINE_SLOT.value, style: placeStyle(reading) })
    .children(
      svg("rect").attrs({
        "data-part": SPARKLINE_PART.hit,
        x: pct(reading.cell[0]),
        y: "0",
        width: pct(reading.cell[1] - reading.cell[0]),
        height: "100%",
      }),
      highlight,
      crosshair(),
      dot(SPARKLINE_PART.hover)
    );

/**
 * The one set of hover marks `SparklineHover` moves: a band that re-strokes the line, for a line or
 * an area, a crosshair and a dot, each in a group the glide translates. It stays hidden until a
 * `SparklineHover` around the Sparkline mounts, places it and marks it `data-glide`. The band's path
 * is the whole line. One group clips it at the band's start and the group inside clips it at the
 * band's end, so each edge glides on its own, and the path moves against both, so the line holds
 * still while the band slides along it.
 */
const glideMarks = (band: string | undefined) =>
  svg("g")
    .attrs(SPARKLINE_SLOT.glide)
    .children(
      band === undefined
        ? null
        : svg("g")
            .attr("data-part", SPARKLINE_PART.bandStart)
            .children(
              svg("g")
                .attr("data-part", SPARKLINE_PART.bandEnd)
                .children(
                  svg("path").attrs({ ...SPARKLINE_SLOT.path, "data-part": SPARKLINE_PART.glide, d: band })
                )
            ),
      svg("g").attr("data-part", SPARKLINE_PART.crosshair).children(crosshair(SPARKLINE_PART.glide)),
      svg("g").attr("data-part", SPARKLINE_PART.dot).children(dot(SPARKLINE_PART.glide))
    );

/**
 * A chart drawn in one view, with `role="img"` and a name that ends in a generated range sentence.
 * It takes no tab stop. Its box fills its container's width at `2rem` high, and its marks stretch to
 * the box while their strokes keep their width. A line spans the values' own range, and an area or
 * bars reach 0. A zero line draws only where the values cross 0.
 *
 * On a device that hovers, the pointer over a value shows a dashed crosshair and a dot there, fades
 * the rest of the series and re-strokes the line around the value, or lifts its bar, all in CSS.
 * Hover adds nothing to the accessible name and no tab stop. Inside a `SparklineHover`, once it
 * mounts, one crosshair, one dot and one band glide from value to value on a spring instead.
 *
 * @param h - The view helper.
 * @param options - The data, the name's label and locale, and the look.
 * @returns The consumer's svg with the drawing.
 */
export const Sparkline = <Msg, R = never>(
  h: Html.H<Msg>,
  options: SparklineOptions<Msg, R>
): SvgBuilder<Msg, R> => {
  const { data, locale, format, variant = "line", curve = "monotone", color = "chart-1" } = options;
  const layout = sparklineLayout({
    data,
    variant,
    curve,
    emphasis: options.emphasis,
    reference: options.reference,
  });
  const slots =
    options.start === undefined
      ? undefined
      : {
          start: options.start instanceof Date ? options.start.getTime() : options.start,
          interval: options.interval,
          timeZone: options.timeZone,
        };
  const sentence = options.description ?? sparklineSentence(locale, data, format, slots);
  const hover =
    options.hover === "none" || layout.readings.length === 0
      ? []
      : [
          ...layout.readings.map((reading) =>
            hoverRegion(
              reading,
              "bar" in reading
                ? bar(reading, SPARKLINE_PART.highlight)
                : svg("path").attrs({
                    ...SPARKLINE_SLOT.path,
                    "data-part": SPARKLINE_PART.highlight,
                    d: reading.segment,
                  })
            )
          ),
          glideMarks(layout.kind === "path" ? layout.stroke : undefined),
        ];
  const marks =
    layout.kind === "bars"
      ? layout.readings.map((reading) => bar(reading).key(String(reading.index)))
      : [
          layout.fill === ""
            ? null
            : svg("path").attrs({
                ...SPARKLINE_SLOT.path,
                "data-part": SPARKLINE_PART.fill,
                d: layout.fill,
                style: `--_fill-zero:${pct(layout.fillZero)}`,
              }),
          layout.stroke === "" ? null : svg("path").attrs({ ...SPARKLINE_SLOT.path, d: layout.stroke }),
        ];
  // The svg keeps the consumer's attributes that this drawing does not name, so only the ones it
  // has are written: an `undefined` would remove the consumer's.
  const written = Object.fromEntries(
    Object.entries({
      ...SPARKLINE_SLOT.root,
      "data-variant": variant,
      role: "img",
      "aria-label": sparklineName(options.label, sentence),
      viewBox: layout.kind === "path" ? layout.viewBox : undefined,
      preserveAspectRatio: layout.kind === "path" ? "none" : undefined,
      "data-intro": options.intro,
      "data-hover": options.hover,
    }).filter((entry): entry is [string, string] => entry[1] !== undefined)
  );
  return (options.element ?? h.svg).attrs(written).children(
    svg("g")
      .attr("style", `--chart-series-paint:var(--${color})`)
      .children(
        layout.zero === null ? null : rule(layout.zero, SPARKLINE_PART.zero),
        layout.reference === null ? null : rule(layout.reference),
        ...marks,
        ...hover,
        layout.dot === null ? null : dot(undefined, layout.dot)
      )
  );
};
