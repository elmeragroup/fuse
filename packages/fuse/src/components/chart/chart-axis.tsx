"use client";

import { useLayoutEffect, useMemo } from "react";
import type { ReactElement } from "react";

import { xTicks, yTicks } from "@elmeragroup/fuse-core/components/chart/chart-axis-ticks";
import type { XTick } from "@elmeragroup/fuse-core/components/chart/chart-axis-ticks";
import { runMargins } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { sameValueDomain } from "@elmeragroup/fuse-core/components/chart/layout/value-domain";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { useAxisStep } from "./chart-axis-steps";
import { usePlotLayout, useChartRoot } from "./chart-context";
import { useRootFrame } from "./chart-plot";
import { sameShallow, useSteady } from "./chart-steady";
import type { ChartLayerProps, ValueFormat, XFormat } from "./chart-types";

/**
 * Props for `Chart.XAxis`, a closed part.
 *
 * @public
 */
export type ChartXAxisProps = ChartLayerProps & {
  /**
   * The tick label format of a time axis. Defaults to the interval's tick preset. A tick that starts
   * a coarser calendar unit, such as a month start on a long axis of hours, names that unit. A clock
   * preset can't name a day, so those ticks keep their unit's default preset, such as `okt` under
   * `format="hour-range"`. A calendar preset or Intl options format them as given. A category axis
   * prints its categories, and a linear axis prints d3 nice ticks over its x domain in Root's
   * `xFormat`, so neither reads it.
   */
  format?: XFormat;
  /** The axis title. */
  label?: string;
  /** The tick mark. "dot" draws a dot at each tick. */
  tick?: "none" | "dot";
};

/**
 * Props for `Chart.YAxis`, a closed part.
 *
 * @public
 */
export type ChartYAxisProps = ChartLayerProps & {
  /**
   * The tick label format. Defaults to the layout's first series' `format`. Tick labels keep the
   * format's unit, such as `2 kWh` and `142 øre/kWh`, and leave out a price's VAT basis, which the
   * tooltip and the table print. A format with coarser steps than the series', such as whole øre over
   * a series in tenths, widens the layout's value domain to leave room for at least two of its
   * ticks, from the commit the axis mounts in.
   */
  format?: ValueFormat;
  /** The axis title. */
  label?: string;
  /**
   * "start" draws the axis at the left edge, or at the bottom under `orientation="horizontal"`.
   * "end" draws it at the opposite edge.
   */
  side?: "start" | "end";
};

/**
 * The `xKey` axis in both orientations. It draws at the bottom, or at the left edge under
 * `orientation="horizontal"`. A time or category axis labels its slots, and a linear axis labels
 * d3 nice numbers over its x domain, where no slot need lie. Labels never rotate. When long labels
 * do not fit, the axis shows fewer: each width bucket shows the smallest stride whose labels fit,
 * and a wider axis never shows fewer labels than a narrower one. A label wider than the axis ends
 * in an ellipsis. Under `orientation="horizontal"` the category column takes at most 40% of the
 * chart's width, and a longer label ends in an ellipsis inside it. The tooltip and the table print
 * every label whole. The axis is plot output, so it is hidden from screen readers.
 *
 * @public
 */
