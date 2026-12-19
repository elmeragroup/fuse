// The XAxis and YAxis parts, over the tick lists `chart-axes` keeps.
import type { ValueFormat, XFormat } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { valueTickStep } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { runMargins } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";

import { xTickNodes, xTicksOf, yTickNodes, yTicksOf } from "./chart-axes";
import type { MarkScope } from "./chart-mark-scope";
import { AXIS_STEP, OWNER, PART, ROOT_OWNER } from "./chart-parts";
import { underStyle } from "./chart-style";
import type { TagBuilder } from "./styled";

/** An XAxis's options. */
export type ChartXAxisOptions<Msg, R> = {
  /** The axis element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * The tick label format of a time axis. Defaults to the interval's tick preset. A tick that starts
   * a coarser calendar unit, such as a month start on a long axis of hours, names that unit. A
   * category axis prints its categories, and a linear axis prints d3 nice ticks over its x domain in
   * the chart's `xFormat`, so neither reads it.
   */
  readonly format?: XFormat | undefined;
  /** The axis title. */
  readonly label?: string | undefined;
  /** The tick mark. `"dot"` draws a dot at each tick. Defaults to `"none"`. */
  readonly tick?: "none" | "dot" | undefined;
};

/** A YAxis's options. */
export type ChartYAxisOptions<Msg, R> = {
  /** The axis element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * The tick label format. Defaults to the layout's first series' `format`, or shares under
   * `stackOffset="expand"`. Tick labels keep the format's unit and leave out a price's VAT basis. A
   * format with coarser steps than the series', such as whole øre over a series in tenths, widens the
   * layout's value domain to leave room for at least two of its ticks, from the render after the
   * axis mounts.
   */
  readonly format?: ValueFormat | undefined;
  /** The axis title. */
  readonly label?: string | undefined;
  /**
   * `"start"` draws the axis at the left edge, or at the bottom under `orientation="horizontal"`.
   * `"end"` draws it at the opposite edge. Defaults to `"start"`.
   */
  readonly side?: "start" | "end" | undefined;
};

/** The XAxis part. */
export type ChartXAxisPart<Msg> = <R = never>(
  options?: ChartXAxisOptions<Msg, R>
) => TagBuilder<Msg, R, "div">;

/** The YAxis part. */
export type ChartYAxisPart<Msg> = <R = never>(
  options?: ChartYAxisOptions<Msg, R>
) => TagBuilder<Msg, R, "div">;

/**
 * The XAxis part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The XAxis part.
 */
export const xAxisPart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartXAxisPart<Msg> =>
  (options = {}) => {
    const { h, derived } = scope;
    scope.plotLayout("Chart.XAxis", owner);
    const { format, label, tick = "none" } = options;
    const element = options.element ?? h.div;
    // Once the plot is measured, the axis spans the run the slot bands take, which its CSS turns
    // into margins.
    const frame = scope.frame(owner);
    const margins = frame === null ? { before: "0px", after: "0px" } : runMargins(frame);
    return element
      .attrs({
        "data-slot": "chart-x-axis",
        "data-orientation": derived.orientation,
        "data-tick": tick,
        "aria-hidden": "true",
      })
      .forward((node) =>
        node.attr(
          "style",
          underStyle(`--_run-before:${margins.before};--_run-after:${margins.after}`, node.elementAttrs.style)
        )
      )
      .children(
        ...xTickNodes(xTicksOf(derived, format)),
        label === undefined ? null : h.span.attr("data-slot", "chart-axis-label").children(label)
      );
  };

/**
 * The YAxis part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The YAxis part.
 */
export const yAxisPart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartYAxisPart<Msg> =>
  (options = {}) => {
    const { h, derived } = scope;
    scope.plotLayout("Chart.YAxis", owner);
    const { format, label, side = "start" } = options;
    const element = options.element ?? h.div;
    // An axis with its own format names its step, which the figure's scan hands to its layout's
    // domain, as React Fuse's YAxis registers it with its layout.
    const step = format === undefined ? 0 : valueTickStep(format);
    return element
      .attrs({
        "data-slot": "chart-y-axis",
        "data-orientation": derived.orientation,
        "data-side": side,
        "aria-hidden": "true",
        [PART]: step > 0 ? "y-axis" : undefined,
        [OWNER]: step > 0 && owner !== ROOT_OWNER ? owner : undefined,
        [AXIS_STEP]: step > 0 ? String(step) : undefined,
      })
      .children(
        ...yTickNodes(yTicksOf(derived, owner, format)),
        label === undefined ? null : h.span.attr("data-slot", "chart-axis-label").children(label)
      );
  };
