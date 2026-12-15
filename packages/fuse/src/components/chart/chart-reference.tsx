"use client";

import { useId, useLayoutEffect, useMemo, useRef } from "react";
import type { ReactElement, RefCallback, RefObject } from "react";

import { placementOf } from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import {
  referenceAreaTarget,
  referenceLineTarget,
} from "@elmeragroup/fuse-core/components/chart/chart-reference";
import { referenceSentence } from "@elmeragroup/fuse-core/components/chart/chart-reference-text";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import { barForm } from "@elmeragroup/fuse-core/components/chart/layout/bar-geometry";
import { isChartDevelopment } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import {
  hairline,
  wholeWidth,
  slotLine,
  snapY,
} from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import type { PlotFrame } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import type { ChartLabels } from "@elmeragroup/fuse-core/dom/chart/chart-labels";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import {
  bandAttributes,
  bandDrawn,
  drawReference,
  labelSize,
  lineAttributes,
  lineDrawn,
  plotCoordinate,
} from "@elmeragroup/fuse-core/dom/chart/chart-reference-draw";
import type { ReferenceLook } from "@elmeragroup/fuse-core/dom/chart/chart-reference-draw";

import { usePlotLayout, useChartRoot } from "./chart-context";
import type { ChartRootContextValue } from "./chart-context";
import { useCommitMotion, useFirstDraw, useMotionMark } from "./chart-motion-mark";
import { useChartFrame } from "./chart-plot";
import type { ChartFrame } from "./chart-plot";
import { usePlotRead } from "./chart-plot-measure";
import { sameShallow, useSteady } from "./chart-steady";
import type { ChartLayerProps, ChartTone, ChartX, ValueFormat, XFormat } from "./chart-types";

/**
 * Props for `Chart.ReferenceLine`, a closed part. It takes either `y` with a `ValueFormat` or `x`
 * with an `XFormat`. Without a format, a `y` line prints through the layout's first series' format
 * and an `x` line through the interval's label preset. Under `xScale="linear"` an `x` line marks any
 * number at its true place, between rows too, and prints it in Root's `xFormat`.
 *
 * @public
 */
export type ChartReferenceLineProps = ChartLayerProps &
  (
    | {
        /** The value the line marks. A line takes a `y` or an `x`. */
        y: number;
        /**
         * The x the line marks. An x string on a time axis, or anything but a number on a linear
         * axis, throws `x-type-mismatch`. A line takes a `y` or an `x`.
         */
        x?: never;
        /**
         * How `{value}` in `label` prints, a `ValueFormat` on a `y` line and an `XFormat` on an `x`
         * line.
         */
        format?: ValueFormat;
      }
    | {
        /**
         * The x the line marks. An x string on a time axis, or anything but a number on a linear
         * axis, throws `x-type-mismatch`. A line takes a `y` or an `x`.
         */
        x: ChartX;
        /** The value the line marks. A line takes a `y` or an `x`. */
        y?: never;
        /**
         * How `{value}` in `label` prints, a `ValueFormat` on a `y` line and an `XFormat` on an `x`
         * line.
         */
        format?: XFormat;
      }
  ) & {
    /** The visible label. `{value}` prints the line's value. */
    label?: string;
    /** The line style. */
    variant?: "solid" | "dashed";
    /** The line's tone. */
    tone?: ChartTone;
  };

/**
 * Props for `Chart.ReferenceArea`, a closed part. It takes either `y1` and `y2` or `x1` and `x2`.
 * Under `xScale="linear"` an x band runs between any two numbers at their true places, such as a
 * tariff step from 5 to 10 kW, and prints them in Root's `xFormat`.
 *
 * @public
 */
