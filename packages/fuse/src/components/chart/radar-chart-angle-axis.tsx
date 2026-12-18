"use client";

/**
 * The radar's AngleAxis, a label per spoke past the rim, centered on its spoke 6 px out and thinned
 * by a stride that divides the spoke count. The first paint draws it at rest, and only a chart
 * nothing painted before fades its labels in as the entrance starts.
 */
import type { ReactElement } from "react";

import { radarDrawingIn } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { labelWidth } from "@elmeragroup/fuse-core/components/chart/layout/label-width";
import { boxPercent, polarPoint } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import {
  rayLabelMaxWidth,
  rayLabelOffset,
  spokeLabelsRoom,
} from "@elmeragroup/fuse-core/components/chart/layout/polar-labels";
import { spokeAngle } from "@elmeragroup/fuse-core/components/chart/layout/radar";
import { spokeLabelFit } from "@elmeragroup/fuse-core/components/chart/radar-chart-dial";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { useLabelWidths } from "./chart-label-widths";
import { usePolarContext } from "./chart-polar-context";
import type { ChartLayerProps } from "./chart-types";

/**
 * Props for `RadarChart.AngleAxis`, a closed part.
 *
 * @public
 */
export type RadarChartAngleAxisProps = ChartLayerProps;

/**
 * The spoke labels, one per row, each centered on its spoke past the rim, its nearest edge 6 px out.
 * They never rotate, and they take the frame's gutter beside the dial.
 *
 * @public
 */
export function RadarChartAngleAxis({ className, style }: RadarChartAngleAxisProps): ReactElement {
  const { model, box } = usePolarContext("RadarChart.AngleAxis", ["radar"]);
  const radar = radarDrawingIn(model, "RadarChart.AngleAxis");
  const shown = spokeLabelFit(radar);
  const measured = useLabelWidths();
  // The labels ask the frame for the gutter their widest on the nominal dial needs.
  const room = spokeLabelsRoom(radar.labels, shown);
  return (
    <div
      ref={measured}
      data-slot="radar-chart-angle-axis"
      data-polar-layer=""
      data-outside=""
      data-room={room}
      aria-hidden="true"
      className={className}
      style={style}>
      {radar.labels.map((label, index) => {
        const angle = spokeAngle(index, radar.count);
        const rim = polarPoint(angle, 1);
        const [left, top] = boxPercent(box, rim.x, rim.y);
        const offset = rayLabelOffset(angle, labelWidth(label.text), "outside");
        const min = shown[index] ?? "none";
        return (
          <span
            key={index}
            {...chartPart("radar-angle-label")}
            data-min={min === "always" || min === "none" ? undefined : min}
            data-hidden={min === "none" ? "" : undefined}
            style={{
              "--_x": `calc(${left} + ${offset.x})`,
              "--_y": `calc(${top} + ${offset.y})`,
              "--_align-x": "-50%",
              "--_align-y": "-50%",
              "--_max-w": rayLabelMaxWidth(angle),
              "--chart-slot": index,
            }}>
            {label.text}
          </span>
        );
      })}
    </div>
  );
}

Object.assign(RadarChartAngleAxis, { displayName: "RadarChart.AngleAxis" });
