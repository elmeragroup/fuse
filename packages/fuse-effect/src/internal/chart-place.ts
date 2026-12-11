// The one placement the view and `DrawPlot` share. The view draws each mark at rest from it, and
// `DrawPlot` moves each mark to the same numbers, so the two cannot disagree. Every result is kept
// by the inputs' identity, so the view and the mount get the same object for one render.
import * as Equal from "effect/Equal";

import { layoutBars, pastSpanEnd } from "@elmeragroup/fuse-core/components/chart/chart-bar-draw";
import type { BarsLayout } from "@elmeragroup/fuse-core/components/chart/chart-bar-draw";
import { seriesPaintOf } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import type { SeriesPaint } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { pathGradient } from "@elmeragroup/fuse-core/components/chart/chart-path-paint";
import type { PathGradient } from "@elmeragroup/fuse-core/components/chart/chart-path-paint";
import type { ChartBarVariant } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { barForm, drawnBarVariant } from "@elmeragroup/fuse-core/components/chart/layout/bar-geometry";
import type {
  LayoutInput,
  SeriesModel,
} from "@elmeragroup/fuse-core/components/chart/layout/cartesian-model";
import {
  AREA_STRIDE,
  areaPaths,
  areaTopPath,
  LINE_STRIDE,
  linePaths,
  pathValues,
  topologyOf,
} from "@elmeragroup/fuse-core/components/chart/layout/line-path";
import type { PathTopology } from "@elmeragroup/fuse-core/components/chart/layout/line-path";
import {
  alongLength,
  plotFrame,
  runMargins,
  valueAt,
  WHOLE_BAND,
} from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import type {
  ChartPlot,
  PlotFrame,
  SubBand,
} from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { seriesOf } from "@elmeragroup/fuse-core/components/chart/layout/series-of";
import { seriesPathOf } from "@elmeragroup/fuse-core/components/chart/layout/series-path";
import type { SeriesPath } from "@elmeragroup/fuse-core/components/chart/layout/series-path";
import { slotIds } from "@elmeragroup/fuse-core/components/chart/layout/slot-keys";
import type { ValueDomain } from "@elmeragroup/fuse-core/components/chart/layout/value-domain";
import { layoutColumns } from "@elmeragroup/fuse-core/dom/chart/chart-bar-columns";
import type { ColumnsLayout } from "@elmeragroup/fuse-core/dom/chart/chart-bar-columns";
import { centerAlong, placeOf } from "@elmeragroup/fuse-core/dom/chart/chart-path-draw";
import type { PathLook } from "@elmeragroup/fuse-core/dom/chart/chart-path-draw";

import type { Derived } from "./chart-derive";
import { createFrameKept } from "./chart-kept";
import type { BarPart, LinePart } from "./chart-parts";
import { ROOT_OWNER } from "./chart-parts";

/** Each plot owner's measurement, by owner: `ROOT_OWNER` and each Panel's `panelOwner`. */
export type Plots = { readonly [owner: string]: ChartPlot };

const panelPlots = new WeakMap<ChartPlot, WeakMap<ChartPlot, ChartPlot>>();

/**
 * The plot an owner draws in: Root's, or a Panel's own height on Root's columns, as React Fuse's
 * Panel spans Root's plot across.
 *
 * @param plots - The measurements.
 * @param owner - `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The plot, or null before both are measured.
 */
export const plotOf = (plots: Plots, owner: string): ChartPlot | null => {
  const root = plots[ROOT_OWNER];
  if (root === undefined) return null;
  if (owner === ROOT_OWNER) return root;
  const own = plots[owner];
  if (own === undefined) return null;
  const known = panelPlots.get(own) ?? new WeakMap<ChartPlot, ChartPlot>();
  panelPlots.set(own, known);
  const found = known.get(root);
  if (found !== undefined) return found;
  const plot: ChartPlot = {
    box: { ...own.box, left: root.box.left, width: root.box.width, dpr: root.box.dpr },
    metrics: own.metrics,
  };
  known.set(root, plot);
  return plot;
};

/**
 * The value domain an owner lays out in: Root's model's, or a Panel's.
 *
 * @param derived - The chart.
 * @param owner - `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The domain.
 */
