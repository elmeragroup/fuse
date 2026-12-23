"use client";

import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ReactElement } from "react";

import type { LiveMode } from "@elmeragroup/fuse-core/components/chart/layout/live-clock";
import { hairline } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import type { LiveLineChartTimeFormat } from "@elmeragroup/fuse-core/components/chart/live-line-chart-text";
import {
  createLiveSizer,
  initialLiveFit,
  liveSizerFit,
} from "@elmeragroup/fuse-core/components/chart/live-line-sizer";
import {
  createLiveGrid,
  createLiveTimeAxis,
  createLiveValueAxis,
  LIVE_ESTIMATE_PX,
  liveTimeLabelWidths,
} from "@elmeragroup/fuse-core/dom/chart/live-line-draw";
import type {
  LiveFrameWriter,
  LiveTimeAxisOptions,
  LiveValueAxisOptions,
} from "@elmeragroup/fuse-core/dom/chart/live-line-draw";

import { useAxisStep } from "./chart-axis-steps";
import { sameShallow, useSteady } from "./chart-steady";
import type { ChartLayerProps, ValueFormat } from "./chart-types";
import { useLiveFrame, useLivePlot, useLiveRoot } from "./live-line-chart-context";
import { WidestSizer } from "./live-line-chart-sizer";

/**
 * Props for `LiveLineChart.Grid`, a closed part.
 *
 * @public
 */
export type LiveLineChartGridProps = ChartLayerProps & {
  /** The line style, solid or dashed. */
  variant?: "solid" | "dashed";
};

/**
 * Props for `LiveLineChart.XAxis`, a closed part.
 *
 * @public
 */
export type LiveLineChartXAxisProps = ChartLayerProps & {
  /**
   * The tick label format. By default ticks under a minute apart print `"time-seconds"`, such as
   * `13:42:05`, and wider ones `"time"`, such as `13:42`.
   */
  format?: LiveLineChartTimeFormat;
};

/**
 * Props for `LiveLineChart.YAxis`, a closed part.
 *
 * @public
 */
export type LiveLineChartYAxisProps = ChartLayerProps & {
  /**
   * The tick label format. Defaults to Root's `valueFormat`. A format with coarser steps than Root's,
   * such as whole øre over Root's tenths, widens the value domain to leave room for at least two of
   * its ticks, from the commit the axis mounts in.
   */
  format?: ValueFormat;
  /**
   * `"start"` draws the axis at the left edge and `"end"` at the right. With a `Badge`, keep it at
   * `"start"`, since the badge takes the end column.
   */
  side?: "start" | "end";
};

/**
 * Horizontal lines at the value ticks, behind the marks, which slide as the value axis eases to fit
 * the readings. The lines keep the step of the domain the glide comes to rest at, or of the domain a
 * paused Root shows, fade out over the last 16 px at the plot's top and bottom edges, and fade in and
 * out over 150 ms as they enter or leave. The grid leaves out a line whose resting place is inside
 * that 16 px, as the value axis leaves out its tick, so a line at rest is opaque once its fade ends.
 * Every line is a hairline, 1 px rounded down to whole device pixels.
 *
 * @public
 */
export function LiveLineChartGrid({
  variant = "solid",
  className,
  style,
}: LiveLineChartGridProps): ReactElement {
  const context = useLiveRoot("LiveLineChart.Grid");
  const plot = useLivePlot(context);
  const layer = useRef<SVGSVGElement>(null);
  const grid = useRef<LiveFrameWriter<LiveMode> | null>(null);
  const { mode } = context;
  useLiveFrame(context, plot, (frame, geometry) => {
    const node = layer.current;
    if (node === null) return;
    grid.current ??= createLiveGrid(node);
    grid.current(frame, geometry, mode);
  });
  return (
    <svg
      ref={layer}
      data-slot="chart-grid"
      // The live chart's own lines, which its stylesheet fades, are this grid's children.
      data-live=""
      data-variant={variant}
      data-direction="horizontal"
      aria-hidden="true"
      className={className}
      style={plot === null ? style : { "--_rule-width": `${String(hairline(plot.box))}px`, ...style }}
    />
  );
}

/**
 * The time axis along the bottom, whose ticks land on round wall-clock times in the market's zone
 * and scroll with the window. A tick fades in as it enters at the right edge and out as it leaves at
 * the left. While the window holds still, the axis leaves out a tick inside either fade, so every
 * label it draws is opaque, and a tick whose label would cross the plot's edge. When that leaves no
 * tick, it keeps the one nearest the middle whose label fits, of its step or a finer one. The
 * window holds while Root is `paused`, while the clock waits out a lead from
 * readings stamped ahead of the wall clock, and under reduced motion, where the window redraws on a
 * new reading and when `value` or `windowMs` changes. The axis picks the finest round step whose
 * labels fit its width. It is plot output, so it is hidden from screen readers, which read the
 * times from the plot's option and the table.
 *
 * @public
 */
