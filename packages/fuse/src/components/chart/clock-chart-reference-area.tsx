"use client";

/**
 * The clock's ReferenceArea, an annulus between two values, as `y1` and `y2`, or a sector from one
 * instant's slot to another's, as `x1` and `x2`, with an optional label. The first paint draws it
 * at rest.
 */
import type { ReactElement } from "react";

import { clockDrawingIn } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { referenceSentence } from "@elmeragroup/fuse-core/components/chart/chart-reference-text";
import { clockReferenceArea } from "@elmeragroup/fuse-core/components/chart/clock-chart-references";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import { viewBoxOf } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { usePolarContext } from "./chart-polar-context";
import type { ChartLayerProps, ChartTone, ChartX, ValueFormat, XFormat } from "./chart-types";
import { PlacedLabel } from "./clock-chart-placed-label";

/**
 * Props for `ClockChart.ReferenceArea`, a closed part. It takes either `y1` and `y2` or `x1` and `x2`.
 *
 * @public
 */
export type ClockChartReferenceAreaProps = ChartLayerProps &
  (
    | {
        /**
         * The annulus's first value. A band takes `y1` and `y2` or `x1` and `x2`. The annulus clips
         * to the radius domain, and one outside it draws nothing.
         */
        y1: number;
        /** The annulus's last value. A band takes `y1` and `y2` or `x1` and `x2`. */
        y2: number;
        /**
         * The sector's first instant. A band takes `y1` and `y2` or `x1` and `x2`. A string throws
         * `x-type-mismatch`, and a sector outside the cycle draws nothing.
         */
        x1?: never;
        /** The sector's last instant. A band takes `y1` and `y2` or `x1` and `x2`. */
        x2?: never;
        /**
         * How `{value}` in `label` prints the range. An annulus prints its values low to high in
         * this value format, joined by an en dash. When both ends write the same text after the
         * number, it prints once, as in `5–10 kWh`. A sector prints its ends, the first slot's
         * start and the last slot's end, joined by the locale's range separator, and a range preset
         * prints each end in its point form, as "hour-range" does in "hour". By default a dial of
         * slots shorter than a day prints a sector's ends in "time", and a coarser dial prints the
         * first and the last slot's labels. A sector with no `format` on a dial of slots a day or
         * longer whose two ends fall in the same slot prints that slot's label once.
         */
        format?: ValueFormat;
      }
    | {
        /**
         * The sector's first instant. A band takes `y1` and `y2` or `x1` and `x2`. A string throws
         * `x-type-mismatch`, and a sector outside the cycle draws nothing.
         */
        x1: ChartX;
        /** The sector's last instant. A band takes `y1` and `y2` or `x1` and `x2`. */
        x2: ChartX;
        /**
         * The annulus's first value. A band takes `y1` and `y2` or `x1` and `x2`. The annulus clips
         * to the radius domain, and one outside it draws nothing.
         */
        y1?: never;
        /** The annulus's last value. A band takes `y1` and `y2` or `x1` and `x2`. */
        y2?: never;
        /**
         * How `{value}` in `label` prints the range. An annulus prints its values low to high in
         * this value format, joined by an en dash. When both ends write the same text after the
         * number, it prints once, as in `5–10 kWh`. A sector prints its ends, the first slot's
         * start and the last slot's end, joined by the locale's range separator, and a range preset
         * prints each end in its point form, as "hour-range" does in "hour". By default a dial of
         * slots shorter than a day prints a sector's ends in "time", and a coarser dial prints the
         * first and the last slot's labels. A sector with no `format` on a dial of slots a day or
         * longer whose two ends fall in the same slot prints that slot's label once.
         */
        format?: XFormat;
      }
  ) & {
    /** The visible label. `{value}` prints the range. */
    label?: string;
    /** The band's tone. */
    tone?: ChartTone;
  };

/**
 * An annulus between two values, as `y1` and `y2`, or a sector from one instant's slot to another's,
 * as `x1` and `x2`, with an optional label. The annulus clips to the radius domain, from the hole
 * to the rim, and one outside it draws nothing, as a sector outside the cycle draws nothing, the
 * label included. Readers hear it as a visually hidden sentence with the range, as the cartesian
 * ReferenceArea's.
 *
 * @public
 */
export function ClockChartReferenceArea({
  label,
  tone = "default",
  className,
  style,
  ...props
}: ClockChartReferenceAreaProps): ReactElement {
  const { model, box, kernel } = usePolarContext("ClockChart.ReferenceArea", ["clock"]);
  const clock = clockDrawingIn(model, "ClockChart.ReferenceArea");
  const strings = CHART_STRINGS[kernel.locale];
  const { d, value, drawn, place } = clockReferenceArea(
    clock,
    box,
    kernel.locale,
    "ClockChart.ReferenceArea",
    props.y1 !== undefined
      ? { y1: props.y1, y2: props.y2, format: props.format }
      : { x1: props.x1, x2: props.x2, format: props.format }
  );
  const text = referenceSentence(label, value, strings.referenceArea);
  return (
    <div
      {...chartPart("clock-reference-area")}
      data-tone={tone}
      data-polar-layer=""
      className={className}
      style={style}>
      <svg viewBox={viewBoxOf(box)} aria-hidden="true" focusable="false">
        <path data-slot="clock-chart-reference-path" data-part="area" d={d} />
      </svg>
      {label === undefined || !drawn ? null : <PlacedLabel place={place}>{text.text}</PlacedLabel>}
      <span data-slot="chart-reference-text">{text.spoken}</span>
    </div>
  );
}

Object.assign(ClockChartReferenceArea, { displayName: "ClockChart.ReferenceArea" });
