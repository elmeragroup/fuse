"use client";

import type { ReactElement } from "react";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import { seriesPaint } from "@elmeragroup/fuse-core/components/chart/layout/color-key";

import { useActiveItem, useChartReadout, useLegendSide, useReadoutKey } from "./chart-readout";
import type { ChartDomProps } from "./chart-types";

/**
 * Props for `Chart.Swatch`, a `span` with Base UI's `render`.
 *
 * @public
 */
export type ChartSwatchProps = ChartDomProps<"span"> & {
  /** The series to paint. Inside a template row the row supplies it. */
  dataKey?: string;
  /** The swatch's shape. */
  variant?: "square" | "circle" | "square-outline" | "circle-outline" | "line" | "bar";
};

/**
 * Props for `Chart.SeriesLabel`, a `span` with Base UI's `render`.
 *
 * @public
 */
export type ChartSeriesLabelProps = ChartDomProps<"span"> & {
  /** The series to name. Inside a template row the row supplies it. */
  dataKey?: string;
};

/**
 * Props for `Chart.SeriesIcon`, a `span` with Base UI's `render`.
 *
 * @public
 */
export type ChartSeriesIconProps = ChartDomProps<"span"> & {
  /** The series whose config `icon` to show. Inside a template row the row supplies it. */
  dataKey?: string;
};

/**
 * The series' paint. A role list shows the list as a gradient, a scale shows its ramp, and a
 * threshold shows its two sides split in half. Inside a tooltip row a scale or a threshold series
 * shows the step of the active value, and inside a threshold series' legend entry it shows the
 * entry's side. The swatch is decoration, so screen readers skip it.
 *
 * @public
 */
export function ChartSwatch({
  dataKey,
  variant = "square",
  render,
  className,
  style,
  ...props
}: ChartSwatchProps): ReactElement {
  const readout = useChartReadout("Chart.Swatch");
  const point = useActiveItem(readout);
  const key = useReadoutKey("Chart.Swatch", readout, dataKey, point.key) ?? readout.legendKeys[0] ?? "";
  const side = useLegendSide(key);
  const { paint, look } = readout.swatch(key, point.index);
  return useRender({
    defaultTagName: "span",
    render,
    props: {
      "data-slot": "chart-swatch",
      "data-variant": variant,
      "data-series": readout.item(key)?.index,
      "data-series-variant": look,
      ...mergeProps<"span">(
        {
          "aria-hidden": true,
          className,
          // A legend entry's side paints its role with the consumer override first, as the
          // series' marks do.
          style: { "--chart-swatch-paint": side === null ? paint : seriesPaint(key, side.color), ...style },
        },
        props
      ),
    },
  });
}

/**
 * The series' visible label from config. Inside a threshold series' legend entry it is the entry's
 * side label, and everywhere else, the tooltip row included, the series' own `label`.
 *
 * @public
 */
export function ChartSeriesLabel({
  dataKey,
  render,
  className,
  ...props
}: ChartSeriesLabelProps): ReactElement {
  const readout = useChartReadout("Chart.SeriesLabel");
  const point = useActiveItem(readout);
  const key = useReadoutKey("Chart.SeriesLabel", readout, dataKey, point.key);
  const side = useLegendSide(key);
  const text = key === null ? null : (side?.label ?? readout.item(key)?.label.text ?? key);
  return useRender({
    defaultTagName: "span",
    render,
    props: {
      "data-slot": "chart-series-label",
      ...mergeProps<"span">({ className, children: text }, props),
    },
  });
}

/**
 * The series' config `icon`, or nothing when it has none. The icon is decoration, because the
 * label beside it names the series.
 *
 * @public
 */
export function ChartSeriesIcon({
  dataKey,
  render,
  className,
  ...props
}: ChartSeriesIconProps): ReactElement {
  const readout = useChartReadout("Chart.SeriesIcon");
  const point = useActiveItem(readout);
  const key = useReadoutKey("Chart.SeriesIcon", readout, dataKey, point.key);
  return useRender({
    defaultTagName: "span",
    render,
    props: {
      "data-slot": "chart-series-icon",
      ...mergeProps<"span">(
        { "aria-hidden": true, className, children: key === null ? null : readout.item(key)?.icon },
        props
      ),
    },
  });
}

Object.assign(ChartSwatch, { displayName: "Chart.Swatch" });
Object.assign(ChartSeriesLabel, { displayName: "Chart.SeriesLabel" });
Object.assign(ChartSeriesIcon, { displayName: "Chart.SeriesIcon" });
