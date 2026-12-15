"use client";

import type { ReactElement } from "react";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { ChartHeadlineContext } from "./chart-scope-contexts";
import type { ChartDomProps } from "./chart-types";

/**
 * Props for `Chart.Headline`, a `div` with Base UI's `render`.
 *
 * @public
 */
export type ChartHeadlineProps = ChartDomProps<"div">;

/**
 * Props for `Chart.Takeaway`, a `p` with Base UI's `render` whose children stay text.
 *
 * @public
 */
export type ChartTakeawayProps = Omit<ChartDomProps<"p">, "children"> & {
  /** The takeaway sentence. Interpolated strings and numbers pass, and elements fail the type. */
  children: string | number | readonly (string | number)[];
};

/**
 * The key figure above the chart, such as `1,78 kr` over `Spotpris nå 16:00–16:15`. Format a static
 * figure with `formatChartValue` and `formatChartSlot`, or place an `ActiveValue`, which is exposed
 * text here. The headline's own text takes the theme's heading 2 role, as the Figma Spotpris card
 * sets its figure, and every child after the first takes the small muted paragraph role of the
 * card's caption.
 *
 * @public
 */
export function ChartHeadline({ render, className, children, ...props }: ChartHeadlineProps): ReactElement {
  const element = useRender({
    defaultTagName: "div",
    render,
    props: chartPart("headline", mergeProps<"div">({ className, children }, props)),
  });
  return <ChartHeadlineContext value={true}>{element}</ChartHeadlineContext>;
}

/**
 * The takeaway in words, such as `Prisen er lavest kl. 03`. Fuse never writes one and never copies
 * it into the description. It takes the theme's default paragraph role.
 *
 * @public
 */
export function ChartTakeaway({ render, className, children, ...props }: ChartTakeawayProps): ReactElement {
  const text = Array.isArray(children) ? children.join("") : String(children);
  return useRender({
    defaultTagName: "p",
    render,
    props: { "data-slot": "chart-takeaway", ...mergeProps<"p">({ className, children: text }, props) },
  });
}

Object.assign(ChartHeadline, { displayName: "Chart.Headline" });
Object.assign(ChartTakeaway, { displayName: "Chart.Takeaway" });
