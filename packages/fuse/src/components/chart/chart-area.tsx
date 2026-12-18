"use client";

import type { ReactElement } from "react";

import { PATH_GLOW, plotGlowRegion } from "@elmeragroup/fuse-core/components/chart/chart-glow";
import type { MarkValues } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { hasPathPaint } from "@elmeragroup/fuse-core/components/chart/chart-path-paint";
import { areaRamp } from "@elmeragroup/fuse-core/components/chart/layout/area-ramp";
import { ChartCompositionError } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import {
  AREA_STRIDE,
  areaPaths,
  areaTopPath,
} from "@elmeragroup/fuse-core/components/chart/layout/line-path";
import { runMargins } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import type { PlotFrame } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { placeOf, topologyAt, writePath } from "@elmeragroup/fuse-core/dom/chart/chart-path-draw";
import type { PathLook } from "@elmeragroup/fuse-core/dom/chart/chart-path-draw";

import { useSeriesPart } from "./chart-context";
import { valueGlow } from "./chart-glow-filter";
import { useFirstDraw } from "./chart-motion-mark";
import { PathPaint } from "./chart-path-paint";
import { useRestingLine, useSeriesPath } from "./chart-series-path";
import type { ChartCurve, ChartLayerProps } from "./chart-types";

/**
 * Props for `Chart.Area`, a closed part.
 *
 * @public
 */
export type ChartAreaProps = ChartLayerProps & {
  /**
   * The series the area draws. An unknown key throws `unknown-key`. The area fills from 0, so it
   * throws `baseline-required` under `yBaseline="none"`. It draws the fill only, and a `Line` on the
   * same key draws its edge. The spans of estimated, bridged and projected readings fill hatched.
   */
  dataKey: string;
  /**
   * The fill's look. "gradient" fades from the value toward the baseline, and "gradient-reverse"
   * fades the other way. "solid" fills at `--chart-area-opacity`, and "dotted",
   * "lines" and "hatched" fill with a texture of the series color.
   */
  variant?: "gradient" | "gradient-reverse" | "solid" | "dotted" | "lines" | "hatched";
  /**
   * The d3 curve along the area's edge.
   * "monotone" stays monotone along the category axis, so it runs along x, and along y under
   * `orientation="horizontal"`. "monotone-y" is d3's monotoneY, monotone along screen y in either
   * orientation. "step-after" and "step-before" follow `Line`'s `curve`. Under `xScale="band"` they
   * run each reading across its whole cell, so the last hour of a day keeps its run, and under
   * `xScale="linear"` they run from x to x. They throw `step-curve-needs-cells` under "point".
   */
  curve?: ChartCurve;
};

/** Draws an area's frame from the loop's numbers: its fill, and the hatched twin over its spans. */
function drawArea(group: SVGGElement, look: PathLook | null, values: MarkValues): void {
  if (look === null) return;
  const topology = topologyAt(look.moving.current, look.topology, values.length / AREA_STRIDE);
  const { area, dots, hatched } = areaPaths(values, topology, placeOf(look));
  writePath(group, look, area, hatched, "overlay", dots);
}

/**
 * The paint servers of an area's looks. Each look is a mask over the series paint: a ramp along the
 * value axis for the gradients, split at the zero line, and a texture for the patterned fills and
 * for the hatched twin that marks estimated, bridged and projected spans.
 */
