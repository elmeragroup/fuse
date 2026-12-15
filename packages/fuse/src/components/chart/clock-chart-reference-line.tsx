"use client";

/**
 * The clock's ReferenceLine, a ring at a value, as `y`, or a spoke at an instant's slot start, as
 * `x`, with an optional label. The first paint draws it at rest.
 */
import type { ReactElement } from "react";

import { clockDrawingIn } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { referenceSentence } from "@elmeragroup/fuse-core/components/chart/chart-reference-text";
import { clockReferenceLine } from "@elmeragroup/fuse-core/components/chart/clock-chart-references";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import { viewBoxOf } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { usePolarContext } from "./chart-polar-context";
import type { ChartLayerProps, ChartTone, ChartX, ValueFormat, XFormat } from "./chart-types";
import { PlacedLabel } from "./clock-chart-placed-label";

/**
 * Props for `ClockChart.ReferenceLine`, a closed part. It takes either `y` or `x`.
 *
 * @public
 */
export type ClockChartReferenceLineProps = ChartLayerProps &
  (
    | {
        /**
         * The value the ring marks. A line takes a `y` or an `x`, not both. A `y` outside the
         * radius domain draws nothing, so widen the domain with Root's `yInclude` to show it.
         */
        y: number;
        /**
         * The instant the spoke marks. A line takes a `y` or an `x`, not both. A string throws
         * `x-type-mismatch`, and an `x` outside the cycle draws nothing.
         */
        x?: never;
        /**
         * How `{value}` in `label` prints. A ring prints its value in this value format. A spoke
         * prints its instant, by default in "time" on a dial of slots shorter than a day and as its
         * slot's label on a coarser dial.
         */
        format?: ValueFormat;
      }
    | {
        /**
         * The instant the spoke marks. A line takes a `y` or an `x`, not both. A string throws
         * `x-type-mismatch`, and an `x` outside the cycle draws nothing.
         */
        x: ChartX;
        /**
         * The value the ring marks. A line takes a `y` or an `x`, not both. A `y` outside the
         * radius domain draws nothing, so widen the domain with Root's `yInclude` to show it.
         */
        y?: never;
        /**
         * How `{value}` in `label` prints. A ring prints its value in this value format. A spoke
         * prints its instant, by default in "time" on a dial of slots shorter than a day and as its
         * slot's label on a coarser dial.
         */
        format?: XFormat;
      }
  ) & {
    /** The visible label. `{value}` prints the ring's or the spoke's value. */
    label?: string;
    /** The line style. */
    variant?: "solid" | "dashed";
    /** The line's tone. */
    tone?: ChartTone;
  };

/**
 * A ring at a value, as `y`, or a spoke at an instant's slot start, as `x`, with an optional label.
 * A `y` at a series' threshold draws the ring the threshold paints at. A `y` outside the radius
 * domain, inside the hole or past the rim, and an `x` outside the cycle draw nothing, the label
 * included; `yInclude` widens the domain to hold one. Readers hear it as a visually hidden sentence
 * that always carries the value, as the cartesian ReferenceLine's.
 *
 * @public
 */
export function ClockChartReferenceLine({
  label,
  variant = "solid",
  tone = "default",
  className,
  style,
  ...props
}: ClockChartReferenceLineProps): ReactElement {
  const { model, box, kernel } = usePolarContext("ClockChart.ReferenceLine", ["clock"]);
  const clock = clockDrawingIn(model, "ClockChart.ReferenceLine");
  const { d, value, drawn, place } = clockReferenceLine(
    clock,
    box,
    kernel.locale,
    "ClockChart.ReferenceLine",
    props.y !== undefined ? { y: props.y, format: props.format } : { x: props.x, format: props.format }
  );
  const text = referenceSentence(label, value, CHART_STRINGS[kernel.locale].referenceLine);
  return (
    <div
      {...chartPart("clock-reference-line")}
      data-variant={variant}
      data-tone={tone}
      data-polar-layer=""
      className={className}
      style={style}>
      <svg viewBox={viewBoxOf(box)} aria-hidden="true" focusable="false">
        <path data-slot="clock-chart-reference-path" data-part="line" d={d} />
      </svg>
      {label === undefined || !drawn ? null : <PlacedLabel place={place}>{text.text}</PlacedLabel>}
      <span data-slot="chart-reference-text">{text.spoken}</span>
    </div>
  );
}

Object.assign(ClockChartReferenceLine, { displayName: "ClockChart.ReferenceLine" });