export function LiveLineChartXAxis({ format, className, style }: LiveLineChartXAxisProps): ReactElement {
  const context = useLiveRoot("LiveLineChart.XAxis");
  const plot = useLivePlot(context);
  const axis = useRef<HTMLDivElement>(null);
  const writer = useRef<LiveFrameWriter<LiveTimeAxisOptions> | null>(null);
  const { text, mode } = context;
  // Inline Intl options that name the same fields are no change.
  const ownFormat = useSteady(format, sameShallow);
  // An estimate of the widest label a tick of each format prints at 12 px, which, scaled to the
  // axis's font size, sets how many ticks fit.
  const widths = useMemo(() => liveTimeLabelWidths(text, ownFormat), [text, ownFormat]);
  // The axis's font size over the 12 px of the estimate and the bound, which a larger root size or
  // text zoom raises. The axis's height is set in rem, so a change of either resizes it, and the
  // resize reads the size again outside the frame loop.
  const [textScale, setTextScale] = useState(1);
  useLayoutEffect(() => {
    const node = axis.current;
    if (node === null) return undefined;
    const read = (): void => {
      const size = Number.parseFloat(getComputedStyle(node).fontSize);
      setTextScale(size > 0 ? size / LIVE_ESTIMATE_PX : 1);
    };
    read();
    const sizes = new ResizeObserver(read);
    sizes.observe(node);
    return () => {
      sizes.disconnect();
    };
    // A change of `style` or `className` can change the font size without resizing the axis.
  }, [className, style]);
  useLiveFrame(context, plot, (frame, geometry) => {
    const node = axis.current;
    if (node === null) return;
    writer.current ??= createLiveTimeAxis(node);
    writer.current(frame, geometry, { mode, text, format: ownFormat, widths, scale: textScale });
  });
  return (
    <div
      ref={axis}
      data-slot="chart-x-axis"
      // The live chart's own labels, which its stylesheet moves, are this axis's children.
      data-live=""
      aria-hidden="true"
      className={className}
      style={style}
    />
  );
}

/**
 * The value axis at the left edge, or the right under `side="end"`, whose ticks sit at d3's nice
 * steps and slide as the domain eases to fit the readings. The ticks keep the step of the domain
 * the glide comes to rest at, or of the domain a paused Root shows, fade out over the last 16 px at
 * the plot's top and bottom edges, and fade in and out over 150 ms as they enter or leave. The axis
 * leaves out a tick whose resting place is inside that 16 px, so a tick at rest is opaque once its
 * fade ends. A hidden sizer holds the labels of the domain the latest readings fit, and the widest
 * label it has held under the format and the locale, so the axis column takes their width on the
 * server and in every engine alike, and only grows.
 *
 * @public
 */
export function LiveLineChartYAxis({
  format,
  side = "start",
  className,
  style,
}: LiveLineChartYAxisProps): ReactElement {
  const context = useLiveRoot("LiveLineChart.YAxis");
  useAxisStep(context.registerAxisStep, format);
  const plot = useLivePlot(context);
  const axis = useRef<HTMLDivElement>(null);
  const writer = useRef<LiveFrameWriter<LiveValueAxisOptions> | null>(null);
  // Root's format is steady already, and inline options that name the same fields are no change.
  const { locale, timeZone, valueFormat: rootFormat } = context.text;
  const valueFormat = useSteady(format, sameShallow) ?? rootFormat;
  const { clock, initialFeed, mode, finestStep } = context;
  const labels = useMemo(() => createLiveSizer(locale, valueFormat), [locale, valueFormat]);
  const sizer = useSyncExternalStore(
    clock.subscribe,
    () => labels(liveSizerFit(clock.get(), mode, finestStep)),
    () => labels(initialLiveFit(initialFeed))
  );
  useLiveFrame(context, plot, (frame, geometry) => {
    const node = axis.current;
    if (node === null) return;
    writer.current ??= createLiveValueAxis(node);
    writer.current(frame, geometry, { mode, locale, timeZone, format: valueFormat });
  });
  return (
    <div
      data-slot="chart-y-axis"
      // The live chart's own labels, which its stylesheet moves and fades, are this axis's ticks.
      data-live=""
      data-side={side}
      aria-hidden="true"
      className={className}
      style={style}>
      <WidestSizer texts={sizer} locale={locale} format={valueFormat} />
      <div ref={axis} data-part="ticks" />
    </div>
  );
}

Object.assign(LiveLineChartGrid, { displayName: "LiveLineChart.Grid" });
Object.assign(LiveLineChartXAxis, { displayName: "LiveLineChart.XAxis" });
Object.assign(LiveLineChartYAxis, { displayName: "LiveLineChart.YAxis" });
