"use client";

import { isValidElement, use } from "react";
import type { ReactElement } from "react";

/**
 * The tooltip's content parts every chart family shares: the active datum's label, the row
 * template, the value and the share. Each reads its Root through the readout port, so a family's
 * Tooltip and its content ship no other family's code.
 */
import { unwrapLazyRenderProp } from "@base-ui/react/internals/useRenderElement";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import { shareDigits, shareText } from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import { chartPart, defaultLabelMarker } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { useActiveIndex } from "./chart-active-point";
import { useActiveItem, useChartReadout, useReadoutKey } from "./chart-readout";
import { ChartSelectionContext } from "./chart-readout-port";
import { ChartRowContext } from "./chart-scope-contexts";
import type { ChartDomProps, ChartFractionDigits, ValueFormat, XFormat } from "./chart-types";

/**
 * Props for `Chart.TooltipLabel`, a `span` with Base UI's `render`.
 *
 * @public
 */
export type ChartTooltipLabelProps = Omit<ChartDomProps<"span">, "render"> & {
  /**
   * The slot label format. Defaults to Root's `xFormat`. A clock's slots take it, and the
   * categories of pie, radial and radar charts print as they are. A linear axis prints its x number
   * in Root's `xFormat`, so it does not read this.
   */
  format?: XFormat;
  /**
   * The element or function that renders the label in place of its `span`. In a pie, radial, radar
   * or clock chart, the popup opens wide enough for the widest item label while Fuse prints the
   * label in Root's format. Fuse prints it when the label has no `children` and either no `render`
   * or a `render` element of an HTML tag without children of its own, such as `<strong />`.
   * Otherwise the popup measures the content it shows, and measures it again whenever that content
   * changes. The popup keeps the largest width it has measured for the same chart data, across steps
   * and reopenings. A popup in a side lane is at most 256 px wide, so a wider label wraps there.
   */
  render?: useRender.ComponentProps<"span">["render"];
};

/**
 * Props for `Chart.TooltipItems`, a `div` with Base UI's `render`.
 *
 * @public
 */
export type ChartTooltipItemsProps = ChartDomProps<"div">;

/**
 * Props for `Chart.TooltipValue`, a `span` with Base UI's `render`.
 *
 * @public
 */
export type ChartTooltipValueProps = ChartDomProps<"span"> & {
  /** The series to print. Inside a TooltipItems row the row supplies it. */
  dataKey?: string;
  /** The value format. Defaults to the series' config `format`. */
  format?: ValueFormat;
};

/**
 * Props for `Chart.TooltipShare`, a `span` with Base UI's `render`.
 *
 * @public
 */
export type ChartTooltipShareProps = ChartDomProps<"span"> & {
  /** The series to print. Inside a TooltipItems row the row supplies it. */
  dataKey?: string;
  /** The percentage digits. */
  format?: ChartFractionDigits;
};

/**
 * The active slot's label, or the category's label in pie, radial and radar charts.
 *
 * @public
 */
export function ChartTooltipLabel({
  format,
  render,
  className,
  ...props
}: ChartTooltipLabelProps): ReactElement {
  const readout = useChartReadout("Chart.TooltipLabel");
  const active = useActiveIndex(readout);
  const text = active === null ? null : readout.activeLabel(active, format);
  // The marker holds the item's label in Root's format, which a polar popup's width estimate prints.
  // A `format` the readout ignores keeps it. The label carries it only while Fuse prints its text.
  // A `render` function or component can print the label on one step and other text, such as an
  // abbreviation of a long name, on the next, and one step's DOM cannot tell which. Children of the
  // label or its element replace the text on every step, and fixed text that reads as one item's
  // label would take the estimate on that step. A `children` key set to `undefined` counts, since
  // it erases the text through the merge.
  // A server-rendered `render` element arrives lazy, so it is unwrapped before its type is read.
  const element = unwrapLazyRenderProp(render);
  const printsLabel =
    !("children" in props) &&
    (element === undefined ||
      (isValidElement<object>(element) &&
        // oxlint-disable-next-line anti-slop/no-runtime-typeof -- React's element contract: a string `type` is an HTML tag, which prints the children Fuse gives it
        typeof element.type === "string" &&
        !("children" in element.props)));
  const marked =
    active !== null && printsLabel && text === readout.activeLabel(active, undefined)
      ? defaultLabelMarker(text)
      : {};
  const merged = mergeProps<"span">({ className, children: text }, props);
  return useRender({
    defaultTagName: "span",
    render,
    props: chartPart("tooltip-label", { ...merged, ...marked }),
  });
}

