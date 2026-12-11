"use client";

/**
 * The life of a series path, which a Line, an Area and a Bar's path form share. `usePathMark` owns
 * a path's registration with Root's loop, the commit classifier, the placement of every commit and
 * the route record's cleanup. `useSeriesPath` adds what a Line and an Area lay out for their series:
 * the curve rule, the vertices over the measured plot, their topology, the look and the resting
 * numbers. Each part keeps its writer at module scope in its own module and hands it in.
 */
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { RefCallback, RefObject } from "react";

import type { ValueAxis } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import type { MotionWriter, WriterLook } from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import { seriesPaintOf, stackedScaleError } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import type { SeriesPaint } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import type { ChartPaths, PathKind as RouteKind } from "@elmeragroup/fuse-core/components/chart/chart-paths";
import type { SeriesModel } from "@elmeragroup/fuse-core/components/chart/layout/cartesian-model";
import { ChartCompositionError } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { pathValues, topologyOf } from "@elmeragroup/fuse-core/components/chart/layout/line-path";
import type { PathTopology } from "@elmeragroup/fuse-core/components/chart/layout/line-path";
import type { ChartPlot } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { alongLength, valueAt } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import type { PlotFrame } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { seriesOf } from "@elmeragroup/fuse-core/components/chart/layout/series-of";
import { seriesPathOf } from "@elmeragroup/fuse-core/components/chart/layout/series-path";
import {
  centerAlong,
  pathAxes,
  placePath,
  seriesPathKind,
  slotStep,
} from "@elmeragroup/fuse-core/dom/chart/chart-path-draw";
import type {
  Counted,
  PathDraw,
  PathLook,
  PathMemory,
} from "@elmeragroup/fuse-core/dom/chart/chart-path-draw";

import type { ChartLayoutContextValue, ChartRootContextValue } from "./chart-context";
import { useCommitMotion, useMotionMark } from "./chart-motion-mark";
import { useChartFrame } from "./chart-plot";
import { usePlotRead } from "./chart-plot-measure";
import { useIntro } from "./chart-store";
import { useSvgIdPrefix } from "./chart-svg-id";
import type { ChartCurve } from "./chart-types";

/** A path mark's handles: its node's ref and the crossfade's group. */
export type PathMark = {
  readonly markRef: RefCallback<SVGGElement>;
  readonly outgoingRef: RefObject<SVGGElement | null>;
  readonly node: () => SVGGElement | null;
};

/**
 * Registers a series path with Root's loop and places it on every commit: a data update tweens its
 * route or crossfades it, and every other commit places its rest as the commit classifier asks.
 * The path's route record leaves with the mark.
 *
 * @param draw - The part's writer, bound at module scope in the part's module.
 * @param input - Root's context, the plot the path draws in, the series and what draws it, the
 *   writer's look, and what the commit places, or null before the browser measures the plot.
 * @returns The path's handles.
 */
export function usePathMark<
  L extends WriterLook<L> & { readonly moving: { current: S | null } },
  S extends Counted,
  T,
>(
  draw: MotionWriter<SVGGElement, L | null>,
  input: {
    readonly context: ChartRootContextValue;
    readonly plot: ChartPlot | null;
    /** The frame the path draws in, whose slot grid a resize maps the route through. */
    readonly frame: PlotFrame | null;
    readonly axes: ValueAxis[];
    readonly seriesIndex: number;
    readonly route: RouteKind;
    readonly placed: PathDraw<L, S, T> | null;
  }
): PathMark {
  const { context, plot, frame, axes, seriesIndex, route, placed } = input;
  const { motion, update, paths } = context;
  const mark = useMotionMark(motion, draw, placed?.look ?? null, axes);
  const commit = useCommitMotion(update, plot, context.orientation, frame);
  const memoryRef = useRef<PathMemory<S> | null>(null);
  const lastLookRef = useRef<L | null>(null);
  const outgoingRef = useRef<SVGGElement | null>(null);
  useLayoutEffect(() => {
    const asked = commit();
    if (placed === null) return;
    placePath(asked, {
      mark,
      motion,
      paths,
      seriesIndex,
      drawn: route,
      kind: placed.kind,
      look: placed.look,
      path: placed.path,
      topology: placed.topology,
      rest: placed.rest,
      memory: memoryRef,
      lastLook: lastLookRef,
      outgoing: outgoingRef.current,
      draw,
    });
  });
  // The route leaves with the path. A follower joined to its tween rejoins through the loop.
  useLayoutEffect(
    () => () => {
      paths.delete(seriesIndex, route, memoryRef);
    },
    [paths, seriesIndex, route]
  );
  return { markRef: mark.ref, outgoingRef, node: mark.node };
}

