"use client";

/**
 * The clock's ValueLabel, the value of each slot its Marker marks, as a pill past the dot.
 */
import { use } from "react";
import type { ReactElement } from "react";

import { clockDrawingIn } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { formatValue } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { slotVertex } from "@elmeragroup/fuse-core/components/chart/layout/clock-path";
import { ChartCompositionError } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { angleLabel } from "@elmeragroup/fuse-core/components/chart/layout/polar-labels";
import { writeAttribute } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { useLocale } from "../../intl/locale-context";
import { ClockMarkerContext } from "./chart-marker-context";
import { usePolarContext } from "./chart-polar-context";
import type { ChartLayerProps, ValueFormat } from "./chart-types";

/**
 * Props for `ClockChart.ValueLabel`, a closed part.
 *
 * @public
 */
export type ClockChartValueLabelProps = ChartLayerProps & {
  /** The value format. Defaults to the series' config `format`. */
  format?: ValueFormat;
};

/**
 * The value of each slot its Marker marks, as a pill past the dot at rest, reading away from the
 * center. The pills hide while their Marker's dots enter or tween to new data, and show once the
 * dots rest. Outside a Marker it throws `part-outside-root`.
 *
 * @public
 */
export function ClockChartValueLabel({ format, className, style }: ClockChartValueLabelProps): ReactElement {
  const marker = use(ClockMarkerContext);
  const polar = usePolarContext("ClockChart.ValueLabel", ["clock"]);
  const { locale } = useLocale();
  if (marker === null) {
    throw new ChartCompositionError(
      "ClockChart.ValueLabel",
      "part-outside-root",
      "must be used within ClockChart.Marker. Put it inside the Marker whose values it prints."
    );
  }
  const clock = clockDrawingIn(polar.model, "ClockChart.ValueLabel");
  const { box } = polar;
  const { series, slots, labels } = marker;
  const valueFormat = format ?? clock.text.config[series.key]?.format ?? {};
  return (
    <div
      ref={(node) => {
        if (node === null) return undefined;
        labels.nodes.add(node);
        writeAttribute(node, "data-moving", labels.moving ? "" : null);
        return () => {
          labels.nodes.delete(node);
          // Suspense keeps a hidden label's node, so it returns clean and takes the flag anew.
          node.removeAttribute("data-moving");
        };
      }}
      data-slot="clock-chart-value-labels"
      data-polar-layer=""
      aria-hidden="true"
      className={className}
      style={style}>
      {slots.flatMap((slot) => {
        const value = series.values[slot];
        if (value === null || value === undefined) return [];
        const vertex = slotVertex(series.rest, slot);
        const { point, alignX, alignY } = angleLabel(vertex.angle, vertex.radius + 0.08);
        const left = ((point.x - box.left) / (box.right - box.left)) * 100;
        const top = ((point.y - box.top) / (box.bottom - box.top)) * 100;
        return [
          <span
            key={slot}
            {...chartPart("clock-value-label")}
            style={{
              "--_x": `${left.toFixed(3)}cqi`,
              "--_y": `${top.toFixed(3)}%`,
              "--_align-x": `${String(-alignX * 100)}%`,
              "--_align-y": `${String(-alignY * 100)}%`,
            }}>
            {formatValue(locale, value, valueFormat, "full").text}
          </span>,
        ];
      })}
    </div>
  );
}

Object.assign(ClockChartValueLabel, { displayName: "ClockChart.ValueLabel" });