/**
 * A row template, rendered once per config key at the active point, or once for the active slice
 * or ring. Each row carries `data-series`, and `data-dimmed` while another series is selected.
 *
 * @public
 */
export function ChartTooltipItems({
  render,
  className,
  children,
  ...props
}: ChartTooltipItemsProps): ReactElement {
  const readout = useChartReadout("Chart.TooltipItems");
  const selectedKey = use(ChartSelectionContext);
  // Only a readout whose rows follow the active item renders on a step.
  const active = useActiveIndex(readout, readout.itemsFollowActive ? undefined : false);
  const rows = readout.tooltipKeys(active).map((key) => (
    <ChartRowContext key={key} value={key}>
      <div
        data-slot="chart-tooltip-item"
        data-series={readout.item(key)?.index}
        data-dimmed={selectedKey !== null && selectedKey !== key ? "" : undefined}>
        {children}
      </div>
    </ChartRowContext>
  ));
  return useRender({
    defaultTagName: "div",
    render,
    props: { "data-slot": "chart-tooltip-items", ...mergeProps<"div">({ className, children: rows }, props) },
  });
}

/**
 * The reading at the active point, followed by its quality and projection words. A series coarser
 * than Root's interval adds its own slot label. Under `stackOffset="expand"` it prints the raw value.
 *
 * @public
 */
export function ChartTooltipValue({
  dataKey,
  format,
  render,
  className,
  ...props
}: ChartTooltipValueProps): ReactElement {
  const readout = useChartReadout("Chart.TooltipValue");
  const point = useActiveItem(readout);
  const key = useReadoutKey("Chart.TooltipValue", readout, dataKey, point.key);
  const text = key === null || point.index === null ? null : readout.valueText(key, point.index, format);
  return useRender({
    defaultTagName: "span",
    render,
    props: {
      "data-slot": "chart-tooltip-value",
      ...mergeProps<"span">({ className, children: text }, props),
    },
  });
}

/**
 * The reading's share as a percentage, signed as the reading is. In cartesian and radar charts the
 * denominator is the sum of the absolute readings of every series at the active slot or spoke, so a
 * share never passes 100 % in magnitude. A slice divides by the absolute total of the slices, and a
 * ring divides by its own maximum. A zero denominator prints the dictionary dash `–`. The shares at
 * one slot share a denominator, so they round together on their magnitudes and keep their signs.
 * Their magnitudes sum to 100 %, so readings of 3 and −1 print 75 % and −25 %. A ring's share
 * against its own maximum has no set and rounds alone.
 *
 * @public
 */
export function ChartTooltipShare({
  dataKey,
  format,
  render,
  className,
  ...props
}: ChartTooltipShareProps): ReactElement {
  const readout = useChartReadout("Chart.TooltipShare");
  const point = useActiveItem(readout);
  const key = useReadoutKey("Chart.TooltipShare", readout, dataKey, point.key);
  const text =
    key === null || point.index === null
      ? null
      : shareText(readout.locale, readout.share(key, point.index, shareDigits(format)), format);
  return useRender({
    defaultTagName: "span",
    render,
    props: {
      "data-slot": "chart-tooltip-share",
      ...mergeProps<"span">({ className, children: text }, props),
    },
  });
}

Object.assign(ChartTooltipLabel, { displayName: "Chart.TooltipLabel" });
Object.assign(ChartTooltipItems, { displayName: "Chart.TooltipItems" });
Object.assign(ChartTooltipValue, { displayName: "Chart.TooltipValue" });
Object.assign(ChartTooltipShare, { displayName: "Chart.TooltipShare" });
