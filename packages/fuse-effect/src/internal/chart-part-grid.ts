// The Grid part: lines at the value ticks, behind the marks, drawn at rest in the layout's frame.
import {
  alongLength,
  hairline,
  ruleAcross,
  slotBand,
  valueAt,
} from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import type { PlotFrame } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { domainShare } from "@elmeragroup/fuse-core/components/chart/layout/tick-fit";
import type { ValueDomain } from "@elmeragroup/fuse-core/components/chart/layout/value-domain";

import type { SvgBuilder } from "./bespoke-svg";
import type { MarkScope } from "./chart-mark-scope";
import { valueDomainOf } from "./chart-place";
import { underStyle } from "./chart-style";
import { svg } from "./chart-svg";

/** A Grid's options. */
export type ChartGridOptions<Msg, R> = {
  /** The layer the grid draws in, an `svg`. */
  readonly element?: SvgBuilder<Msg, R> | undefined;
  /**
   * Which lines to draw, in screen directions. Without it, lines at the value ticks, which are
   * horizontal under `orientation="vertical"` and vertical under `"horizontal"`.
   */
  readonly orientation?: "horizontal" | "vertical" | "both" | undefined;
  /** The line style. `solid` matches the Figma `Chart` component. Defaults to `solid`. */
  readonly variant?: "solid" | "dashed" | undefined;
};

/** The Grid part. */
export type ChartGridPart<Msg> = <R = never>(options?: ChartGridOptions<Msg, R>) => SvgBuilder<Msg, R>;

/**
 * The lines across the value axis: one between each two slots, or one at each nice tick of a linear
 * axis's x domain.
 */
const slotLines = (
  frame: PlotFrame,
  x: ValueDomain | null
): readonly { readonly key: string; readonly at: number }[] => {
  if (x !== null) {
    const length = alongLength(frame);
    return x.ticks.map((tick) => ({ key: `x-${String(tick)}`, at: domainShare(x.domain, tick) * length }));
  }
  return Array.from({ length: Math.max(0, frame.count - 1) }, (_, index) => ({
    key: `slot-${String(index)}`,
    at: slotBand(frame, index + 1)[0],
  }));
};

/** A rule's endpoints as attributes. */
const ruleAttrs = (rule: ReturnType<typeof ruleAcross>) =>
  Object.fromEntries(Object.entries(rule).map(([name, value]) => [name, String(value)]));

/**
 * The Grid part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The Grid part.
 */
export const gridPart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartGridPart<Msg> =>
  (options = {}) => {
    const { h, derived } = scope;
    scope.plotLayout("Chart.Grid", owner);
    const { variant = "solid" } = options;
    const valueLines = derived.orientation === "vertical" ? "horizontal" : "vertical";
    const lines = options.orientation ?? valueLines;
    const showValues = lines === "both" || lines === valueLines;
    const showSlots = lines === "both" || lines !== valueLines;
    const slotDirection = valueLines === "horizontal" ? "vertical" : "horizontal";
    const frame = scope.frame(owner);
    const y = valueDomainOf(derived, owner);
    return (options.element ?? h.svg)
      .attrs({
        "data-slot": "chart-grid",
        "data-variant": variant,
        "data-direction": lines,
        "aria-hidden": "true",
      })
      .forward((node) =>
        frame === null
          ? node
          : node.attr(
              "style",
              underStyle(`--_rule-width:${String(hairline(frame.box))}px`, node.elementAttrs.style)
            )
      )
      .children(
        ...(frame === null
          ? []
          : [
              ...(showValues
                ? y.ticks.map((tick) =>
                    svg("line")
                      .key(`value-${String(tick)}`)
                      .attrs({
                        "data-slot": "chart-grid-line",
                        "data-axis": "value",
                        "data-zero": tick === 0 ? "" : undefined,
                        ...ruleAttrs(ruleAcross(frame.box, valueLines, valueAt(frame, tick))),
                      })
                  )
                : []),
              ...(showSlots
                ? slotLines(frame, derived.model.x).map(({ key, at }) =>
                    svg("line")
                      .key(key)
                      .attrs({
                        "data-slot": "chart-grid-line",
                        "data-axis": "slot",
                        ...ruleAttrs(ruleAcross(frame.box, slotDirection, at)),
                      })
                  )
                : []),
            ])
      );
  };
