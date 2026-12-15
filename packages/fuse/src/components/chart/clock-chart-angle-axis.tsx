"use client";

/**
 * The clock's AngleAxis, the cycle's hours, weekdays or months past the rim, each centered on its
 * ray 6 px out, thinned by stride to the dial's width. The first paint draws it at rest.
 */
import type { ReactElement } from "react";

import { clockDrawingIn } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { minOf, rayPlace } from "@elmeragroup/fuse-core/components/chart/clock-chart-dial";
import { formatSlot } from "@elmeragroup/fuse-core/components/chart/format/time-format";
import { labelWidth } from "@elmeragroup/fuse-core/components/chart/layout/label-width";

import { useLabelWidths } from "./chart-label-widths";
import { usePolarContext } from "./chart-polar-context";
import type { ChartLayerProps, XFormat } from "./chart-types";
import { PlacedLabel } from "./clock-chart-placed-label";

/**
 * Props for `ClockChart.AngleAxis`, a closed part.
 *
 * @public
 */
export type ClockChartAngleAxisProps = ChartLayerProps & {
  /**
   * The label format. Defaults to the cycle's own: hours, weekdays or months. The labels thin
   * by one stride for the whole dial. Each label follows its slot, so on a 25-hour day 06 sits at
   * 100.8° and the repeated 02 labels once.
   */
  format?: XFormat;
};

/**
 * The cycle's labels past the rim, with hours on their slot's start round a day, and weekdays and
 * months centered on their span. They never rotate. They thin by stride as the dial narrows, by the
 * widths of the text they print, a `format`'s included, and keep the cycle's first label. They take
 * the frame's gutter beside the dial.
 *
 * @public
 */
export function ClockChartAngleAxis({ format, className, style }: ClockChartAngleAxisProps): ReactElement {
  const { model, box, kernel } = usePolarContext("ClockChart.AngleAxis", ["clock"]);
  const clock = clockDrawingIn(model, "ClockChart.AngleAxis");
  const timeZone = clock.text.model.domain.kind === "time" ? clock.text.model.domain.timeZone : "UTC";
  const text = (label: (typeof clock.labels)[number]): string =>
    format === undefined
      ? label.text.text
      : formatSlot(kernel.locale, timeZone, label.start, label.unit, format, "tick").text;
  // A format of its own thins its labels by the widths it prints, as the cycle's labels thin by theirs.
  const visibility =
    format === undefined
      ? clock.labels.map((label) => label.visibility)
      : clock.fitLabels(clock.labels.map(text));
  const measured = useLabelWidths();
  return (
    <div
      ref={measured}
      data-slot="clock-chart-angle-axis"
      data-polar-layer=""
      data-outside=""
      aria-hidden="true"
      className={className}
      style={style}>
      {clock.labels.map((label, index) => (
        <PlacedLabel
          key={label.start}
          part="clock-angle-label"
          min={minOf(visibility[index] ?? "none")}
          hidden={(visibility[index] ?? "none") === "none"}
          place={rayPlace(box, label.angle, labelWidth(text(label)), "outside")}>
          {text(label)}
        </PlacedLabel>
      ))}
    </div>
  );
}

Object.assign(ClockChartAngleAxis, { displayName: "ClockChart.AngleAxis" });