export type ChartReferenceAreaProps = ChartLayerProps &
  (
    | {
        /** The band's first value. A band takes `y1` and `y2`, or `x1` and `x2`. */
        y1: number;
        /** The band's last value. A band takes `y1` and `y2`, or `x1` and `x2`. */
        y2: number;
        /**
         * The band's first x. An x string on a time axis, or anything but a number on a linear axis,
         * throws `x-type-mismatch`. A band takes `y1` and `y2`, or `x1` and `x2`.
         */
        x1?: never;
        /**
         * The band's last x. An x string on a time axis, or anything but a number on a linear axis,
         * throws `x-type-mismatch`. A band takes `y1` and `y2`, or `x1` and `x2`.
         */
        x2?: never;
        /**
         * How `{value}` in `label` prints the range.
         * A band over `y1` and `y2` takes a `ValueFormat` and joins its values with an en dash,
         * writing a shared unit once, as in `5–10 kWh`.
         */
        format?: ValueFormat;
      }
    | {
        /**
         * The band's first x. An x string on a time axis, or anything but a number on a linear axis,
         * throws `x-type-mismatch`. A band takes `y1` and `y2`, or `x1` and `x2`.
         */
        x1: ChartX;
        /**
         * The band's last x. An x string on a time axis, or anything but a number on a linear axis,
         * throws `x-type-mismatch`. A band takes `y1` and `y2`, or `x1` and `x2`.
         */
        x2: ChartX;
        /** The band's first value. A band takes `y1` and `y2`, or `x1` and `x2`. */
        y1?: never;
        /** The band's last value. A band takes `y1` and `y2`, or `x1` and `x2`. */
        y2?: never;
        /**
         * How `{value}` in `label` prints the range.
         * A band over `x1` and `x2` takes an `XFormat`. On a time axis finer than a day, a format
         * that prints a time of day makes the label run from the first slot's start to the last
         * slot's end, so in en-US a one-slot hour band prints `5 PM – 6 PM`. Otherwise, on a time
         * or category axis, the label prints the first and last slot's labels joined by the
         * locale's range separator, or a one-slot band's label once, such as `Feb`. A category band
         * prints its category names whatever the format. On a minute, quarter-hour or hour axis, a
         * range preset prints each end in its point form, as `"hour-range"` does in `"hour"`. On a
         * second axis, or a day or longer one, a range preset throws a `RangeError`, as on
         * `interval="second"`. A band on a linear axis prints its exact `x1` and `x2` in Root's
         * `xFormat`, not in this format, and joins them with an en dash.
         */
        format?: XFormat;
      }
  ) & {
    /** The visible label. `{value}` prints the range. */
    label?: string;
    /** The band's tone. */
    tone?: ChartTone;
  };

/** Warns once per Root in development when a reference sits outside the value domain. */
function warnOutside(
  context: ChartRootContextValue,
  part: string,
  values: readonly number[],
  domain: readonly [number, number]
): void {
  if (!isChartDevelopment()) return;
  if (values.length === 0) return;
  if (values.every((value) => value >= domain[0] && value <= domain[1])) return;
  context.warnOnce(
    "reference-outside-domain",
    `${part} ${values.join(" ")}`,
    `${part} sits outside the value domain, so it renders clipped. Pass its value to yInclude on Chart.Root or the Panel, because Root never reads its children.`
  );
}

/** A value reference's label on a vertical chart, which stacks clear of the plot's other labels. */
type StackedLabel = {
  /** The label's node. */
  readonly ref: RefObject<HTMLSpanElement | null>;
  /**
   * Hands the layout's label registry the guide a value reference draws now, or null while it hides.
   */
  readonly move: (span: readonly [number, number] | null) => void;
  /** Tells the layout's label registry whether a slot reference's guide shows in the plot now. */
  readonly show: (shown: boolean) => void;
};

/**
 * Places a reference's label on a vertical chart through its layout's label registry, one per
 * Panel, so labels stack against their own Panel's plot and a slot label reserves a row there
 * alone. It places them from what the reference draws. A value reference's label registers with its
 * own size, and every frame its writer hands over the guide it draws, so the registry places every
 * value label from the drawn guides alone. A slot reference's label registers in the row of slot
 * labels above the plot, and every frame its writer reports whether its guide shows, which reserves
 * the row. The reference places its guide on every commit, so a label that registers or changes
 * size draws from the guide's current position at once. Before the first frame, as on the server, a
 * value label sits on its own edge. A horizontal chart stacks nothing.
 */
function useStackedLabel(
  context: ChartRootContextValue,
  labels: ChartLabels,
  drawn: ChartFrame | null,
  labelled: boolean,
  kind: "line" | "area",
  axis: "value" | "slot",
  inputs: readonly unknown[]
): StackedLabel {
  const key = useId();
  const ref = useRef<HTMLSpanElement>(null);
  const placed = labelled && context.orientation === "vertical";
  const stacks = placed && axis === "value";
  const row = placed && axis === "slot";
  useLayoutEffect(() => {
    const node = ref.current;
    if (!stacks || node === null) return;
    return labels.add(key, node, kind, labelSize(node));
  }, [labels, key, stacks, kind]);
  useLayoutEffect(() => {
    if (row) return labels.addSlot(key);
  }, [labels, key, row]);
  // The label's line height follows Root's and the reference's own styles, so its size is read in
  // the plot's probe phase, before any mark of the commit writes, and when the reference's class or
  // style changes.
  usePlotRead(() => {
    const node = ref.current;
    if (node === null) return false;
    if (stacks) labels.resize(key, labelSize(node));
    return true;
  }, inputs);
  // The plot can change with any commit, so the registry takes its bounds before the reference's
  // writer places the guide again.
  useLayoutEffect(() => {
    if (!stacks || drawn === null) return;
    const { box } = drawn.frame;
    labels.measure({ end: snapY(box, box.height), pixel: 1 / box.dpr });
  });
  // The label keeps one identity while it stacks the same way, so the writer's look memo holds.
  return useMemo(
    () => ({
      ref,
      move: (span: readonly [number, number] | null): void => {
        if (stacks) labels.move(key, span);
      },
      show: (shown: boolean): void => {
        if (row) labels.showSlot(key, shown);
      },
    }),
    [labels, key, stacks, row]
  );
}

