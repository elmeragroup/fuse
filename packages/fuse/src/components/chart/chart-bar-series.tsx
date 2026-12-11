"use client";

/**
 * The element form of one Bar, an SVG element per bar, and the active overlay every Bar draws over
 * the active slot. Each bar and the overlay hold one registration with Root's animation loop for
 * as long as they are mounted, through `useMotionMark`.
 */
import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactElement } from "react";

import {
  barAnchor,
  barAxes,
  barPlacement,
  fillPlot,
  layoutBars,
  tickEnds,
  overlayFills,
} from "@elmeragroup/fuse-core/components/chart/chart-bar-draw";
import type { BarDraw, BarLook, SideFills } from "@elmeragroup/fuse-core/components/chart/chart-bar-draw";
import type { ChartUpdate } from "@elmeragroup/fuse-core/components/chart/chart-commit";
import type { ChartMotion } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { placementOf } from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import type { SeriesPaint } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { readingPaint } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { introFor } from "@elmeragroup/fuse-core/components/chart/chart-store";
import type { EntrancePhase } from "@elmeragroup/fuse-core/components/chart/chart-store";
import {
  barCellAt,
  barGeometry,
  hangs,
  rectsPath,
} from "@elmeragroup/fuse-core/components/chart/layout/bar-geometry";
import {
  DETAIL_PARTS,
  boxPoints,
  detailParts,
  drawnBar,
} from "@elmeragroup/fuse-core/components/chart/layout/bar-shapes";
import type { SeriesModel } from "@elmeragroup/fuse-core/components/chart/layout/cartesian-model";
import type { ChartPlot } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { tickWidth, valueAt } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import type {
  BarMetrics,
  PlotFrame,
  StackPlace,
  SubBand,
} from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { overlayJoin } from "@elmeragroup/fuse-core/dom/chart/chart-bar-paths";
import {
  drawBar,
  drawOverlay,
  drawTick,
  topWeight,
} from "@elmeragroup/fuse-core/dom/chart/chart-bar-writers";
import type { BarWriterLook, OverlayLook } from "@elmeragroup/fuse-core/dom/chart/chart-bar-writers";
import { writeAttribute, writeAttributes, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { stackFloorsOf } from "@elmeragroup/fuse-core/dom/chart/chart-stack-floors";

import { BarFills, ListFills } from "./chart-bar-fills";
import type { ChartRootContextValue } from "./chart-context";
import { useChartFollower } from "./chart-followers";
import { useCommitMotion, useFirstDraw, useFollowerPlacement, useMotionMark } from "./chart-motion-mark";
import { useStackSeat } from "./chart-stack-floors";
import type { ChartBarVariant } from "./chart-types";

/**
 * One bar. It keys by its slot, so an `xRange` change keeps every surviving node, and it keeps the
 * `data-intro` value its first render chose. Each commit that renders it places it through the
 * loop, which grows it in the entrance, moves it on a data update and snaps it otherwise.
 */
const BarMark = memo(function BarMark({
  bar,
  series,
  stack,
  seriesKey,
  look,
  intro,
  motion,
  update,
  plot,
}: {
  readonly bar: BarDraw;
  /** The series ordinal, which every mark writes on `data-series`. */
  readonly series: number;
  /** The series' stack, or undefined for a loose series. */
  readonly stack: string | undefined;
  /** The series' config key, which names the bar's spans among the stack floors. */
  readonly seriesKey: string;
  readonly look: BarLook;
  readonly intro: "fade" | "none" | undefined;
  readonly motion: ChartMotion;
  readonly update: ChartUpdate;
  readonly plot: ChartPlot;
}) {
  const [firstIntro] = useState(intro);
  const negative = bar.cell.negative;
  // A tween frame draws the bar from its drawn geometry alone, the numbers a follower at its end
  // tweens too, so the bar and its followers agree in every frame, across zero as well.
  // The look keys on the fill strings, which a data commit lays out again for an unchanged bar.
  const { positive, negative: negativeFill } = bar.fills;
  const seat = useStackSeat(motion, stack, seriesKey);
  const writerLook = useMemo(
    (): BarWriterLook => ({
      frame: look.frame,
      variant: look.variant,
      fills: { positive, negative: negativeFill },
      seat,
    }),
    [look, positive, negativeFill, seat]
  );
  // The parts the bar's look draws at its top weight, which its children follow.
  const detail = detailParts(look.variant, bar.geometry[5]);
  const { ref: barRef, place } = useMotionMark(
    motion,
    drawBar,
    writerLook,
    barAxes(look.frame.orientation),
    detail
  );
  const commit = useCommitMotion(update, plot, look.frame.orientation, look.frame);
  useLayoutEffect(() => {
    place(bar.geometry, barPlacement(bar, commit()), barAnchor(series, bar.cell.slot));
  });
  // React writes the geometry of the bar's first render, its top weight included, and the loop
  // writes it from then on, in the layout effect of every commit and in every frame. The loop's
  // first draw then writes nothing, and a data update's commit changes no bar's geometry. A look
  // that adds or drops a part renders its own geometry.
  const { parts, top } = useFirstDraw(
    () => ({
      parts: drawnBar(look.frame, look.variant, bar.rect, {
        negative: hangs(look.frame, bar.geometry),
        top: bar.geometry[5],
        place: bar.cell.place,
      }),
      top: String(topWeight(bar.geometry)),
    }),
    detail
  );
  const fill = negative ? negativeFill : positive;
  const paint = { "--chart-bar-paint": bar.paint, "--_fill": fill };
  const shared = { "data-emphasis": bar.emphasis ? "" : undefined, "data-time": bar.time };
  const plain = DETAIL_PARTS.every((part) => parts[part] === undefined);
  const body = (
    <polygon
      ref={plain ? barRef : undefined}
      {...chartPart("bar")}
      data-series={series}
      data-stack-top={bar.cell.stackTop ? "" : undefined}
      data-negative={negative ? "" : undefined}
      data-quality={bar.quality}
      data-projected={bar.projected ? "" : undefined}
      data-intro={firstIntro}
      {...shared}
      points={boxPoints(parts.body)}
      style={plain ? { ...paint, "--_top": top } : { "--_top": top }}
    />
  );
  if (plain) return body;
  return (
    <g ref={barRef} data-intro={firstIntro} style={paint}>
      {look.variant === "blocks" ? (
        // An inner segment keeps an empty track, which fades in should the segment become the top.
        <path
          {...chartPart("bar-detail")}
          data-part="track"
          {...shared}
          d={rectsPath(parts.track ?? [])}
          style={{ "--_top": top }}
        />
      ) : null}
      {body}
      {parts.cap === undefined ? null : (
        <polygon {...chartPart("bar-detail")} data-part="cap" {...shared} points={boxPoints(parts.cap)} />
      )}
      {parts.top === undefined ? null : (
        <polygon {...chartPart("bar-detail")} data-part="top" {...shared} points={parts.top} />
      )}
      {parts.side === undefined ? null : (
        <polygon {...chartPart("bar-detail")} data-part="side" {...shared} points={parts.side} />
      )}
      {parts.blocks === undefined ? null : (
        <path {...chartPart("bar-detail")} data-part="blocks" {...shared} d={rectsPath(parts.blocks)} />
      )}
    </g>
  );
});

/**
 * One missing reading's tick on the zero line. It moves with the bars on a data update, its zero
 * line with their base, and snaps as they do on a range step or an orientation change.
 */
const MissingTick = memo(function MissingTick({
  span,
  zero,
  series,
  frame,
  motion,
  update,
  plot,
}: {
  readonly span: readonly [number, number];
  /** Where the zero line lies, unsnapped, the number the bars' bases tween. */
  readonly zero: number;
  readonly series: number;
  readonly frame: PlotFrame;
  readonly motion: ChartMotion;
  readonly update: ChartUpdate;
  readonly plot: ChartPlot;
}) {
  const vertical = frame.orientation === "vertical";
  const tickLook = useMemo(() => ({ frame }), [frame]);
  const { ref, place } = useMotionMark(
    motion,
    drawTick,
    tickLook,
    vertical ? (["x", "x", "y"] as const) : (["y", "y", "x"] as const)
  );
  const commit = useCommitMotion(update, plot, frame.orientation, frame);
  useLayoutEffect(() => {
    place([span[0], span[1], zero], placementOf(commit()));
  });
  // React draws the first rest, and the loop draws every frame after it.
  const ends = useFirstDraw(() => tickEnds(frame, span, zero));
  return (
    <line
      ref={ref}
      data-slot="chart-bar-missing"
      data-series={series}
      style={{ "--_tick-width": `${String(tickWidth(frame.box))}px` }}
      {...ends}
    />
  );
});

/** What a series draws from, shared by its element form, its path form and its overlay. */
export type SeriesDraw = {
  readonly context: ChartRootContextValue;
  readonly series: SeriesModel;
  readonly frame: PlotFrame;
  readonly plot: ChartPlot;
  /** The Bar's own spacing, which a BarGroup or the Bar itself may set. */
  readonly metrics: BarMetrics;
  readonly sub: SubBand;
  readonly paint: SeriesPaint;
  readonly prefix: string;
  /** Root's entrance phase as the series draws, which the bars that mount now take their intro from. */
  readonly phase: EntrancePhase;
  /** Whether the series draws in Root's waiting entrance, which Chart.Bar decides for both forms. */
  readonly entering: boolean;
};

/**
 * The bars of one series, one SVG element per bar. Each bar waits at its base while Root's
 * entrance waits and grows from it as the entrance plays, moves to its new geometry on a data
 * update and snaps on a range step or a resize.
 */
export function SeriesBars({
  context,
  series,
  frame,
  plot,
  metrics,
  sub,
  variant,
  paint,
  emphasized,
  prefix,
  phase,
  entering,
}: SeriesDraw & {
  readonly variant: ChartBarVariant;
  readonly emphasized: ReadonlySet<number>;
}): ReactElement {
  const { model, update, now, intro: origin, motion } = context;
  const { bars, needs, missing } = useMemo(
    () =>
      layoutBars({
        context: { model, update, now, intro: origin },
        series,
        frame,
        metrics,
        sub,
        variant,
        paint,
        emphasized,
        prefix,
        entering,
      }),
    [model, update, now, origin, series, frame, metrics, sub, variant, paint, emphasized, prefix, entering]
  );
  const look = useMemo((): BarLook => ({ variant, frame }), [variant, frame]);
  // A bar that mounts while the entrance waits writes nothing, as its entrance runs in the loop,
  // and one that mounts after it started takes its update's intro.
  const intro = introFor(phase, update.kind, true);
  const zero = valueAt(frame, 0);
  return (
    <>
      <defs>
        <BarFills prefix={prefix} needs={needs} plot={fillPlot(frame)} />
        {paint.stops === undefined ? null : (
          <ListFills prefix={prefix} stops={paint.stops} orientation={frame.orientation} />
        )}
      </defs>
      <g data-slot="chart-bar-marks">
        {bars.map((bar) => (
          <BarMark
            key={bar.key}
            bar={bar}
            series={series.seriesIndex}
            stack={series.stack}
            seriesKey={series.key}
            look={look}
            intro={intro}
            motion={motion}
            update={update}
            plot={plot}
          />
        ))}
        {missing.map(({ key, span }) => (
          <MissingTick
            key={key}
            span={span}
            zero={zero}
            series={series.seriesIndex}
            frame={frame}
            motion={motion}
            update={update}
            plot={plot}
          />
        ))}
      </g>
    </>
  );
}

/**
 * The series' bar over the active slot, drawn over the dimmed bars at full strength. Root paints
 * it at pointer rate, so a pointer move renders nothing in React.
 */
export function ActiveBar({
  context,
  series,
  frame,
  plot,
  metrics,
  sub,
  variant,
  paint,
  prefix,
  form,
}: Omit<SeriesDraw, "phase" | "entering"> & {
  readonly variant: ChartBarVariant;
  readonly form: "bars" | "path";
}): ReactElement {
  const { model, motion } = context;
  // The active reading's fills on either side and its resting place, which each paint sets before
  // it places the overlay.
  const fills = useRef<SideFills>({ positive: undefined, negative: undefined });
  const rest = useRef<StackPlace>("outer");
  const { stack, key } = series;
  const overlayLook = useMemo(
    (): OverlayLook => ({
      frame,
      fills,
      rest,
      seat: stack === undefined ? null : { floors: stackFloorsOf(motion), stack, series: key },
    }),
    [frame, motion, stack, key]
  );
  const {
    ref: activeRef,
    node,
    drawn,
    place,
  } = useMotionMark(motion, drawOverlay, overlayLook, barAxes(frame.orientation));
  // The overlay redraws where it rests when its stack's floors change, even while its own numbers
  // rest.
  useLayoutEffect(() => {
    const { seat } = overlayLook;
    if (seat === null) return undefined;
    return seat.floors.watch(seat.stack, () => {
      const overlay = node();
      const values = drawn();
      if (overlay !== null && values !== null) drawOverlay(overlay, overlayLook, values);
    });
  }, [overlayLook, node, drawn]);
  const placeFor = useFollowerPlacement(context.update, plot, frame.orientation, frame);
  useChartFollower("Chart.Bar", (active, cause) => {
    // The overlay joins what draws its slot in every paint: in the element form the bar, its whole
    // geometry with no seam, and in the path form the column, whose base and tip it takes.
    const cell = active === null ? null : barCellAt(model, series, active.slot);
    const target = cell === null ? null : barGeometry(frame, cell, metrics, sub, "whole");
    const placement = placeFor(
      cause,
      cell === null || target === null
        ? undefined
        : overlayJoin(
            context.paths,
            series.seriesIndex,
            cell.slot,
            context.update.keys[cell.slot] ?? "",
            target,
            form
          )
    );
    const overlay = node();
    if (overlay === null) return;
    if (cell === null) {
      writeAttribute(overlay, "visibility", "hidden");
      return;
    }
    const reading = series.readings[cell.slot];
    const own = readingPaint(paint, reading);
    const projected = cell.slot >= series.projectedFrom;
    const quality = reading?.kind === "reading" && reading.quality !== "measured" ? reading.quality : null;
    writeAttributes(overlay, {
      visibility: "visible",
      "data-stack-top": cell.stackTop ? "" : null,
      "data-projected": projected ? "" : null,
      "data-quality": quality,
    });
    fills.current = overlayFills(prefix, form, variant, paint, { own, projected });
    rest.current = cell.place;
    writeStyle(overlay, "--chart-bar-paint", own ?? null);
    if (target !== null) place(target, placement);
  });
  return (
    <polygon
      ref={activeRef}
      {...chartPart("bar-active")}
      data-series={series.seriesIndex}
      visibility="hidden"
    />
  );
}

Object.assign(SeriesBars, { displayName: "Chart.Bar.Series" });
Object.assign(ActiveBar, { displayName: "Chart.Bar.Active" });
