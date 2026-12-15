"use client";

/**
 * A gauge's sector: the wedge from the sweep's start to the reading, inside the track. It is an
 * HTML layer whose CSS gradients draw the wedge, so the conic look can brighten toward the leading
 * edge, which SVG has no gradient for. The Root's frame writes the wedge's start and span onto it in
 * every frame, and the stylesheet draws it from them.
 */
import { useRef } from "react";
import type { ReactElement } from "react";

import { sectorWedge } from "@elmeragroup/fuse-core/components/chart/gauge-marks";
import type { GaugeGeometry } from "@elmeragroup/fuse-core/components/chart/gauge-model";
import { GAUGE_RADII } from "@elmeragroup/fuse-core/components/chart/layout/gauge";
import { boxPercent } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { sectorDrawing } from "@elmeragroup/fuse-core/dom/chart/gauge-drawings";
import type { GaugeDrawing } from "@elmeragroup/fuse-core/dom/chart/gauge-drawings";

import { useGaugeContext } from "./chart-gauge-context";
import type { ChartGaugeRole, ChartLayerProps } from "./chart-types";
import { useGaugePainter } from "./gauge-chart-painter";

/**
 * Props for `GaugeChart.Sector`, a closed part.
 *
 * @public
 */
export type GaugeChartSectorProps = ChartLayerProps & {
  /** The sector's color role. */
  color?: ChartGaugeRole;
  /**
   * The wedge's look. `conic` brightens toward the reading's edge, `radial` brightens toward the
   * rim, and `flat` paints one tint.
   */
  variant?: "conic" | "radial" | "flat";
};

/** The sector's drawing on the frame: the wedge to the offset. */
const drawSector = (layer: HTMLDivElement, { sweep }: GaugeGeometry): GaugeDrawing =>
  sectorDrawing(layer, sweep);

/**
 * The wedge from the sweep's start to the reading, from outside the center's text out to just
 * inside the notches, in a tint of its color role. `conic` brightens along the sweep toward the
 * reading, `radial` toward the rim, and `flat` is one tint. It sweeps with the fill in every frame,
 * so a gauge may draw it alone.
 *
 * @public
 */
export function GaugeChartSector({
  color = "chart-1",
  variant = "conic",
  className,
  style,
}: GaugeChartSectorProps): ReactElement {
  const gauge = useGaugeContext("GaugeChart.Sector");
  const { geometry } = gauge.model;
  const { sweep, box } = geometry;
  const node = useRef<HTMLDivElement>(null);
  const first = sectorWedge(sweep, useGaugePainter(gauge, node, geometry, drawSector));
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  const [cx, cy] = boxPercent(box, 0, 0);
  return (
    <div
      ref={node}
      data-slot="gauge-chart-sector"
      data-variant={variant}
      data-direction={sweep.direction === 1 ? "clockwise" : "counter-clockwise"}
      data-polar-layer=""
      data-polar-mark=""
      aria-hidden="true"
      className={className}
      style={{
        "--_paint": `var(--${color})`,
        // The dial's center and the sector's radius, as shares of the box.
        "--_cx": cx,
        "--_cy": cy,
        "--_rx": GAUGE_RADII.sector / width,
        "--_ry": GAUGE_RADII.sector / height,
        // The hole the wedge leaves round the center, as a share of its reach.
        "--_hole": GAUGE_RADII.sectorInner / GAUGE_RADII.sector,
        "--_sector-from": first.from,
        "--_sector-span": first.span,
        ...style,
      }}
    />
  );
}

Object.assign(GaugeChartSector, { displayName: "GaugeChart.Sector" });
