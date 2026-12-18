"use client";

/**
 * One label per slice. A label is HTML in the cell, placed in percentages of the
 * sweep's box, so the server's markup holds at any width. An inside label sits at d3's centroid
 * when its slice's role has an on-color role and its box fits the slice, and every other label
 * sits outside with a leader from the rim, its elbow 8 % past it and a run sideways. Outside labels
 * on one side move apart by their own heights within the plot's height. When labels do not fit,
 * those of the smallest slices hide first, and a label taller than the room beside the dial hides,
 * as does one that cannot stay within the chart's width. The server sizes each box from the label
 * width table, and the client places the labels again from their measured boxes whenever the pie or
 * the cell changes, with no React commit. As the slices tween, each label follows the angles its
 * slice draws in that frame, which the pie's frame reports, from the boxes measured last. A label
 * keeps the side, inside or outside, its slice takes at rest, and hides while its slice draws no
 * arc. Outside labels ask the frame for a gutter beside the dial.
 */
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { pieDrawingIn } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { boxPercent, viewBoxOf } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import {
  nominalPieLabels,
  pieLabelCrowded,
  pieLeaderPoints,
} from "@elmeragroup/fuse-core/components/chart/pie-chart-labels";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { pieFrameOf } from "@elmeragroup/fuse-core/dom/chart/chart-pie-frame";
import { bindPieLabels } from "@elmeragroup/fuse-core/dom/chart/pie-chart-labels";

import { useLocale } from "../../intl/locale-context";
import { ChartLegendShare } from "./chart-legend";
import { usePolarContext } from "./chart-polar-context";
import { ChartRowContext } from "./chart-scope-contexts";
import { ChartSeriesLabel } from "./chart-series";
import type { ChartLayerProps } from "./chart-types";

/**
 * Props for `PieChart.Labels`, a closed part.
 *
 * @public
 */
export type PieChartLabelsProps = ChartLayerProps & {
  /**
   * Where each label sits. `"outside"` draws a leader from the rim and takes a gutter beside the dial.
   * An inside label draws outside its slice when the slice's role has no on-color role, such as a
   * sequential step, or when its box does not fit the slice. Outside labels that do not fit beside
   * the dial hide, those of the smallest slices first, and each hidden value still shows in the
   * tooltip, the legend and the data table.
   */
  position?: "inside" | "outside";
  /**
   * A template each label renders for its slice. Without children, a label prints `SeriesLabel` and
   * `LegendShare`.
   */
  children?: ReactNode;
};

/**
 * One label per slice. Its children are a template each label renders for its slice's key, and
 * without children each label prints `SeriesLabel` and `LegendShare`. An inside label on a slice whose
 * role has no on-color role, such as a sequential step, draws outside that slice instead, as does
 * one whose box does not fit its slice. Outside labels draw a leader from the rim and take a gutter
 * beside the dial. As the slices sweep in or tween to new data, each label and its leader follow their
 * slice, and an inside label's value and share read in the slice's on-color.
 *
 * @public
 */
export function PieChartLabels({
  position = "inside",
  children,
  className,
  style,
}: PieChartLabelsProps): ReactElement {
  const polar = usePolarContext("PieChart.Labels", ["pie"]);
  const { model, box } = polar;
  const pie = pieDrawingIn(model, "PieChart.Labels");
  const { locale } = useLocale();
  const layer = useRef<HTMLDivElement>(null);
  // The server places every label from the width table at the cell's nominal size, within the room
  // above and below it, and asks for the gutter beside the dial that the labels it shows need.
  const { placed, room } = useMemo(() => nominalPieLabels(pie, box, position), [pie, box, position]);
  // The pie's frame, which reports the angles each slice draws as it tweens.
  const [frame] = useState(() =>
    pieFrameOf(polar.motion, {
      innerRadius: pie.innerRadius,
      cornerRadius: 0,
      sweep: pie.fill,
      track: pie.track,
    })
  );
  // The client places them again from their measured boxes, as the pie, the cell or a label's box
  // changes, and from the boxes it measured last as the slices tween, so a frame reads no layout.
  useLayoutEffect(() => {
    const node = layer.current;
    return node === null ? undefined : bindPieLabels(node, { pie, box, position, frame });
  }, [pie, box, position, locale, frame]);
  return (
    <div
      ref={layer}
      data-slot="pie-chart-labels"
      data-polar-layer=""
      data-polar-mark=""
      data-outside={placed.some((at) => at?.placement === "outside") ? "" : undefined}
      data-room={room}
      aria-hidden="true"
      className={className}
      style={style}>
      <svg data-part="leaders" viewBox={viewBoxOf(box)} focusable="false">
        {pie.slices.map((slice, index) => {
          const points = pieLeaderPoints(placed[index]);
          return (
            <polyline
              key={slice.key}
              {...chartPart("pie-leader")}
              data-index={index}
              points={points}
              visibility={points === "" ? "hidden" : undefined}
            />
          );
        })}
      </svg>
      {pie.slices.map((slice, index) => {
        const at = placed[index];
        if (at === null || at === undefined) return null;
        const [left, top] = boxPercent(box, at.x, at.y);
        return (
          <ChartRowContext key={slice.key} value={slice.key}>
            <span
              {...chartPart("pie-label")}
              data-index={index}
              data-placement={at.placement}
              data-side={at.placement === "outside" ? at.side : undefined}
              data-crowded={pieLabelCrowded(at) ? "" : undefined}
              style={{ "--_x": left, "--_y": top, "--_on": `var(--${slice.role}-foreground)` }}>
              {children ?? (
                <>
                  <ChartSeriesLabel /> <ChartLegendShare />
                </>
              )}
            </span>
          </ChartRowContext>
        );
      })}
    </div>
  );
}

Object.assign(PieChartLabels, { displayName: "PieChart.Labels" });
