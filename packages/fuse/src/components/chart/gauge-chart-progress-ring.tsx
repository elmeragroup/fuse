"use client";

/**
 * A gauge's progress ring: a thin ring at the rim, inside a Zone band, whose value portion draws in
 * full and whose remainder stays dimmed. The value portion is a sector of the ring's band, which
 * the Root's frame stretches to the offset the loop shows in every frame, ending on the same
 * radial line as the fill and the needle.
 */
import { useRef } from "react";
import type { ReactElement } from "react";

import { GAUGE_RING } from "@elmeragroup/fuse-core/components/chart/gauge-marks";
import type { GaugeGeometry } from "@elmeragroup/fuse-core/components/chart/gauge-model";
import { bandPath } from "@elmeragroup/fuse-core/components/chart/layout/gauge";
import { viewBoxOf } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { ringDrawing } from "@elmeragroup/fuse-core/dom/chart/gauge-drawings";
import type { GaugeDrawing } from "@elmeragroup/fuse-core/dom/chart/gauge-drawings";

import { useGaugeContext } from "./chart-gauge-context";
import type { ChartGaugeRole, ChartLayerProps } from "./chart-types";
import { useGaugePainter } from "./gauge-chart-painter";

/**
 * Props for `GaugeChart.ProgressRing`, a closed part.
 *
 * @public
 */
export type GaugeChartProgressRingProps = ChartLayerProps & {
  /**
   * The ring's color role. The ring draws the reading as a thin ring outside the track, its
   * remainder dimmed. With `startAngle={0}` and `endAngle={360}` on Root the ring closes.
   */
  color?: ChartGaugeRole;
};

/** The ring's drawing on the frame: the whole band, and the value's band to the offset. */
const drawRing = (group: SVGGElement, { sweep }: GaugeGeometry): GaugeDrawing => ringDrawing(group, sweep);

/**
 * A thin ring at the rim: the reading's share of the sweep in full color over the whole sweep
 * dimmed, its ends rounded inside the reading's angle, and at least one device pixel of arc for any
 * value above `min`. It sits outside the track and inside a `Zone` band, and the dial makes room for
 * it at the rim, so a gauge may also draw it alone, without a Track or a Fill. It sweeps with the
 * fill in every frame.
 *
 * @public
 */
export function GaugeChartProgressRing({
  color = "chart-1",
  className,
  style,
}: GaugeChartProgressRingProps): ReactElement {
  const gauge = useGaugeContext("GaugeChart.ProgressRing");
  const { geometry } = gauge.model;
  const { sweep, box } = geometry;
  const group = useRef<SVGGElement>(null);
  const rest = useGaugePainter(gauge, group, geometry, drawRing);
  return (
    <svg
      data-slot="gauge-chart-progress-ring"
      data-polar-layer=""
      aria-hidden="true"
      focusable="false"
      viewBox={viewBoxOf(box)}
      className={className}
      style={{ "--_paint": `var(--${color})`, ...style }}>
      <g ref={group} data-part="gauge-dial">
        <path data-part="rest" d={bandPath(sweep.width, GAUGE_RING, sweep, null)} />
        <path data-part="value" data-polar-mark="" d={bandPath(rest, GAUGE_RING, sweep, null)} />
      </g>
    </svg>
  );
}

Object.assign(GaugeChartProgressRing, { displayName: "GaugeChart.ProgressRing" });
