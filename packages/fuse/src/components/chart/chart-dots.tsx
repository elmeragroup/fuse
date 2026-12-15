"use client";

import { memo, use, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { pointAxes, pointCenter, restingPoint } from "@elmeragroup/fuse-core/components/chart/chart-attached";
import { datumSlots } from "@elmeragroup/fuse-core/components/chart/chart-datum";
import type { ValueAxis } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { readingPaint, seriesPaintOf } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import type { SeriesPaint } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { readingAt } from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import { introFor } from "@elmeragroup/fuse-core/components/chart/chart-store";
import { formatValue } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import type { SeriesModel } from "@elmeragroup/fuse-core/components/chart/layout/cartesian-model";
import { alongLength } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import type { Track } from "@elmeragroup/fuse-core/components/chart/layout/ride";
import { sameItems } from "@elmeragroup/fuse-core/components/chart/layout/same-items";
import { seriesOf } from "@elmeragroup/fuse-core/components/chart/layout/series-of";
import { seriesPathOf } from "@elmeragroup/fuse-core/components/chart/layout/series-path";
import {
  attachJoin,
  followedKind,
  keptBarTrack,
  noteShownText,
  rideOf,
  trackFor,
} from "@elmeragroup/fuse-core/dom/chart/chart-attach";
import type { KeptTrack } from "@elmeragroup/fuse-core/dom/chart/chart-attach";
import { writeAttribute, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import {
  ACTIVE_DOT_COPY,
  activeDots,
  DOT_RADIUS,
  DOTS_COPY,
  drawActiveDot,
  drawDots,
  drawMarker,
} from "@elmeragroup/fuse-core/dom/chart/chart-point-marks";
import type { PointLook } from "@elmeragroup/fuse-core/dom/chart/chart-point-marks";
import { rideFrom, snapGlide, stepSpring } from "@elmeragroup/fuse-core/dom/chart/chart-spring";

import { useActiveIndex } from "./chart-active-point";
import { useAttachedMark } from "./chart-attached";
import { useChartRoot, useSeriesPart } from "./chart-context";
import type { ChartRootContextValue } from "./chart-context";
import { useChartFollower } from "./chart-followers";
import { useChartFrame } from "./chart-plot";
import { ChartDatumContext } from "./chart-scope-contexts";
import { useSteady } from "./chart-steady";
import { useKeptIntro, usePhase } from "./chart-store";
import type { ChartDatum, ChartLayerProps, ValueFormat } from "./chart-types";

/**
 * Props for `Chart.Dots`, a closed part.
 *
 * @public
 */
export type ChartDotsProps = ChartLayerProps & {
  /** The series whose readings get a dot. */
  dataKey: string;
  /**
   * The dot's look. `default` is a filled dot inside a ring of `--surface`, the color the chart
   * rests on. `ring` is a hollow ring and `halo` a dot inside a faint halo of its color.
   */
  variant?: "default" | "ring" | "halo";
};

/**
 * Props for `Chart.ActiveDot`, a closed part.
 *
 * @public
 */
export type ChartActiveDotProps = ChartLayerProps & {
  /**
   * The series the dot follows. It glides with the crosshair along the series' Line, Area or Bar,
   * on a straight track through the bar tops. It moves at once on a key step, across a gap or a
   * missing reading, and under reduced motion.
   */
  dataKey: string;
  /** The dot's look. "ping" sends a ring out from the dot once a second. */
  variant?: "default" | "ring" | "halo" | "ping";
};

/**
 * Props for `Chart.Marker`, a closed part.
 *
 * @public
 */
export type ChartMarkerProps = ChartLayerProps & {
  /** The series the marker sits on. */
  dataKey: string;
  /** The slots to mark. An x string on a time axis throws `x-type-mismatch`. */
  at: ChartDatum;
  /** The dot's look. "ping" sends a ring out from the dot once a second. */
  variant?: "default" | "ring" | "halo" | "ping";
  /** A `ValueLabel` adds the value as a pill beside the dot. */
  children?: ReactNode;
};

/**
 * Props for `Chart.ValueLabel`, a closed part.
 *
 * @public
 */
export type ChartValueLabelProps = ChartLayerProps & {
  /** The value format. Defaults to the series' config `format`. */
  format?: ValueFormat;
};

/**
 * One dot, which keeps the `data-intro` value and the center its first render chose, so an added
 * dot fades in and React writes its center once. The loop draws the center after that, so the dot
 * renders again only for the props it reads after its first render.
 */
const Dot = memo(function Dot({
  intro,
  series,
  radius,
  paint,
  cx,
  cy,
}: {
  readonly intro: "fade" | "none" | undefined;
  readonly series: number;
  readonly radius: number;
  /** The reading's own paint, a scale step or a threshold side, or undefined for the layer's. */
  readonly paint: string | undefined;
  readonly cx: number;
  readonly cy: number;
}) {
  const [first] = useState({ intro, cx, cy });
  return (
    <circle
      {...chartPart("dot")}
      data-series={series}
      data-intro={first.intro}
      r={radius}
      cx={first.cx}
      cy={first.cy}
      style={paint === undefined ? undefined : { "--chart-series-paint": paint }}
    />
  );
}, sameDot);

/** What a dot renders from after its first render. */
type DotLook = {
  readonly series: number;
  readonly radius: number;
  readonly paint: string | undefined;
};

/** Whether a dot's later props change what it renders: its series, its radius and its paint. */
function sameDot(a: DotLook, b: DotLook): boolean {
  return a.series === b.series && a.radius === b.radius && a.paint === b.paint;
}

/**
 * What an attached part writes on `data-intro` for the dots that mount now, which draw as they
 * mount: nothing while Root's entrance waits, so they join it, and their update's intro after it
 * started.
 */
function useMountIntro(context: ChartRootContextValue): "fade" | "none" | undefined {
  return introFor(usePhase(context.store), context.update.kind, context.entrance);
}

/**
 * A dot on every reading of one series, on its Line's or Area's vertices. The dots move with the
 * series' path on a data update, and a dot that an update adds fades in.
 *
 * @public
 */
export function ChartDots({ dataKey, variant = "default", className, style }: ChartDotsProps): ReactElement {
  const { context, layout } = useSeriesPart("Chart.Dots", dataKey);
  const { model, update } = context;
  const { window } = model;
  const series = seriesOf(model, dataKey);
  const paint = pointPaint(context, dataKey, series);
  const drawn = useChartFrame("Chart.Dots", layout);
  const frame = drawn?.frame ?? null;
  // The dots sit on the vertices the series' path draws, the Line's own path, decimated alike.
  const dots = useMemo(() => {
    if (series === undefined || frame === null) return [];
    const path = seriesPathOf(model, series, update.keys, alongLength(frame));
    return path.vertices.flatMap((vertex, index) => {
      const point = vertex.state === "reading" ? restingPoint(window, frame, series, vertex.slot) : null;
      return point === null
        ? []
        : [
            {
              key: path.keys[index] ?? String(vertex.slot),
              slot: vertex.slot,
              point,
              paint: readingPaint(paint, series.readings[vertex.slot]),
            },
          ];
    });
  }, [model, update.keys, series, frame, window, paint]);
  const rest = useMemo(() => dots.flatMap(({ point }) => [...point]), [dots]);
  const slots = useMemo(() => dots.map(({ slot }) => slot), [dots]);
  const look = useMemo((): PointLook => ({ frame }), [frame]);
  const {
    ref: markRef,
    outgoingRef,
    attach,
  } = useAttachedMark<SVGGElement, PointLook, ValueAxis[], SVGGElement>(
    context,
    drawn,
    drawDots,
    look,
    pointAxes(context.orientation),
    { point: true, copy: DOTS_COPY }
  );
  useChartFollower("Chart.Dots", (_active, cause) => {
    // The dots rest on their readings, so a pointer or key step moves none of them.
    if (cause !== "commit" || series === undefined || frame === null) return;
    // The dots crossfade with their path: the old dots fade out where they were drawn.
    attach(cause, attachJoin(context, series, slots, rest, "line"), rest);
  });
  const intro = useMountIntro(context);
  // The layer renders on the server, before it draws, and Root's entrance wipe reads its intro.
  const layerIntro = useKeptIntro(intro, frame !== null);
  const radius = DOT_RADIUS[variant];
  return (
    <svg
      {...chartPart("dots")}
      data-variant={variant}
      data-series={series?.seriesIndex}
      data-intro={layerIntro}
      aria-hidden="true"
      className={className}
      style={{
        "--chart-series-paint": paint.base,
        "--chart-series": series?.seriesIndex,
        ...style,
      }}>
      {frame === null ? null : (
        <>
          <g ref={markRef}>
            {dots.map(({ key, point, paint: own }) => {
              const { cx, cy } = pointCenter(frame, point[0], point[1]);
              return (
                <Dot
                  key={key}
                  intro={intro}
                  series={series?.seriesIndex ?? 0}
                  radius={radius}
                  paint={own}
                  cx={cx}
                  cy={cy}
                />
              );
            })}
          </g>
          <g ref={outgoingRef} data-part="outgoing" />
        </>
      )}
    </svg>
  );
}

/**
 * The paint of a series' point marks. Its base paints the layer: a role, a role list's first role,
 * a scale's middle step or a threshold's lower side. A mark on a reading of a scale or a threshold
 * paints the step of its value over it.
 */
function pointPaint(
  context: ChartRootContextValue,
  dataKey: string,
  series: SeriesModel | undefined
): SeriesPaint {
  return seriesPaintOf(dataKey, context.config[dataKey]?.color ?? "chart-1", series);
}

/**
 * The dot on one series at the active slot. Write one per series that needs one. A pointer or touch
 * step glides it to the next reading along its series' drawn line, in step with the crosshair on a
 * spring that quickens with the pointer, unless the user prefers reduced motion. A key step moves it
 * at once. It rides its
 * Line's or Area's drawn line, or on a Bar series a straight track through the bars' far ends: a
 * bar's top, a stack segment's outer edge, a negative bar's low end. It moves at once across a gap
 * or a missing reading. It shows and hides at once, and during a data update it rides what it sits
 * on.
 *
 * @public
 */
export function ChartActiveDot({
  dataKey,
  variant = "default",
  className,
  style,
}: ChartActiveDotProps): ReactElement {
  const { context, layout } = useSeriesPart("Chart.ActiveDot", dataKey);
  const series = seriesOf(context.model, dataKey);
  const paint = pointPaint(context, dataKey, series);
  const drawn = useChartFrame("Chart.ActiveDot", layout);
  const frame = drawn?.frame ?? null;
  const look = useMemo((): PointLook => ({ frame }), [frame]);
  const {
    ref: markRef,
    node: markNode,
    outgoingRef,
    attach,
    drawn: drawnPoint,
  } = useAttachedMark(context, drawn, drawActiveDot, look, pointAxes(context.orientation), {
    point: true,
    copy: ACTIVE_DOT_COPY,
  });
  // Whether the dot showed at a reading after its last paint, so the next step glides from it.
  const shownBefore = useRef(false);
  // The track the dot rode last, read again when its line or its bars change.
  const track = useRef<KeptTrack | null>(null);
  useChartFollower("Chart.ActiveDot", (active, cause) => {
    const point =
      active === null || series === undefined || frame === null
        ? null
        : restingPoint(context.model.window, frame, series, active.slot);
    const svg = markNode();
    // Where the dot showed before this paint, as the loop last drew it, a data update's tween
    // included, or null when it showed nowhere.
    const before = drawnPoint();
    const from =
      shownBefore.current && before !== null && frame !== null
        ? pointCenter(frame, before[0] ?? 0, before[1] ?? 0)
        : null;
    // The dot shows only while the series draws a reading at the active slot, and its circles take
    // the paint of that reading's step under a scale or a threshold.
    if (svg !== null) {
      writeAttribute(svg, "data-value", point === null ? null : "");
      const own =
        active === null || series === undefined
          ? undefined
          : readingPaint(paint, series.readings[active.slot]);
      for (const dot of activeDots(svg)) {
        if (dot instanceof SVGElement) writeStyle(dot, "--chart-series-paint", own ?? null);
      }
    }
    // The dot crossfades with its path while it shows at the active slot.
    attach(
      cause,
      active === null || series === undefined || point === null
        ? undefined
        : attachJoin(context, series, [active.slot], [...point], "line"),
      svg === null ? null : point
    );
    shownBefore.current = point !== null;
    if (svg === null) return;
    // The dot rests where what it joins placed it: on a line's vertex, or where a decimated line
    // passes its slot, or on its bar's far end.
    const placed = point === null ? null : drawnPoint();
    const to = placed === null || frame === null ? null : pointCenter(frame, placed[0] ?? 0, placed[1] ?? 0);
    // Only a pointer step from one reading to another glides, and not while a data update moves the
    // dot with what it sits on. Showing, hiding, a key step, a commit and reduced motion place it at
    // once.
    const { motion, orientation, store } = context;
    const steps =
      cause === "glide-step" &&
      series !== undefined &&
      frame !== null &&
      !motion.snaps() &&
      !motion.running();
    const riding = steps && from !== null && to !== null ? trackFor(context, series, frame, track) : null;
    const ride =
      riding === null || from === null || to === null ? null : rideOf(svg, riding, from, to, orientation);
    if (ride === null) snapGlide(svg);
    else rideFrom(svg, stepSpring(store), ride);
  });
  // The bar track the dot rides, as of the latest render, which the tooltip's roof reads.
  const barRide = useRef<() => Track | null>(() => null);
  useLayoutEffect(() => {
    barRide.current = () =>
      series === undefined || frame === null
        ? null
        : keptBarTrack(context, series, frame, followedKind(context, series, "line"), track);
  });
  const { riders } = context;
  // The dot registers again when it rides another series, so the roof reads the new track, and when
  // its look changes, so the roof reads how far it reaches.
  useLayoutEffect(() => {
    const svg = markNode();
    if (svg === null) return undefined;
    return riders.register(svg, () => barRide.current());
  }, [markNode, dataKey, variant, riders]);
  useLayoutEffect(() => {
    const svg = markNode();
    return () => {
      if (svg !== null) snapGlide(svg);
    };
  }, [markNode]);
  const radius = DOT_RADIUS[variant];
  // The old dot fades out beside the live one, so the live dot's fade-in never reaches it.
  return (
    <>
      <svg
        ref={markRef}
        {...chartPart("active-dot")}
        data-variant={variant}
        data-series={series?.seriesIndex}
        data-follow=""
        aria-hidden="true"
        className={className}
        style={{
          "--chart-series-paint": paint.base,
          // The ordinal the dimming rules compare with the selected or highlighted series.
          "--chart-series": series?.seriesIndex,
          ...style,
        }}>
        {frame === null ? null : (
          <>
            {variant === "ping" ? <circle {...chartPart("dot")} data-part="ping" r={radius} /> : null}
            <circle {...chartPart("dot")} data-series={series?.seriesIndex} r={radius} />
          </>
        )}
      </svg>
      <div ref={outgoingRef} data-part="outgoing" />
    </>
  );
}

/** The slots a Marker's `at` selects, comparing the series' readings, where the series has one. */
function markerSlots(
  context: ChartRootContextValue,
  series: SeriesModel | undefined,
  at: ChartDatum
): number[] {
  if (series === undefined) return [];
  const values = series.readings.map((reading) => (reading.kind === "reading" ? reading.value : null));
  // A marker sits on a reading, so "now" or an x picks a slot only where the series has one.
  return datumSlots(context, "Chart.Marker", series, at, values).filter(
    (slot) => series.readings[slot]?.kind === "reading"
  );
}

/**
 * A resting dot on one series at the slots `at` selects, such as the current slot, the latest
 * reading or the minimum, as the Figma price chart's Now indicator draws. A `ValueLabel` child adds
 * the value as a pill above each dot, or beside it for `at="min"`, so it never covers the line
 * that rises on both sides of the lowest reading. It sits on a Line's or an Area's vertex, or at a
 * Bar's tip, and moves with what it sits on during a data update. It is `aria-hidden`, so assistive
 * technology skips it, and the option and its description give its meaning.
 *
 * @public
 */
export function ChartMarker({
  dataKey,
  at,
  variant = "default",
  className,
  style,
  children,
}: ChartMarkerProps): ReactElement {
  const { context, layout } = useSeriesPart("Chart.Marker", dataKey);
  const series = seriesOf(context.model, dataKey);
  const paint = pointPaint(context, dataKey, series);
  const drawn = useChartFrame("Chart.Marker", layout);
  const frame = drawn?.frame ?? null;
  const slots = useSteady(markerSlots(context, series, at), sameItems);
  const marked = useMemo(
    () =>
      series === undefined || frame === null
        ? []
        : slots.flatMap((slot) => {
            const point = restingPoint(context.model.window, frame, series, slot);
            return point === null ? [] : [{ slot, point, paint: readingPaint(paint, series.readings[slot]) }];
          }),
    [context.model, series, frame, slots, paint]
  );
  const look = useMemo((): PointLook => ({ frame }), [frame]);
  const {
    ref: markRef,
    outgoingRef,
    attach,
  } = useAttachedMark(context, drawn, drawMarker, look, pointAxes(context.orientation), {
    point: true,
  });
  useChartFollower("Chart.Marker", (_active, cause) => {
    if (cause !== "commit" || series === undefined || frame === null) return;
    const rest = marked.flatMap(({ point }) => [...point]);
    // The marker and its pills crossfade with their path, the pills' old text included.
    attach(
      cause,
      attachJoin(
        context,
        series,
        marked.map(({ slot }) => slot),
        rest,
        "line"
      ),
      rest
    );
  });
  const intro = useMountIntro(context);
  const radius = DOT_RADIUS[variant];
  const seriesIndex = series?.seriesIndex ?? 0;
  // The old marker fades out beside the live one, so the live marker's fade-in never reaches it.
  return (
    <>
      <div
        ref={markRef}
        {...chartPart("marker")}
        data-variant={variant}
        data-series={series?.seriesIndex}
        aria-hidden="true"
        className={className}
        style={{
          "--chart-series-paint": paint.base,
          // The ordinal the dimming rules compare with the selected or highlighted series.
          "--chart-series": series?.seriesIndex,
          ...style,
        }}>
        {frame === null ? null : (
          <>
            <svg aria-hidden="true">
              {marked.flatMap(({ slot, point, paint: own }) => {
                const { cx, cy } = pointCenter(frame, point[0], point[1]);
                const dot = (
                  <Dot
                    key={`${String(slot)}-dot`}
                    intro={intro}
                    series={seriesIndex}
                    radius={radius}
                    paint={own}
                    cx={cx}
                    cy={cy}
                  />
                );
                return variant === "ping"
                  ? [
                      <circle
                        key={`${String(slot)}-ping`}
                        {...chartPart("dot")}
                        data-part="ping"
                        r={radius}
                        cx={cx}
                        cy={cy}
                        style={own === undefined ? undefined : { "--chart-series-paint": own }}
                      />,
                      dot,
                    ]
                  : [dot];
              })}
            </svg>
            {marked.map(({ slot, point }) => {
              const { cx, cy } = pointCenter(frame, point[0], point[1]);
              return (
                <span
                  key={slot}
                  data-part="anchor"
                  data-side={at === "min" ? "beside" : undefined}
                  style={{ "--chart-marker-x": `${String(cx)}px`, "--chart-marker-y": `${String(cy)}px` }}>
                  <ChartDatumContext value={{ key: dataKey, slot }}>{children}</ChartDatumContext>
                </span>
              );
            })}
          </>
        )}
      </div>
      <div ref={outgoingRef} data-part="outgoing" />
    </>
  );
}

/**
 * The value of the enclosing Marker's or ActiveValueLine's datum, as a pill. It is plot output that
 * readers skip, because the option carries the value.
 *
 * @public
 */
export function ChartValueLabel({ format, className, style }: ChartValueLabelProps): ReactElement {
  const context = useChartRoot("Chart.ValueLabel");
  const datum = use(ChartDatumContext);
  const active = useActiveIndex({ store: context.store, window: context.model.window }, datum?.slot === null);
  const slot = datum?.slot ?? active;
  const reading = datum === null || slot === null ? undefined : readingAt(context, datum.key, slot);
  const text =
    datum !== null && reading?.kind === "reading"
      ? formatValue(context.locale, reading.value, format ?? context.config[datum.key]?.format ?? {}, "tick")
          .text
      : null;
  // The text it showed before an update, which its mark's crossfade fades out.
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    noteShownText(ref.current, text ?? "", context.update);
  });
  return (
    <span ref={ref} {...chartPart("value-label")} aria-hidden="true" className={className} style={style}>
      {text}
    </span>
  );
}

Object.assign(ChartDots, { displayName: "Chart.Dots" });
Object.assign(ChartActiveDot, { displayName: "Chart.ActiveDot" });
Object.assign(ChartMarker, { displayName: "Chart.Marker" });
Object.assign(ChartValueLabel, { displayName: "Chart.ValueLabel" });