export const valueDomainOf = (derived: Derived, owner: string): ValueDomain =>
  owner === ROOT_OWNER
    ? derived.model.y
    : (derived.panels.find((panel) => panel.owner === owner)?.y ?? derived.model.y);

/**
 * The layout an owner draws: Root's own, or a Panel's.
 *
 * @param derived - The chart.
 * @param owner - `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The layout, or undefined for an owner that names no Panel.
 */
export const layoutOf = (derived: Derived, owner: string): LayoutInput | undefined =>
  owner === ROOT_OWNER ? derived.root : derived.panels.find((panel) => panel.owner === owner)?.layout;

const frames = new WeakMap<Derived, WeakMap<ChartPlot, Map<string, PlotFrame>>>();

/**
 * The frame an owner draws in, the same object for one chart and one measurement.
 *
 * @param derived - The chart.
 * @param plots - The measurements.
 * @param owner - `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The frame, or null before the owner is measured.
 */
export const frameOf = (derived: Derived, plots: Plots, owner: string): PlotFrame | null => {
  const plot = plotOf(plots, owner);
  if (plot === null) return null;
  const byPlot = frames.get(derived) ?? new WeakMap<ChartPlot, Map<string, PlotFrame>>();
  frames.set(derived, byPlot);
  const byOwner = byPlot.get(plot) ?? new Map<string, PlotFrame>();
  byPlot.set(plot, byOwner);
  const found = byOwner.get(owner);
  if (found !== undefined) return found;
  const window = derived.model.window;
  const count = window === null ? 1 : window.last - window.first + 1;
  const frame = plotFrame(
    plot.box,
    derived.orientation,
    count,
    valueDomainOf(derived, owner).domain,
    derived.xScale
  );
  byOwner.set(owner, frame);
  return frame;
};

/** One Bar's series at rest: its bars, its paint and the look they draw in. */
export type BarSeriesPlace = BarsLayout & {
  readonly series: SeriesModel;
  readonly paint: SeriesPaint;
  readonly variant: ChartBarVariant;
  readonly sub: SubBand;
  readonly frame: PlotFrame;
};

const barPlaces = createFrameKept(
  new WeakMap<Derived, WeakMap<PlotFrame, Map<string, BarSeriesPlace | null>>>()
);

/**
 * An SVG id prefix made of its parts, a different one for every different list. A letter or digit
 * stays, every other character becomes its code point between underscores, and a hyphen joins the
 * parts, so series keys such as `power/in` and `power.in`, or `a b` and `a_b`, never share an id.
 */
const svgIdOf = (...parts: readonly string[]): string =>
  parts
    .map((part) =>
      part.replace(/[^\dA-Za-z]/gu, (character) => `_${(character.codePointAt(0) ?? 0).toString(16)}_`)
    )
    .join("-");

/**
 * The id prefix of a Bar's paint servers, unique to its chart, owner and series, which both the
 * view's `<defs>` and the fills the mount writes name.
 *
 * @param chartId - The chart's own id.
 * @param bar - The Bar.
 * @returns The prefix.
 */
export const fillPrefix = (chartId: string, bar: Pick<BarPart, "key" | "owner">): string =>
  svgIdOf(chartId, "bar", bar.owner, bar.key);

/**
 * One Bar's series at rest in its frame, the same object for one chart, frame and Bar.
 *
 * @param derived - The chart.
 * @param frame - The Bar's frame.
 * @param bar - The Bar, as the parts snapshot holds it.
 * @param entering - Whether the bars draw in Root's waiting entrance.
 * @param chartId - The chart's own id, for the paint servers' ids.
 * @returns The bars, or null for a key with no series.
 */