function AreaMasks({
  prefix,
  frame,
  variant,
}: {
  readonly prefix: string;
  readonly frame: PlotFrame;
  readonly variant: NonNullable<ChartAreaProps["variant"]>;
}): ReactElement {
  const { width, height } = frame.box;
  const look = variant === "gradient" || variant === "gradient-reverse" ? "ramp" : variant;
  const ramp = look === "ramp" ? areaRamp(frame) : null;
  const mask = (id: string, fill: string): ReactElement => (
    <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}>
      <rect width={width} height={height} fill={fill} />
    </mask>
  );
  return (
    <>
      {ramp === null ? null : (
        <linearGradient
          id={`${prefix}-ramp`}
          gradientUnits="userSpaceOnUse"
          x1={ramp.x1}
          y1={ramp.y1}
          x2={ramp.x2}
          y2={ramp.y2}>
          {ramp.stops.map(({ offset, part }, index) => (
            // Each render writes every stop's offset and part, so its position keys it.
            <stop key={index} offset={offset} data-part={part} />
          ))}
        </linearGradient>
      )}
      {look === "dotted" ? (
        <pattern id={`${prefix}-texture`} width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1" />
        </pattern>
      ) : null}
      {look === "lines" ? (
        <pattern
          id={`${prefix}-texture`}
          width="5"
          height="5"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)">
          <rect width="1" height="5" />
        </pattern>
      ) : null}
      <pattern
        id={`${prefix}-hatch`}
        width="6"
        height="6"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)">
        <rect width="3" height="6" />
      </pattern>
      {look === "hatched" ? (
        // A hatched fill already draws the hatch, so its marked spans hatch at half the period.
        <pattern
          id={`${prefix}-hatch-dense`}
          width="3"
          height="3"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)">
          <rect width="1.5" height="3" />
        </pattern>
      ) : null}
      {look === "solid"
        ? null
        : mask(
            `${prefix}-look`,
            look === "ramp"
              ? `url(#${prefix}-ramp)`
              : `url(#${prefix}-${look === "hatched" ? "hatch" : "texture"})`
          )}
      {mask(`${prefix}-marks`, `url(#${prefix}-${look === "hatched" ? "hatch-dense" : "hatch"})`)}
    </>
  );
}

/**
 * One series as a filled area down to the baseline, which is 0 in every layout an Area sits in.
 * Series that share a `stack` id stack, each filling from the series below it. The area draws its
 * fill only, so a Line on the same key draws its edge. The spans of estimated readings, of a
 * bridge under `missing: "connect"` and of the projected tail draw hatched over the fill. It moves
 * on a data update as `Chart.Line` does. A chart draws each series with one Area, and a second Area
 * on the same `dataKey` throws `series-drawn-twice` once it mounts.
 *
 * @public
 */
export function ChartArea({
  dataKey,
  variant = "gradient",
  curve = "monotone",
  className,
  style,
}: ChartAreaProps): ReactElement {
  const { context, layout } = useSeriesPart("Chart.Area", dataKey);
  if (layout.baseline === "none") {
    throw new ChartCompositionError(
      "Chart.Area",
      "baseline-required",
      'draws in a layout with yBaseline="none", but an area encodes its value as the filled height from 0. Keep the zero baseline, or draw a Chart.Line alone.'
    );
  }
  const { series, seriesIndex, resting, prefix, frame, outgoingRef, markRef, intro, paint } = useSeriesPath(
    "Chart.Area",
    drawArea,
    {
      context,
      layout,
      dataKey,
      curve,
      route: "area",
      stride: AREA_STRIDE,
    }
  );
  // React draws the first rest, and the loop draws every frame after it.
  const drawn = useFirstDraw(() =>
    resting === null ? null : areaPaths(resting.rest, resting.topology, placeOf(resting.look))
  );
  // An active dot follows the area's top edge while the area rests.
  useRestingLine(context.paths, seriesIndex, "area", resting, (rest) =>
    areaTopPath(rest.rest, rest.topology, placeOf(rest.look))
  );
  // The layer clips at the slot run's ends, so a sliding path never draws in the leftover.
  const margins = runMargins(frame);
  const glow = valueGlow(paint, prefix, PATH_GLOW);
  return (
    <svg
      {...chartPart("area-series")}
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
            <AreaMasks prefix={prefix} frame={frame} variant={variant} />
          </defs>
          <g ref={markRef}>
            <clipPath id={`${prefix}-solid`} data-part="solid-clip" />
            <clipPath id={`${prefix}-marked`} data-part="marked-clip" />
            <path
              data-slot="chart-area"
              data-part="solid"
              data-series={seriesIndex}
              mask={variant === "solid" ? undefined : `url(#${prefix}-look)`}
              d={drawn.area}
            />
            <path
              data-slot="chart-area"
              data-part="marked"
              data-series={seriesIndex}
              mask={`url(#${prefix}-marks)`}
              d=""
            />
            {/* A lone reading draws a dot, dashed where its reading is estimated. */}
            <path data-slot="chart-area" data-part="dot" data-series={seriesIndex} d={drawn.dots} />
            <path data-slot="chart-area" data-part="dot-marked" data-series={seriesIndex} d="" />
          </g>
          <g ref={outgoingRef} data-part="outgoing" />
        </>
      )}
    </svg>
  );
}

Object.assign(ChartArea, { displayName: "Chart.Area" });
