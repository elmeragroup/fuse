"use client";

/**
 * A gauge's needle: a pointer that floats inside the track, clear of the center's text, and turns
 * to the offset the Root's loop shows in every frame, so it follows the same sweep as the fill.
 */
import { useRef } from "react";
import type { ReactElement } from "react";

import { GAUGE_NEEDLE, needleTurn } from "@elmeragroup/fuse-core/components/chart/gauge-marks";
import type { GaugeGeometry } from "@elmeragroup/fuse-core/components/chart/gauge-model";
import { viewBoxOf } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { needleDrawing } from "@elmeragroup/fuse-core/dom/chart/gauge-drawings";
import type { GaugeDrawing } from "@elmeragroup/fuse-core/dom/chart/gauge-drawings";

import { useGaugeContext } from "./chart-gauge-context";
import type { ChartLayerProps } from "./chart-types";
import { useGaugePainter } from "./gauge-chart-painter";

/**
 * Props for `GaugeChart.Needle`, a closed part.
 *
 * @public
 */
export type GaugeChartNeedleProps = ChartLayerProps & {
  /** The needle's shape, a `line` with round ends or a slim `triangle`. */
  variant?: "line" | "triangle";
};

/** The needle's drawing on the frame: its hand turned to the offset. */
const drawNeedle = (hand: SVGGElement, { sweep }: GaugeGeometry): GaugeDrawing => needleDrawing(hand, sweep);

/**
 * The needle, in the foreground role. It floats from inside the track toward the center, clear of
 * the center's text, and turns with the fill in every frame of the entrance and of an update. A
 * reading past either end rests on that end. It hides while the chart has no reading.
 *
 * @public
 */
export function GaugeChartNeedle({
  variant = "line",
  className,
  style,
}: GaugeChartNeedleProps): ReactElement {
  const gauge = useGaugeContext("GaugeChart.Needle");
  const { geometry } = gauge.model;
  const { sweep, box } = geometry;
  const hand = useRef<SVGGElement>(null);
  const rest = useGaugePainter(gauge, hand, geometry, drawNeedle);
  return (
    <svg
      data-slot="gauge-chart-needle"
      data-variant={variant}
      data-polar-layer=""
      data-polar-mark=""
      aria-hidden="true"
      focusable="false"
      viewBox={viewBoxOf(box)}
      className={className}
      style={style}>
      <g data-part="gauge-dial">
        <g ref={hand} data-part="hand" transform={needleTurn(sweep, rest)}>
          {variant === "line" ? (
            <line x1="0" y1={GAUGE_NEEDLE.base} x2="0" y2={GAUGE_NEEDLE.tip} />
          ) : (
            <polygon points={GAUGE_NEEDLE.points} />
          )}
        </g>
      </g>
    </svg>
  );
}

Object.assign(GaugeChartNeedle, { displayName: "GaugeChart.Needle" });