/**
 * Moves a reference with the bars. Its two numbers tween through Root's animation loop in the same
 * pixel space and on the same clock as the bars, so a resize during an update keeps a guide on its
 * bar. Its writer, at module scope, redraws the line or band, its label and its CSS shares from the
 * drawn numbers.
 *
 * @param axis - The axis the reference's coordinates run on. Its numbers mean pixels along that
 *   axis, so a change of axis is a change of coordinate space, which snaps.
 * @param target - The reference's two numbers in a frame: a line's coordinate and width, or an
 *   area's two edges, each unsnapped.
 * @param look - The writer's look, whose kind says whether the second number, a line's width, is a
 *   size, or an area's far edge, which runs on the same axis as its near one.
 * @returns The ref of the reference's wrapper.
 */
function useReferenceMark(
  context: ChartRootContextValue,
  drawn: ChartFrame | null,
  axis: "value" | "slot",
  target: (frame: PlotFrame) => readonly [number, number],
  look: ReferenceLook
): RefCallback<HTMLDivElement> {
  // The coordinates run along the axis's own direction, x or y.
  const direction = (context.orientation === "vertical") === (axis === "slot") ? "x" : "y";
  const axes = [direction, look.kind === "line" ? "size" : direction] as const;
  const { ref, place } = useMotionMark(context.motion, drawReference, look, axes);
  const commit = useCommitMotion(
    context.update,
    drawn?.plot ?? null,
    `${context.orientation} ${axis}`,
    drawn?.frame ?? null
  );
  // Every commit places the guide, as a bar places itself. A target the guide already heads for
  // lets a running tween run on and redraws what it draws, which hands its label the guide again.
  useLayoutEffect(() => {
    if (drawn === null) return;
    const asked = commit();
    // A reference takes the marks' placement. An update that crossfades the window's slots
    // crossfades every path and the path form's columns, so a guide snaps with them and never
    // glides across the plot to a category that moved. Element-form bars move to their new slots,
    // and a guide glides with them.
    const glides =
      barForm(context.model, context.orientation) === "bars" &&
      Object.keys(context.config).some((key) => context.drawsBar(key));
    const crossfades = asked.kind === "move" && context.update.window.mode === "crossfade" && !glides;
    place(target(drawn.frame), crossfades ? { kind: "snap" } : placementOf(asked));
  });
  return ref;
}

/**
 * A line at one value or one x, such as a price cap. Readers hear it as a visually hidden sentence
 * that always carries the value, in the reference's own place after the plot. Pass the value to
 * Root's `yInclude` when it may sit outside the data, because Root never reads its children, and a
 * development build warns with `reference-outside-domain` when it does.
 *
 * @public
 */
export function ChartReferenceLine({
  label,
  variant = "solid",
  tone = "default",
  className,
  style,
  ...props
}: ChartReferenceLineProps): ReactElement {
  const context = useChartRoot("Chart.ReferenceLine");
  const layout = usePlotLayout("Chart.ReferenceLine");
  const strings = CHART_STRINGS[context.locale];
  const { at, axis, position, value, values } = referenceLineTarget(
    context,
    { keys: layout.keys, domain: layout.y.domain },
    "Chart.ReferenceLine",
    props
  );
  warnOutside(context, "Chart.ReferenceLine", values, layout.y.domain);
  const text = referenceSentence(label, value, strings.referenceLine);
  // A line outside the plot draws nothing and keeps its sentence.
  const outside = at < 0 || at > 100;
  const drawn = useChartFrame("Chart.ReferenceLine", layout);
  // An inline style that sets the same values is no change, so the label is not measured again.
  const steadyStyle = useSteady(style, sameShallow);
  const stacked = useStackedLabel(
    context,
    layout.labels,
    drawn,
    label !== undefined && label !== "",
    "line",
    axis,
    [className, steadyStyle]
  );
  const { ref: labelRef } = stacked;
  const frame = drawn?.frame ?? null;
  const look = useMemo(
    (): ReferenceLook => ({ kind: "line", frame, axis, label: stacked }),
    [frame, axis, stacked]
  );
  // A line tweens its unsnapped coordinate, a value's edge or its slot's center, and its width, which
  // a slot line narrows to its band. A slot line draws inside its band, as the crosshair does.
  const ruleWidth = (measured: PlotFrame): number => {
    if (position === null) return hairline(measured.box);
    const [start, end] = slotLine(measured, position);
    return end - start;
  };
  const target = (measured: PlotFrame) => [plotCoordinate(measured, axis, at), ruleWidth(measured)] as const;
  const wrapper = useReferenceMark(context, drawn, axis, target, look);
  // The first render draws the line at rest, as its writer draws it, and the loop draws it after.
  const rule = (measured: PlotFrame) => {
    const [coordinate, wide] = target(measured);
    const width = wholeWidth(measured.box, wide);
    return lineAttributes(measured, axis, lineDrawn(measured, axis, coordinate, width).span[0], width);
  };
  const ruleAttributes = useFirstDraw(() => (frame === null ? null : rule(frame)));
  return (
    <div
      ref={wrapper}
      data-slot="chart-reference-line"
      data-orientation={context.orientation}
      data-axis={axis}
      data-outside={outside ? "" : undefined}
      data-variant={variant}
      data-tone={tone}
      className={className}
      style={{ "--chart-at": `${String(at)}%`, "--chart-x": at / 100, ...style }}>
      <svg aria-hidden="true">
        {ruleAttributes === null ? null : <line {...chartPart("reference-rule")} {...ruleAttributes} />}
      </svg>
      <span ref={labelRef} {...chartPart("reference-label")} aria-hidden="true">
        {label === undefined ? null : text.text}
      </span>
      <span data-slot="chart-reference-text">{text.spoken}</span>
    </div>
  );
}