export function ChartXAxis({
  format,
  label,
  tick = "none",
  className,
  style,
}: ChartXAxisProps): ReactElement {
  const context = useChartRoot("Chart.XAxis");
  usePlotLayout("Chart.XAxis");
  // The ticks read the whole domain, so they wait for a change of what they read. An inline format
  // object that names the same options is no change.
  const steadyFormat = useSteady(format, sameShallow);
  // Root records the format, so a SlotLabel prints slots as these ticks do.
  const { axis } = context;
  useLayoutEffect(() => {
    axis.setFormat(steadyFormat);
    return () => axis.setFormat(undefined);
  }, [axis, steadyFormat]);
  // A value update keeps the domain object, the window by its two ends and a linear axis's x domain
  // by its bounds and ticks, so it keeps the ticks.
  const { locale, xScale, orientation, xValue } = context;
  const { domain, window } = context.model;
  const x = useSteady(context.model.x, sameValueDomain);
  const first = window?.first;
  const last = window?.last;
  const ticks = useMemo(
    () =>
      xTicks(
        {
          domain,
          window: first === undefined || last === undefined ? null : { first, last },
          locale,
          xScale,
          orientation,
          xValue,
          x,
        },
        steadyFormat
      ),
    [domain, first, last, locale, xScale, orientation, xValue, x, steadyFormat]
  );
  // A SlotLabel reads these tick nodes' boxes, so it hears when the nodes mount, change or leave.
  useLayoutEffect(() => {
    axis.touchTicks();
    return () => axis.touchTicks();
  }, [axis, ticks]);
  // A tick keeps its node while its slot stays, so a shifted window moves its labels rather than
  // replacing them. Its key is the slot's render key, which Root keeps for a slot across updates.
  // The first tick, which always shows, keeps one node across every window, since a stream's first
  // slot changes with each append and a node inserted into the axis restyles its ancestors. Slot
  // keys take a prefix, so no category name can match the first tick's key. A linear tick's key is
  // its number.
  const keyOf = ({ slot, value }: XTick, index: number): string => {
    if (value !== undefined) return `value:${String(value)}`;
    return index === 0 ? "first" : `slot:${context.update.keys[slot] ?? String(slot)}`;
  };
  // Once Root measures, the axis spans the run the slot bands take, the plot less its leftover
  // device pixels at both ends, which its CSS turns into margins.
  const drawn = useRootFrame("Chart.XAxis");
  const margins = runMargins(drawn?.frame ?? null);
  const placed = { ...style, "--_run-before": margins.before, "--_run-after": margins.after };
  return (
    <div
      data-slot="chart-x-axis"
      data-orientation={orientation}
      data-tick={tick}
      aria-hidden="true"
      className={className}
      style={placed}>
      {/*
        Every horizontal label shows, so a hidden sizer widens the column to the widest one, up to
        40% of the frame.
      */}
      {context.orientation === "horizontal" ? (
        <span data-slot="chart-axis-sizer">
          {ticks.map((entry, index) => (
            <span key={keyOf(entry, index)}>{entry.text}</span>
          ))}
        </span>
      ) : null}
      {ticks.map((entry, index) => (
        <span
          key={keyOf(entry, index)}
          {...chartPart("x-tick")}
          data-min={entry.visibility === "always" ? undefined : String(entry.visibility)}
          style={{ "--chart-at": entry.at }}>
          {entry.text}
        </span>
      ))}
      {label === undefined ? null : <span data-slot="chart-axis-label">{label}</span>}
    </div>
  );
}

/**
 * The value axis in both orientations, with d3 nice ticks. Under `stackOffset="expand"` it prints
 * shares by default. A hidden sizer holds every label, so the axis column takes the widest label's
 * width on the server and in every engine alike.
 *
 * @public
 */
export function ChartYAxis({
  format,
  label,
  side = "start",
  className,
  style,
}: ChartYAxisProps): ReactElement {
  const context = useChartRoot("Chart.YAxis");
  const { y, keys, registerAxisStep } = usePlotLayout("Chart.YAxis");
  useAxisStep(registerAxisStep, format);
  const { labels, ticks } = yTicks(
    {
      locale: context.locale,
      orientation: context.orientation,
      stackOffset: context.stackOffset,
      config: context.config,
      keys,
      y,
    },
    format
  );
  return (
    <div
      data-slot="chart-y-axis"
      data-orientation={context.orientation}
      data-side={side}
      aria-hidden="true"
      className={className}
      style={style}>
      <span data-slot="chart-axis-sizer">
        {labels.map(({ value, text }) => (
          <span key={value}>{text}</span>
        ))}
      </span>
      {ticks.map(({ value, text, at, edge, min }) => (
        <span
          key={value}
          data-slot="chart-y-tick"
          data-edge={edge}
          data-min={min}
          style={{ "--chart-at": `${String(at)}%` }}>
          {text}
        </span>
      ))}
      {label === undefined ? null : <span data-slot="chart-axis-label">{label}</span>}
    </div>
  );
}

Object.assign(ChartXAxis, { displayName: "Chart.XAxis" });
Object.assign(ChartYAxis, { displayName: "Chart.YAxis" });
