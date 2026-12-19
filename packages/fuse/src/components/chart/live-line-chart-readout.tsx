"use client";

import { useRef } from "react";
import type { ReactElement } from "react";

import { tooltipPopupClass } from "@elmeragroup/fuse-core/components/chart/chart-tooltip-popup";
import { indexAt } from "@elmeragroup/fuse-core/components/chart/layout/live-window";
import {
  liveName,
  liveTimeText,
  liveValueText,
} from "@elmeragroup/fuse-core/components/chart/live-line-chart-text";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import {
  drawLiveCrosshair,
  drawLiveTooltip,
  liveTooltipRoom,
} from "@elmeragroup/fuse-core/dom/chart/live-line-draw";

import { useTooltipOpenedBy } from "./chart-tooltip-popup";
import type { ChartLayerProps } from "./chart-types";
import {
  useLiveActive,
  useLiveFrame,
  useLivePlot,
  useLiveRoot,
  useShownFeed,
} from "./live-line-chart-context";

/**
 * Props for `LiveLineChart.Crosshair`, a closed part.
 *
 * @public
 */
export type LiveLineChartCrosshairProps = ChartLayerProps;

/**
 * Props for `LiveLineChart.Tooltip`, a closed part.
 *
 * @public
 */
export type LiveLineChartTooltipProps = ChartLayerProps & {
  /** The popup's surface. `"frosted"` lets the plot show through. */
  variant?: "default" | "frosted";
};

/**
 * A vertical line across the plot and a ring on the line. Under a pointer the line stands at the
 * pointer's x and the ring follows the line there as the window scrolls under it, with no ring past
 * either end of the line, and a key puts both on the reading it steps to. Neither glides. They
 * move with the pointer, and a key step lands at once.
 *
 * @public
 */
export function LiveLineChartCrosshair({ className, style }: LiveLineChartCrosshairProps): ReactElement {
  const context = useLiveRoot("LiveLineChart.Crosshair");
  const plot = useLivePlot(context);
  const group = useRef<SVGGElement>(null);
  const rule = useRef<SVGLineElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  useLiveFrame(
    context,
    plot,
    (frame, geometry) => {
      if (group.current === null || rule.current === null || ring.current === null) return;
      drawLiveCrosshair(
        { group: group.current, rule: rule.current, ring: ring.current },
        frame,
        geometry,
        context.store
      );
    },
    "readout"
  );
  return (
    <svg data-slot="live-line-chart-crosshair" aria-hidden="true" className={className} style={style}>
      {plot === null ? null : (
        <g ref={group} data-hidden="">
          <line ref={rule} data-slot="live-line-chart-crosshair-rule" x1={0} x2={0} y1={0} />
          <circle ref={ring} data-slot="chart-dot" r={4} />
        </g>
      )}
    </svg>
  );
}

/**
 * The active reading's time and value in a popup at the top of the plot, above the crosshair, which
 * moves with it in the same frame and stays inside the plot at either edge. A pointer opens it with
 * a fade and a zoom from the crosshair, and a key opens it at once. It is hidden from screen
 * readers, which read the same reading from the plot's option.
 *
 * @public
 */
export function LiveLineChartTooltip({
  variant = "default",
  className,
  style,
}: LiveLineChartTooltipProps): ReactElement {
  const context = useLiveRoot("LiveLineChart.Tooltip");
  const plot = useLivePlot(context);
  const active = useLiveActive(context);
  const popup = useRef<HTMLDivElement>(null);
  useLiveFrame(
    context,
    plot,
    (frame, geometry) => {
      const node = popup.current;
      if (node !== null) drawLiveTooltip(node, frame, geometry, context.store, () => liveTooltipRoom(node));
    },
    "readout"
  );
  const { text } = context;
  const { points } = useShownFeed(context);
  const point = active === null ? undefined : points[indexAt(points, active.time)];
  const open = point !== undefined && plot !== null;
  // A key opens the popup at once, with no entrance, and a pointer opens it with a fade and a zoom.
  const openedBy = useTooltipOpenedBy(open, active?.source ?? null);
  return (
    <div data-slot="live-line-chart-tooltip" aria-hidden="true">
      {point === undefined || plot === null ? null : (
        <div
          ref={popup}
          {...chartPart("tooltip")}
          data-variant={variant}
          // A pointer opens it the way an anchored popup below its anchor opens, fading in and dropping
          // into place on `data-open`. A key opens it at once, because keyboard actions never animate.
          data-open=""
          data-side="bottom"
          className={tooltipPopupClass(variant, openedBy === "keyboard" ? "none" : "entrance", className)}
          style={style}>
          <div {...chartPart("tooltip-label")}>{liveTimeText(text, point.time, "full").text}</div>
          <div data-slot="chart-tooltip-items">
            <div data-slot="chart-tooltip-item">
              <span>{liveName(text)}</span>
              <span data-slot="chart-tooltip-value">{liveValueText(text, point.value, "full").text}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

Object.assign(LiveLineChartCrosshair, { displayName: "LiveLineChart.Crosshair" });
Object.assign(LiveLineChartTooltip, { displayName: "LiveLineChart.Tooltip" });
