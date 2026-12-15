"use client";

/**
 * A gauge's zone: a band at the rim that marks a value range, such as the step above the capacity
 * limit, in a color role. The dial makes room for the band at the rim, so the track scales in to
 * sit inside it.
 */
import type { ReactElement } from "react";

import { GAUGE_ZONE_CORNER } from "@elmeragroup/fuse-core/components/chart/gauge-marks";
import { arcPath } from "@elmeragroup/fuse-core/components/chart/layout/arc-path";
import { GAUGE_RADII, gaugeAngle, rangeOffsets } from "@elmeragroup/fuse-core/components/chart/layout/gauge";
import { viewBoxOf } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";

import { useGaugeContext } from "./chart-gauge-context";
import type { ChartGaugeRole, ChartLayerProps } from "./chart-types";

/**
 * Props for `GaugeChart.Zone`, a closed part.
 *
 * @public
 */
export type GaugeChartZoneProps = ChartLayerProps & {
  /**
   * Where the range starts, in the domain's unit. A Zone draws at the rim, and the track scales in
   * to make room for it.
   */
  from: number;
  /** Where the range ends, in the domain's unit. */
  to: number;
  /** The band's color role, such as `chart-sentiment-negative` for the step above a limit. */
  color: ChartGaugeRole;
};

/**
 * A band at the rim over a value range, in a color role. Repeat it for several ranges: each draws
 * its own band, and a later zone paints over an earlier one where they overlap. The range clamps to
 * the domain, and a range wholly outside it draws nothing. The band sits outside the track and
 * inside an outside `Ruler`, and the dial makes room for it at the rim.
 *
 * @public
 */
export function GaugeChartZone({ from, to, color, className, style }: GaugeChartZoneProps): ReactElement {
  const { domain, sweep, box } = useGaugeContext("GaugeChart.Zone").model.geometry;
  const range = rangeOffsets(domain, sweep, from, to);
  const start = range === null ? null : gaugeAngle(sweep, range.start);
  const end = range === null ? null : gaugeAngle(sweep, range.end);
  return (
    <svg
      data-slot="gauge-chart-zone"
      data-polar-layer=""
      aria-hidden="true"
      focusable="false"
      viewBox={viewBoxOf(box)}
      className={className}
      style={{ "--_paint": `var(--${color})`, ...style }}>
      <g data-part="gauge-dial">
        {start === null || end === null ? null : (
          <path
            data-slot="gauge-chart-zone-band"
            d={arcPath({
              innerRadius: GAUGE_RADII.zoneInner,
              outerRadius: 1,
              startAngle: Math.min(start, end),
              endAngle: Math.max(start, end),
              cornerRadius: GAUGE_ZONE_CORNER,
            })}
          />
        )}
      </g>
    </svg>
  );
}

Object.assign(GaugeChartZone, { displayName: "GaugeChart.Zone" });