export const barPlace = (
  derived: Derived,
  frame: PlotFrame,
  bar: BarPart,
  entering: boolean,
  chartId: string
): BarSeriesPlace | null => {
  const id = JSON.stringify([bar.key, bar.owner, bar.sub, bar.metrics, bar.emphasis, entering, chartId]);
  return barPlaces(derived, frame, id, () => {
    const { model, config, orientation } = derived;
    const series = seriesOf(model, bar.key);
    if (series === undefined) {
      return null;
    }
    const entry = config[bar.key];
    const variant = drawnBarVariant(entry?.barVariant ?? "default", barForm(model, orientation));
    const paint = seriesPaintOf(bar.key, entry?.color ?? "chart-1", series);
    const sub = bar.sub ?? WHOLE_BAND;
    const layout = layoutBars({
      context: { model, update: { keys: slotIds(model.domain) }, now: derived.now, intro: derived.intro },
      series,
      frame,
      metrics: bar.metrics,
      sub,
      variant,
      paint,
      emphasized: new Set(bar.emphasis),
      prefix: fillPrefix(chartId, bar),
      entering,
    });
    // Marked by reference, so a props comparison of the same object never walks it.
    const place: BarSeriesPlace = Equal.byReferenceUnsafe({ ...layout, series, paint, variant, sub, frame });
    return place;
  });
};

/** One Bar's path form at rest: its columns, its paint and the masks its marks draw through. */
export type ColumnsPlace = {
  readonly series: SeriesModel;
  readonly paint: SeriesPaint;
  readonly variant: ChartBarVariant;
  readonly frame: PlotFrame;
  readonly sub: SubBand;
  readonly prefix: string;
  readonly columns: ColumnsLayout;
  /** The end of the past span `fade="past"` dims, or null. */
  readonly pastEnd: number | null;
};

const columnPlaces = createFrameKept(
  new WeakMap<Derived, WeakMap<PlotFrame, Map<string, ColumnsPlace | null>>>(),
  8
);

/**
 * One Bar's path form at rest in its frame, the same object for one chart, frame and Bar.
 *
 * @param derived - The chart.
 * @param frame - The Bar's frame.
 * @param bar - The Bar, as the parts snapshot holds it.
 * @param chartId - The chart's own id, for the paint servers' ids.
 * @param keys - The key each slot draws under: the commit's, or the slots' own at rest.
 * @returns The columns, or null for a key with no series.
 */
export const columnsPlace = (
  derived: Derived,
  frame: PlotFrame,
  bar: BarPart,
  chartId: string,
  keys: readonly string[] = slotIds(derived.model.domain)
): ColumnsPlace | null => {
  const id = JSON.stringify([bar.key, bar.owner, bar.sub, bar.metrics, bar.emphasis, chartId, keys]);
  return columnPlaces(derived, frame, id, () => {
    const { model, config, orientation } = derived;
    const series = seriesOf(model, bar.key);
    if (series === undefined) {
      return null;
    }
    const entry = config[bar.key];
    const variant = drawnBarVariant(entry?.barVariant ?? "default", barForm(model, orientation));
    const paint = seriesPaintOf(bar.key, entry?.color ?? "chart-1", series);
    const sub = bar.sub ?? WHOLE_BAND;
    const columns = layoutColumns(
      { model, update: { keys } },
      series,
      frame,
      bar.metrics,
      sub,
      paint,
      new Set(bar.emphasis)
    );
    const pastEnd = pastSpanEnd({ model, fade: derived.fade, now: derived.now }, series, frame);
    // Marked by reference, so a props comparison of the same object never walks it.
    const place: ColumnsPlace = Equal.byReferenceUnsafe({
      series,
      paint,
      variant,
      frame,
      sub,
      prefix: fillPrefix(chartId, bar),
      columns,
      pastEnd,
    });
    return place;
  });
};

/**
 * One Line or Area at rest: its series, paint, look, resting numbers and the path data they draw.
 * An Area's resting line is its top edge, which an active dot rides, and it draws its fill and its
 * lone readings' dots from `fill`.
 */