/**
 * A band between two values or two x values, such as a tariff step. Readers hear it as a visually
 * hidden sentence with the range. Both ends are inclusive.
 *
 * @public
 */
export function ChartReferenceArea({
  label,
  tone = "default",
  className,
  style,
  ...props
}: ChartReferenceAreaProps): ReactElement {
  const context = useChartRoot("Chart.ReferenceArea");
  const layout = usePlotLayout("Chart.ReferenceArea");
  const strings = CHART_STRINGS[context.locale];
  const { from, to, axis, value, values } = referenceAreaTarget(
    context,
    { keys: layout.keys, domain: layout.y.domain },
    "Chart.ReferenceArea",
    props
  );
  warnOutside(context, "Chart.ReferenceArea", values, layout.y.domain);
  const text = referenceSentence(label, value, strings.referenceArea);
  // The band clips to the plot, and a band wholly outside it draws nothing and keeps its sentence.
  const shownFrom = Math.min(Math.max(from, 0), 100);
  const shownTo = Math.min(Math.max(to, 0), 100);
  const outside = shownFrom >= shownTo;
  // A value band cut at the plot top keeps its label inside the band, below the cut.
  const clipped = axis === "value" && from < 0;
  const drawn = useChartFrame("Chart.ReferenceArea", layout);
  // An inline style that sets the same values is no change, so the label is not measured again.
  const steadyStyle = useSteady(style, sameShallow);
  const stacked = useStackedLabel(
    context,
    layout.labels,
    drawn,
    label !== undefined && label !== "",
    "area",
    axis,
    [className, steadyStyle]
  );
  const { ref: labelRef } = stacked;
  const frame = drawn?.frame ?? null;
  const look = useMemo(
    (): ReferenceLook => ({ kind: "area", frame, axis, label: stacked }),
    [frame, axis, stacked]
  );
  // A band keeps its edges unsnapped until it draws, so a band narrower than a device pixel keeps
  // one, and whether it lies inside the plot or past its top never rests on a snap.
  const target = (measured: PlotFrame) =>
    [plotCoordinate(measured, axis, from), plotCoordinate(measured, axis, to)] as const;
  const wrapper = useReferenceMark(context, drawn, axis, target, look);
  // The first render draws the band at rest, as its writer draws it, and the loop draws it after.
  const band = useFirstDraw(() =>
    frame === null ? null : bandAttributes(frame, axis, bandDrawn(frame, axis, ...target(frame)).span)
  );
  return (
    <div
      ref={wrapper}
      data-slot="chart-reference-area"
      data-orientation={context.orientation}
      data-axis={axis}
      data-outside={outside ? "" : undefined}
      data-clipped={clipped ? "" : undefined}
      data-tone={tone}
      className={className}
      style={{
        "--chart-from": `${String(shownFrom)}%`,
        "--chart-to": `${String(shownTo)}%`,
        "--chart-x": shownFrom / 100,
        ...style,
      }}>
      <svg aria-hidden="true">
        {band === null ? null : <rect {...chartPart("reference-band")} {...band} />}
      </svg>
      <span ref={labelRef} {...chartPart("reference-label")} aria-hidden="true">
        {label === undefined ? null : text.text}
      </span>
      <span data-slot="chart-reference-text">{text.spoken}</span>
    </div>
  );
}

Object.assign(ChartReferenceLine, { displayName: "Chart.ReferenceLine" });
Object.assign(ChartReferenceArea, { displayName: "Chart.ReferenceArea" });
