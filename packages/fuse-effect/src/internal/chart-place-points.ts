// Where a series' point marks rest: Dots on every vertex its path draws, and a Marker on the slots
// its `at` selects. The view draws them there and `DrawPlot` attaches them to what they sit on, so
// both read one object per chart, frame and part.
import { restingPoint } from "@elmeragroup/fuse-core/components/chart/chart-attached";
import { datumSlots } from "@elmeragroup/fuse-core/components/chart/chart-datum";
import { readingPaint, seriesPaintOf } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import type { SeriesPaint } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import type { ChartDatum } from "@elmeragroup/fuse-core/components/chart/chart-types";
import type { SeriesModel } from "@elmeragroup/fuse-core/components/chart/layout/cartesian-model";
import type { PlotFrame } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { alongLength } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { seriesOf } from "@elmeragroup/fuse-core/components/chart/layout/series-of";
import { seriesPathOf } from "@elmeragroup/fuse-core/components/chart/layout/series-path";
import { slotIds } from "@elmeragroup/fuse-core/components/chart/layout/slot-keys";

import type { Derived } from "./chart-derive";
import { createFrameKept } from "./chart-kept";

/** One point mark at rest: its key, its domain slot, its place and value, and its reading's paint. */
export type RestingPoint = {
  readonly key: string;
  readonly slot: number;
  readonly point: readonly [number, number];
  readonly paint: string | undefined;
};

/** A series' point marks at rest, in the order their numbers run. */
export type PointsPlace = {
  readonly series: SeriesModel;
  readonly paint: SeriesPaint;
  readonly frame: PlotFrame;
  readonly points: readonly RestingPoint[];
  /** The resting numbers, a place and a value per point. */
  readonly rest: readonly number[];
  readonly slots: readonly number[];
};

const kept = new WeakMap<Derived, WeakMap<PlotFrame, Map<string, PointsPlace | null>>>();

/** The place kept for one chart, frame and id, made once. */
const keep = createFrameKept(kept);

/** The place of the points at some resting slots of a series. */
const pointsAt = (
  derived: Derived,
  frame: PlotFrame,
  dataKey: string,
  marks: (series: SeriesModel) => readonly { readonly key: string; readonly slot: number }[]
): PointsPlace | null => {
  const { model, config } = derived;
  const series = seriesOf(model, dataKey);
  if (series === undefined) return null;
  const paint = seriesPaintOf(dataKey, config[dataKey]?.color ?? "chart-1", series);
  const points = marks(series).flatMap(({ key, slot }): RestingPoint[] => {
    const point = restingPoint(model.window, frame, series, slot);
    return point === null ? [] : [{ key, slot, point, paint: readingPaint(paint, series.readings[slot]) }];
  });
  return {
    series,
    paint,
    frame,
    points,
    rest: points.flatMap(({ point }) => [...point]),
    slots: points.map(({ slot }) => slot),
  };
};

/**
 * Dots on every reading of one series, on the vertices its path draws, decimated alike, as React
 * Fuse's Dots lay them out.
 *
 * @param derived - The chart.
 * @param frame - The layout's frame.
 * @param dataKey - The series.
 * @returns The dots, or null for a key with no series.
 */
export const dotsPlace = (derived: Derived, frame: PlotFrame, dataKey: string): PointsPlace | null =>
  keep(derived, frame, `dots ${dataKey}`, () =>
    pointsAt(derived, frame, dataKey, (series) => {
      const path = seriesPathOf(derived.model, series, slotIds(derived.model.domain), alongLength(frame));
      return path.vertices.flatMap((vertex, index) =>
        vertex.state === "reading"
          ? [{ key: path.keys[index] ?? String(vertex.slot), slot: vertex.slot }]
          : []
      );
    })
  );

/**
 * A Marker's dots on the slots `at` selects where the series has a reading, as React Fuse's Marker
 * lays them out.
 *
 * @param derived - The chart.
 * @param frame - The layout's frame.
 * @param dataKey - The series.
 * @param at - The slots to mark.
 * @returns The marker's dots, or null for a key with no series.
 * @throws {ChartDataError} `x-type-mismatch` for an x string on a time axis.
 */
export const markerPlace = (
  derived: Derived,
  frame: PlotFrame,
  dataKey: string,
  at: ChartDatum
): PointsPlace | null =>
  keep(derived, frame, markerId(dataKey, JSON.stringify(at)), () =>
    pointsAt(derived, frame, dataKey, (series) => {
      const values = series.readings.map((reading) => (reading.kind === "reading" ? reading.value : null));
      // A marker sits on a reading, so "now" or an x picks a slot only where the series has one.
      return datumSlots({ model: derived.model, now: derived.now }, "Chart.Marker", series, at, values)
        .filter((slot) => series.readings[slot]?.kind === "reading")
        .map((slot) => ({ key: String(slot), slot }));
    })
  );

/** A Marker's id among the places kept for one chart and frame. */
const markerId = (dataKey: string, at: string) => `marker ${dataKey} ${at}`;

/**
 * The place the view laid out for a Marker in this chart and frame, found by its `at` as JSON, so
 * `DrawPlot` reads the `at` the consumer passed, a `Date` included, and not its JSON.
 *
 * @param derived - The chart.
 * @param frame - The layout's frame.
 * @param dataKey - The series.
 * @param at - The Marker's `at`, as JSON.
 * @returns The place, or null where the view laid out none.
 */
export const drawnMarkerPlace = (
  derived: Derived,
  frame: PlotFrame,
  dataKey: string,
  at: string
): PointsPlace | null => kept.get(derived)?.get(frame)?.get(markerId(dataKey, at)) ?? null;