/**
 * Registers the line a series path rests on with Root's paths, so an active dot rides it without
 * reading the page: the part's own resting numbers drawn by `draw`, a Line's path or an Area's top
 * edge. The reader draws it when a dot first asks, once for each resting state.
 *
 * @param paths - Root's path routes.
 * @param seriesIndex - The series ordinal.
 * @param kind - What the part draws.
 * @param resting - The part's resting look, numbers and topology, or null before it measures.
 * @param draw - Draws the line from the resting state, as path data.
 */
export function useRestingLine<T>(
  paths: ChartPaths,
  seriesIndex: number,
  kind: "line" | "area",
  resting: T | null,
  draw: (resting: T) => string
): void {
  const latest = useRef({ resting, draw });
  useLayoutEffect(() => {
    latest.current = { resting, draw };
  });
  useLayoutEffect(() => {
    let kept: { readonly resting: T; readonly line: string } | null = null;
    return paths.setLine(seriesIndex, kind, () => {
      const now = latest.current;
      if (now.resting === null) return "";
      if (kept?.resting !== now.resting) kept = { resting: now.resting, line: now.draw(now.resting) };
      return kept.line;
    });
  }, [paths, seriesIndex, kind]);
}

/**
 * Holds the series a part draws as the one path of its kind in the chart, for as long as the part
 * is mounted. Each layout effect claims after the commit's unmounted parts let go, so a part that
 * replaces another of its kind takes the series over.
 *
 * @param paths - Root's path routes.
 * @param part - The part's display name, which the error names.
 * @param kind - What the part draws: a Line's line, an Area's area or a Bar's columns.
 * @param dataKey - The config key the part draws.
 * @throws {ChartCompositionError} `series-drawn-twice` from the layout effect of a second part of
 *   one kind on one key.
 */
export function useSeriesOwner(paths: ChartPaths, part: string, kind: RouteKind, dataKey: string): void {
  useLayoutEffect(() => paths.claim(part, kind, dataKey), [paths, part, kind, dataKey]);
}

/**
 * How a Line reads the width it strokes its path in: a guess for its first draw, its own props that
 * can change it, and the reader of its node's computed style.
 */
export type PathStroke = {
  /** The width before the first read, in CSS pixels. */
  readonly guess: number;
  /**
   * The Line's own props that set the width, such as the variant, the class and the style, compared
   * by identity.
   */
  readonly inputs: readonly unknown[];
  /** Reads the width off the mark's node. */
  readonly read: (node: SVGGElement) => number;
};

/** A part with no props of its own that set its stroke. */
const NO_INPUTS: readonly unknown[] = [];

/** What a series path part draws from. */
export type SeriesPathState = PathMark & {
  readonly series: SeriesModel | undefined;
  readonly seriesIndex: number;
  /** The series paint, every stop with the consumer's override first. */
  readonly paint: SeriesPaint;
  readonly frame: PlotFrame | null;
  /** The id prefix of the part's clip paths and paint servers. */
  readonly prefix: string;
  /**
   * What the part writes on `data-intro`, from the phase it first draws in, as `useIntro` rules:
   * nothing when it draws while Root's entrance waits, `fade` after a data update, else `none`.
   */
  readonly intro: "fade" | "none" | undefined;
  /** What the part's first draw renders from: the look, the resting numbers and their topology. */
  readonly resting: {
    readonly look: PathLook;
    readonly rest: readonly number[];
    readonly topology: PathTopology;
  } | null;
};

/**
 * Lays out one series path over the measured plot, and places it on Root's loop through
 * `usePathMark`.
 *
 * @param part - The calling part's display name.
 * @param draw - The part's writer, bound at module scope in the part's module.
 * @param options - Root's context and the part's layout, the series key, the curve, the route kind,
 *   the numbers per vertex, `LINE_STRIDE` or `AREA_STRIDE`, and how a stroked path reads its width.
 * @returns The state the part draws from.
 * @throws {ChartCompositionError} `step-curve-needs-cells` for a step curve under a point scale, whose
 *   even steps have no cells, and
 *   `scale-color-on-stack` for a scale color on a stacked series.
 */