export type LinePlace = {
  /** What draws the path. */
  readonly kind: "line" | "area";
  readonly series: SeriesModel;
  readonly paint: SeriesPaint;
  readonly frame: PlotFrame;
  /** The id prefix of its clip paths and paint server. */
  readonly prefix: string;
  readonly topology: PathTopology;
  /** The look the writer draws in, whose `moving` route a data update sets. */
  readonly look: PathLook;
  /** The resting numbers, `LINE_STRIDE` per vertex. */
  readonly rest: readonly number[];
  /** The resting line, as the writer draws the resting numbers: a Line's path, an Area's top edge. */
  readonly d: string;
  /** An Area's resting fill and lone readings' dots, or null for a Line. */
  readonly fill: { readonly area: string; readonly dots: string } | null;
  /** Its paint server's gradient, or null for one role. */
  readonly gradient: PathGradient | null;
  /** The slot run's margins, which clip a sliding path, as CSS lengths. */
  readonly margins: { readonly before: string; readonly after: string };
};

const linePlaces = createFrameKept(new WeakMap<Derived, WeakMap<PlotFrame, Map<string, LinePlace | null>>>());

/**
 * The id prefix of a Line's clip paths and paint server, unique to its chart, owner, part and
 * series.
 *
 * @param chartId - The chart's own id.
 * @param line - The Line.
 * @returns The prefix.
 */
export const linePrefix = (
  chartId: string,
  line: Pick<LinePart, "key" | "owner">,
  kind: "line" | "area" = "line"
): string => svgIdOf(chartId, kind, line.owner, line.key);

/**
 * One Line at rest in its frame, as React Fuse's `useSeriesPath` lays it out, the same object for
 * one chart, frame, Line and stroke width.
 *
 * @param derived - The chart.
 * @param frame - The Line's frame.
 * @param line - The Line, as the parts snapshot holds it.
 * @param width - The width the Line strokes its path in, which places its vertices on pixels.
 * @param chartId - The chart's own id, for the clip paths' ids.
 * @param kind - What draws the path: a Line, or an Area, which strokes nothing.
 * @returns The Line, or null for a key with no series.
 */
export const linePlace = (
  derived: Derived,
  frame: PlotFrame,
  line: LinePart,
  width: number,
  chartId: string,
  kind: "line" | "area" = "line"
): LinePlace | null => {
  const id = JSON.stringify([kind, line.key, line.owner, line.curve, width, chartId]);
  return linePlaces(derived, frame, id, () => {
    const { model, config } = derived;
    const series = seriesOf(model, line.key);
    if (series === undefined) {
      return null;
    }
    const entry = config[line.key];
    const paint = seriesPaintOf(line.key, entry?.color ?? "chart-1", series);
    const path = restingPath(derived, series, frame);
    const topology = topologyOf(path.vertices, entry?.missing ?? "gap");
    const prefix = linePrefix(chartId, line, kind);
    const look: PathLook = {
      frame,
      curve: line.curve,
      topology,
      moving: { current: null },
      clips: { solid: `${prefix}-solid`, marked: `${prefix}-marked` },
      stroke: { width },
    };
    const stride = kind === "area" ? AREA_STRIDE : LINE_STRIDE;
    const rest = pathValues(path.vertices, stride, centerAlong(frame), (value) => valueAt(frame, value));
    const drawn = kind === "area" ? areaPaths(rest, topology, placeOf(look)) : null;
    // Marked by reference, so a props comparison of the same object never walks it.
    const place: LinePlace = Equal.byReferenceUnsafe({
      kind,
      series,
      paint,
      frame,
      prefix,
      topology,
      look,
      rest,
      d:
        kind === "area"
          ? areaTopPath(rest, topology, placeOf(look))
          : linePaths(rest, topology, placeOf(look)).line,
      fill: drawn === null ? null : { area: drawn.area, dots: drawn.dots },
      gradient: pathGradient(paint, frame),
      margins: runMargins(frame),
    });
    return place;
  });
};

/**
 * A series' path over the measured plot, keyed by each slot's own id. A decimated window keeps M4's
 * vertices for each pixel column along the slot axis.
 *
 * @param derived - The chart.
 * @param series - The series.
 * @param frame - The frame it draws in.
 * @param keys - The key each slot renders under, from the commit's update; each slot's id at rest.
 * @returns The path.
 */
export const restingPath = (
  derived: Derived,
  series: SeriesModel,
  frame: PlotFrame,
  keys: readonly string[] = slotIds(derived.model.domain)
): SeriesPath => seriesPathOf(derived.model, series, keys, alongLength(frame));
