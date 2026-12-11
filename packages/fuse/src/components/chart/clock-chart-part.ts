"use client";

/**
 * What every clock series part shares: the series a part names, its placement on the Root's loop
 * through the classifier, and the curve each Line registers for an ActiveDot. Core's
 * `clock-chart-part` holds the geometry both renderers draw.
 */
import { useLayoutEffect, useRef } from "react";

import type {
  ChartMotion,
  MarkValues,
  Placement,
} from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { clockDrawingIn } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { ClockDrawing, ClockSeries } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { pairedFrom } from "@elmeragroup/fuse-core/components/chart/clock-chart-part";

import { usePolarContext } from "./chart-polar-context";
import type { PolarContextValue } from "./chart-polar-context";
import type { usePolarCommit } from "./chart-polar-motion";
import { useChartReadout } from "./chart-readout";
import type { ChartCurve } from "./chart-types";

/** What a clock part reads of its Root: the polar context, the drawing and its series, if it exists. */
export type ClockPart = {
  readonly polar: PolarContextValue;
  readonly clock: ClockDrawing;
  readonly series: ClockSeries | undefined;
};

export function useClockSeries(part: string, dataKey: string): ClockPart {
  const polar = usePolarContext(part, ["clock"]);
  const readout = useChartReadout(part);
  readout.assertKey(part, dataKey);
  const clock = clockDrawingIn(polar.model, part);
  return { polar, clock, series: clock.series.find(({ key }) => key === dataKey) };
}

/**
 * Places a series mark for a commit through the classifier: the entrance, an update, or a turn of
 * the dial when the slot count changes, along the route that pairs the old slots with the new. A
 * turn starts from what the mark draws, mid-tween too, so its first frame never jumps. It places
 * only when the dial, the series, the writer's look or the commit changes, so a render that changes
 * none of them, such as the parent's unrelated state, redraws nothing.
 *
 * @param clock - The dial.
 * @param series - The series the mark draws.
 * @param look - What the mark's writer reads beside its numbers.
 * @param mark - The mark's commit classifier, its placement and the numbers it drew last.
 */
export function useClockPlacement<L>(
  clock: ClockDrawing,
  series: ClockSeries | undefined,
  look: L,
  mark: {
    readonly commit: ReturnType<typeof usePolarCommit>;
    readonly place: (target: MarkValues, placement: Placement) => void;
    readonly drawn: () => MarkValues | null;
  }
): void {
  const { commit, place, drawn } = mark;
  const last = useRef<readonly string[] | null>(null);
  useLayoutEffect(() => {
    if (series === undefined) return;
    const previous = last.current;
    last.current = clock.pairs;
    const turns = previous !== null && previous.length !== clock.pairs.length;
    const via = turns
      ? {
          from: pairedFrom({ pairs: previous, values: drawn() ?? series.rest }, clock.pairs),
          to: series.rest,
        }
      : undefined;
    const from = series.rest.slice();
    from[0] = 0;
    place(series.rest, commit(series.index, from, via));
  }, [clock, series, look, commit, place, drawn]);
}

/** Each loop's drawn curves by series and by part, which an ActiveDot follows between slots. */
const curves = new WeakMap<ChartMotion, Map<string, Map<"line" | "area", ChartCurve>>>();

/**
 * Records the curve a Line or an Area draws its series in, for as long as it is mounted.
 *
 * @param motion - The Root's loop.
 * @param key - The series.
 * @param curve - The curve it draws.
 * @param part - Which part draws it.
 */
export function useSeriesCurve(
  motion: ChartMotion,
  key: string,
  curve: ChartCurve,
  part: "line" | "area"
): void {
  useLayoutEffect(() => {
    const byKey = curves.get(motion) ?? new Map<string, Map<"line" | "area", ChartCurve>>();
    curves.set(motion, byKey);
    const byPart = byKey.get(key) ?? new Map<"line" | "area", ChartCurve>();
    byKey.set(key, byPart);
    byPart.set(part, curve);
    return () => {
      if (byPart.get(part) === curve) byPart.delete(part);
    };
  }, [motion, key, curve, part]);
}

/**
 * The curve a series' ActiveDot follows: its Line's, else its Area's top edge, or null for a series
 * drawn only as Columns or Dots.
 *
 * @param motion - The Root's loop.
 * @param key - The series.
 * @returns The curve, or null.
 */
export function seriesCurve(motion: ChartMotion, key: string): ChartCurve | null {
  const byPart = curves.get(motion)?.get(key);
  return byPart?.get("line") ?? byPart?.get("area") ?? null;
}
