"use client";

import type { ReactElement } from "react";

import { PATH_GLOW, plotGlowRegion } from "@elmeragroup/fuse-core/components/chart/chart-glow";
import type { MarkValues } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { hasPathPaint } from "@elmeragroup/fuse-core/components/chart/chart-path-paint";
import { LINE_STRIDE, linePaths } from "@elmeragroup/fuse-core/components/chart/layout/line-path";
import { runMargins } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { placeOf, topologyAt, writePath } from "@elmeragroup/fuse-core/dom/chart/chart-path-draw";
import type { PathLook } from "@elmeragroup/fuse-core/dom/chart/chart-path-draw";

import { useSeriesPart } from "./chart-context";
import { valueGlow } from "./chart-glow-filter";
import { useFirstDraw } from "./chart-motion-mark";
import { PathPaint } from "./chart-path-paint";
import { useRestingLine, useSeriesPath } from "./chart-series-path";
import { sameShallow, useSteady } from "./chart-steady";
import type { ChartCurve, ChartLayerProps } from "./chart-types";

/**
 * Props for `Chart.Line`, a closed part.
 *
 * @public
 */
export type ChartLineProps = ChartLayerProps & {
  /**
   * The series the line draws. An unknown key throws `unknown-key`. A missing reading leaves a gap,
   * and a reading between two gaps draws a dot. Config `missing: "connect"` bridges a gap with a
   * dashed segment instead. The segments that touch an estimated reading and the tail from config
   * `projectedFrom` draw dashed too.
   *
   * A data update moves the line to its new readings, with its dots and markers on it. An update
   * that appends a reading and drops the first slides the line along the axis, one that shares no
   * slot pairs the old and new readings by position, and any other change of slots crossfades.
   * Above 2,000 slots in the window, the line draws the lowest, highest, first and last reading of
   * each pixel column, so every spike stays.
   */
  dataKey: string;
  /**
   * The line's look. `dashed` dashes the whole line, `flowing` runs its
   * dashes along it, which reduced motion stops, and `quiet` draws a thin, faint line for a
   * reference series such as last year.
   */
  variant?: "default" | "dashed" | "flowing" | "quiet";
  /**
   * The d3 curve through the readings.
   * `monotone` stays monotone along the category axis, so it runs along x, and along y under
   * `orientation="horizontal"`. It also stays monotone over unevenly spaced x under
   * `xScale="linear"`. `monotone-y` is d3's `monotoneY`, monotone along screen y in either
   * orientation. `step-after` and `step-before` run each reading across its whole cell under
   * `xScale="band"`, so the last hour of a day keeps its run. Under `xScale="linear"`, `step-after`
   * holds each reading from its x to the next reading's x, and the last reading to the plot's end,
   * as a tariff ladder holds each price from its threshold. `step-before` holds each reading from
   * the x before it. They throw `step-curve-needs-cells` under `"point"`.
   */
  curve?: ChartCurve;
};

/** Draws a line's frame from the loop's numbers: its path, and the dashed twin over its spans. */
function drawLine(group: SVGGElement, look: PathLook | null, values: MarkValues): void {
  if (look === null) return;
  const topology = topologyAt(look.moving.current, look.topology, values.length / LINE_STRIDE);
  const { line, dashed } = linePaths(values, topology, placeOf(look));
  writePath(group, look, line, dashed, "replace");
}

/** The width a line strokes its solid path in, which a consumer's `--chart-stroke` or the look sets. */
function readStroke(group: SVGGElement): number {
  const solid = group.querySelector('[data-part="solid"]');
  return solid === null ? 0 : Number.parseFloat(getComputedStyle(solid).strokeWidth) || 0;
}

/**
 * One series as a line. A missing reading leaves a gap unless the series' config sets
 * `missing: "connect"`, which bridges it with a dashed segment, and a reading between two gaps
 * draws a dot. The segments that touch an estimated reading, and the tail from config
 * `projectedFrom`, draw dashed. On a data update the line tweens to the new readings with the marks
 * on it, slides when the window moves by whole slots, and crossfades when its slots change in
 * another way. A chart draws each series with one Line, and a second Line on the same `dataKey`
 * throws `series-drawn-twice` once it mounts.
 *
 * @public
 */
export function ChartLine({
  dataKey,
  variant = "default",
  curve = "monotone",
  className,
  style,
}: ChartLineProps): ReactElement {
  const { context, layout } = useSeriesPart("Chart.Line", dataKey);
  // An inline style that sets the same values is no change, so the line reads its stroke again
  // only when the variant, the class or the style changes, or the plot resizes.
  const steadyStyle = useSteady(style, sameShallow);
  const { series, seriesIndex, resting, prefix, frame, outgoingRef, markRef, intro, paint } = useSeriesPath(
    "Chart.Line",
    drawLine,
    {
      context,
      layout,
      dataKey,
      curve,
      route: "line",
      stride: LINE_STRIDE,
      // A quiet line strokes 1 px and every other look the default 2 px, until the Line reads its style.
      stroke: {
        guess: variant === "quiet" ? 1 : 2,
        inputs: [variant, className, steadyStyle],
        read: readStroke,
      },
    }
  );
  // React draws the first rest, and the loop draws every frame after it.
  const drawn = useFirstDraw(() =>
    resting === null ? null : linePaths(resting.rest, resting.topology, placeOf(resting.look)).line
  );
  // An active dot rides the line as it rests.
  useRestingLine(
    context.paths,
    seriesIndex,
    "line",
    resting,
    (rest) => linePaths(rest.rest, rest.topology, placeOf(rest.look)).line
  );
  // The layer clips at the slot run's ends, so a sliding path never draws in the leftover.
  const margins = runMargins(frame);
  const glow = valueGlow(paint, prefix, PATH_GLOW);
  return (
    <svg
      {...chartPart("line-series")}
      data-orientation={context.orientation}
      data-variant={variant}
      data-series={seriesIndex}
      data-paint={glow?.paint}
      data-intro={intro}
      aria-hidden="true"
      className={className}
      style={{
        "--chart-series-paint": paint.base,
        "--chart-series": seriesIndex,
        "--_paint-server": hasPathPaint(paint) ? `url(#${prefix}-paint)` : undefined,
        "--_glow": glow?.url,
        "--_run-before": margins.before,
        "--_run-after": margins.after,
        ...style,
      }}>
      {frame === null || series === undefined || drawn === null ? null : (
        <>
          <defs>
            <PathPaint id={`${prefix}-paint`} paint={paint} frame={frame} />
            {glow?.filter(plotGlowRegion(frame.box))}
          </defs>
          <g ref={markRef}>
            <clipPath id={`${prefix}-solid`} data-part="solid-clip" />
            <clipPath id={`${prefix}-marked`} data-part="marked-clip" />
            <path data-slot="chart-line" data-part="solid" data-series={seriesIndex} d={drawn} />
            <path data-slot="chart-line" data-part="marked" data-series={seriesIndex} d="" />
          </g>
          <g ref={outgoingRef} data-part="outgoing" />
        </>
      )}
    </svg>
  );
}

Object.assign(ChartLine, { displayName: "Chart.Line" });
