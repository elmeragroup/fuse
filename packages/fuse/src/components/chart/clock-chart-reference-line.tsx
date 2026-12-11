"use client";

/**
 * The clock's ReferenceLine, a ring at a value, as `y`, or a spoke at an instant's slot start, as
 * `x`, with an optional label. The first paint draws it at rest.
 */
import type { ReactElement } from "react";

import { referenceSentence } from "@elmeragroup/fuse-core/components/chart/chart-reference-text";
import { slotLabel } from "@elmeragroup/fuse-core/components/chart/chart-text";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import type { FormattedText } from "@elmeragroup/fuse-core/components/chart/format/formatted-text";
import { formatSlot, isClockInterval } from "@elmeragroup/fuse-core/components/chart/format/time-format";
import { formatValue } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { slotAngles } from "@elmeragroup/fuse-core/components/chart/layout/clock";
import { ringPath } from "@elmeragroup/fuse-core/components/chart/layout/clock-path";
import { viewBoxOf } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { clockDrawingIn, usePolarContext } from "./chart-polar-context";
import type { ChartLayerProps, ChartTone, ChartX, ValueFormat, XFormat } from "./chart-types";
import { labelPlace, slotOfX, spokePath } from "./clock-chart-dial";
import type { LabelPlace } from "./clock-chart-dial";
import { PlacedLabel } from "./clock-chart-placed-label";

/**
 * Props for `ClockChart.ReferenceLine`, a closed part. It takes either `y` or `x`.
 *
 * @beta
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
 * @beta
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
  let d: string;
  let value: FormattedText;
  // Whether the line draws, its label included. Readers hear its sentence either way.
  let drawn: boolean;
  let place: LabelPlace;
  if (props.y !== undefined) {
    const radius = clock.radius(props.y);
    // A value outside the radius domain draws nothing. It reads the value domain, since the
    // area-true scale clamps a value below it to a dial with no hole's center.
    const [min, max] = clock.domain;
    // A ring of radius 0, the minimum on a dial with no hole, has nothing to mark.
    drawn = props.y >= min && props.y <= max && radius > 0;
    d = drawn ? ringPath(radius) : "";
    value = formatValue(kernel.locale, props.y, props.format ?? clock.format, "full");
    place = labelPlace(box, 0, radius);
  } else {
    const slot = slotOfX(clock, "ClockChart.ReferenceLine", props.x);
    const angle = slot === -1 ? 0 : slotAngles(slot, clock.count).start;
    d = slot === -1 ? "" : spokePath(angle, clock.inner, 1);
    const start = clock.starts[slot];
    const domain = clock.text.model.domain;
    const interval = domain.kind === "time" ? domain.interval : "hour";
    // An instant outside the cycle draws nothing, its label included, and has no slot to print, as
    // a cartesian x outside the axis has none. On a dial of slots shorter than a day, or with a
    // format, it prints the instant its spoke marks, "time" by default. A coarser slot starts at
    // midnight, so by default it prints the slot's label, as the cartesian line does.
    drawn = start !== undefined;
    if (start === undefined) value = { text: "", spoken: "" };
    else if (props.format === undefined && !isClockInterval(interval)) value = slotLabel(clock.text, slot);
    else {
      const timeZone = domain.kind === "time" ? domain.timeZone : "UTC";
      value = formatSlot(kernel.locale, timeZone, start, interval, props.format ?? "time", "full");
    }
    place = labelPlace(box, angle, 1.02);
  }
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
