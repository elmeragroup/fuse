"use client";

/**
 * The clock's ReferenceArea, an annulus between two values, as `y1` and `y2`, or a sector from one
 * instant's slot to another's, as `x1` and `x2`, with an optional label. The first paint draws it
 * at rest.
 */
import type { ReactElement } from "react";

import { referenceSentence } from "@elmeragroup/fuse-core/components/chart/chart-reference-text";
import { joinRange, rangeText, slotRangeLabel } from "@elmeragroup/fuse-core/components/chart/chart-text";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import type { FormattedText } from "@elmeragroup/fuse-core/components/chart/format/formatted-text";
import { isClockInterval, slotRunEnds } from "@elmeragroup/fuse-core/components/chart/format/time-format";
import { slotAngles } from "@elmeragroup/fuse-core/components/chart/layout/clock";
import { sectorPath } from "@elmeragroup/fuse-core/components/chart/layout/clock-path";
import { viewBoxOf } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { clockDrawingIn, usePolarContext } from "./chart-polar-context";
import type { ChartLayerProps, ChartTone, ChartX, ValueFormat, XFormat } from "./chart-types";
import { labelPlace, slotOfX } from "./clock-chart-dial";
import type { LabelPlace } from "./clock-chart-dial";
import { PlacedLabel } from "./clock-chart-placed-label";

/**
 * Props for `ClockChart.ReferenceArea`, a closed part. It takes either `y1` and `y2` or `x1` and `x2`.
 *
 * @beta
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
 * @beta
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
  let d: string;
  let value: FormattedText;
  // Whether the band draws, its label included. Readers hear its sentence either way.
  let drawn: boolean;
  let place: LabelPlace;
  if (props.y1 !== undefined) {
    // The range prints and speaks low to high, as the cartesian ReferenceArea's does.
    const [lowValue, highValue] = props.y1 <= props.y2 ? [props.y1, props.y2] : [props.y2, props.y1];
    // The band clips to the radius domain, from the hole to the rim, and a band outside it draws
    // nothing. It clips the values, since the area-true scale clamps a value below the domain
    // to a dial with no hole's center.
    const [min, max] = clock.domain;
    const from = Math.max(min, lowValue);
    const to = Math.min(max, highValue);
    drawn = to > from;
    const low = clock.radius(from);
    const high = clock.radius(to);
    d = drawn ? sectorPath(0, 360, low, high) : "";
    value = rangeText(kernel.locale, lowValue, highValue, props.format ?? clock.format);
    place = labelPlace(box, 0, high);
  } else {
    const first = slotOfX(clock, "ClockChart.ReferenceArea", props.x1);
    const last = slotOfX(clock, "ClockChart.ReferenceArea", props.x2);
    const ok = first !== -1 && last !== -1;
    const start = ok ? slotAngles(Math.min(first, last), clock.count).start : 0;
    const end = ok ? slotAngles(Math.max(first, last), clock.count).end : 0;
    d = ok ? sectorPath(start, end, clock.inner, 1) : "";
    // On a dial of slots shorter than a day, or with a format, `{value}` prints the first slot's
    // start and the last slot's end, in Root's locale and zone. A coarser slot starts at midnight,
    // so by default it prints the two slots' labels, or one slot's label once, as the cartesian
    // ReferenceArea does.
    const domain = clock.text.model.domain;
    const timeZone = domain.kind === "time" ? domain.timeZone : "UTC";
    const interval = domain.kind === "time" ? domain.interval : "hour";
    const from = clock.starts[Math.min(first, last)];
    const until = domain.kind === "time" ? domain.ends[Math.max(first, last)] : undefined;
    const instants = props.format !== undefined || isClockInterval(interval);
    // A sector outside the cycle draws nothing, its label included, and has no range to print, as a
    // cartesian x range outside the axis has none.
    drawn = ok && from !== undefined && until !== undefined;
    if (!ok || from === undefined || until === undefined) value = { text: "", spoken: "" };
    else {
      value = instants
        ? joinRange(
            kernel.locale,
            ...slotRunEnds(kernel.locale, timeZone, from, until, interval, props.format ?? "time")
          )
        : slotRangeLabel(clock.text, Math.min(first, last), Math.max(first, last));
    }
    place = labelPlace(box, (start + end) / 2, 1.02);
  }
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