export function useSeriesPath(
  part: string,
  draw: MotionWriter<SVGGElement, PathLook | null>,
  options: {
    readonly context: ChartRootContextValue;
    readonly layout: ChartLayoutContextValue;
    readonly dataKey: string;
    readonly curve: ChartCurve;
    /** What draws the path, which names its anchor and its route record. */
    readonly route: "line" | "area";
    readonly stride: number;
    readonly stroke?: PathStroke;
  }
): SeriesPathState {
  const { context, layout, dataKey, curve, route, stride, stroke } = options;
  const { model, update, xScale } = context;
  if ((curve === "step-after" || curve === "step-before") && xScale === "point") {
    throw new ChartCompositionError(
      part,
      "step-curve-needs-cells",
      `draws curve="${curve}" under xScale="point", where slots have no cells to run across. Use xScale="band", xScale="linear" to run each step to the next x, or curve="step".`
    );
  }
  const series = seriesOf(model, dataKey);
  const config = context.config[dataKey];
  const color = config?.color ?? "chart-1";
  const stacked = model.stacks.some(({ keys }) => keys.includes(dataKey));
  const scaleRule = stackedScaleError(part, color, stacked, context.stackOffset);
  if (scaleRule !== null) throw scaleRule;
  const drawn = useChartFrame(part, layout);
  const frame = drawn?.frame ?? null;
  const prefix = useSvgIdPrefix(`chart-${route}`);
  const intro = useIntro(context.store, update.kind, context.entrance, frame !== null);
  // A decimated window keeps M4's vertices for each pixel column along the slot axis. The cache
  // hands every width of one resolution the same path.
  const columns = frame === null ? undefined : alongLength(frame);
  const path = useMemo(
    () => (series === undefined ? null : seriesPathOf(model, series, update.keys, columns)),
    [model, series, update.keys, columns]
  );
  const paint = useMemo(() => seriesPaintOf(dataKey, color, series), [dataKey, color, series]);
  const missing = config?.missing ?? "gap";
  const topology = useMemo(() => topologyOf(path?.vertices ?? [], missing), [path, missing]);
  const moving = useRef<PathTopology | null>(null);
  // The width the part strokes its path in, which the placement reads, so a straight stroke covers
  // whole device pixels at any width. A consumer's --chart-stroke on Root or the Line, or the look,
  // sets it, so the part reads the computed style in the plot's probe phase, before any mark of the
  // commit writes, and again when its own props change.
  const [width, setWidth] = useState(stroke?.guess ?? 0);
  // The width last read, so an unchanged width schedules no render at all.
  const readWidth = useRef(width);
  const look = useMemo(
    (): PathLook | null =>
      frame === null
        ? null
        : {
            frame,
            curve,
            topology,
            moving,
            clips: { solid: `${prefix}-solid`, marked: `${prefix}-marked` },
            stroke: { width },
          },
    [frame, curve, topology, prefix, width]
  );
  const rest = useMemo(
    () =>
      frame === null || path === null
        ? []
        : pathValues(path.vertices, stride, centerAlong(frame), (value) => valueAt(frame, value)),
    [frame, path, stride]
  );
  const axes = useMemo(() => pathAxes(context.orientation, stride), [context.orientation, stride]);
  const kind = useMemo(
    () => (frame === null ? null : seriesPathKind(stride, slotStep(frame))),
    [frame, stride]
  );
  const placed = useMemo(
    () => (look === null || path === null || kind === null ? null : { look, kind, path, topology, rest }),
    [look, path, kind, topology, rest]
  );
  useSeriesOwner(context.paths, part, route, dataKey);
  const mark = usePathMark(draw, {
    context,
    plot: drawn?.plot ?? null,
    frame: drawn?.frame ?? null,
    axes,
    seriesIndex: series?.seriesIndex ?? 0,
    route,
    placed,
  });
  usePlotRead(() => {
    // An Area strokes nothing, so it has nothing to read and counts as found.
    if (stroke === undefined) return true;
    const group = mark.node();
    if (group === null) return false;
    const next = stroke.read(group);
    if (next !== readWidth.current) {
      readWidth.current = next;
      setWidth(next);
    }
    return true;
  }, stroke?.inputs ?? NO_INPUTS);
  // One object for each resting state, which useRestingLine draws once.
  const absent = series === undefined;
  const resting = useMemo(
    () => (look === null || absent ? null : { look, rest, topology }),
    [look, absent, rest, topology]
  );
  return {
    ...mark,
    series,
    seriesIndex: series?.seriesIndex ?? 0,
    paint,
    frame,
    prefix,
    intro,
    resting,
  };
}
