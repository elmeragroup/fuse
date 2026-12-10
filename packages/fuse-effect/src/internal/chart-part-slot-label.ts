// SlotLabel, the active slot's label as a pill on the x axis. The view draws the pill's parts, a
// stack of each part's values, and DrawPlot's follower places it, rolls each stack and fades the
// tick labels under it, so a pointer move writes styles alone.
import type { XFormat } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { CHART_SPRINGS } from "@elmeragroup/fuse-core/components/chart/layout/motion";
import { springTiming } from "@elmeragroup/fuse-core/dom/chart/chart-spring";

import type { MarkScope } from "./chart-mark-scope";
import { KEY, OWNER, PART } from "./chart-parts";
import { SLOT_FORMAT, slotLabelsOf } from "./chart-slot-labels";
import { underStyle } from "./chart-style";
import type { TagBuilder } from "./styled";

/** A SlotLabel's options. */
export type ChartSlotLabelOptions<Msg, R> = {
  /** The label's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * The label format. Defaults to the interval's tick preset, or the category itself, as an XAxis
   * with no `format` prints; give an XAxis's `format` here too so the pill prints what its ticks
   * print. The tick labels under the pill fade out, and each part of the label, such as the day,
   * rolls to its new value while a part that keeps its value, such as the month, stays still. A
   * horizontal chart renders no pill.
   */
  readonly format?: XFormat | undefined;
};

/** The SlotLabel part. */
export type ChartSlotLabelPart<Msg> = <R = never>(
  options?: ChartSlotLabelOptions<Msg, R>
) => TagBuilder<Msg, R, "div"> | null;

/**
 * The SlotLabel part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The SlotLabel part.
 */
export const slotLabelPart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartSlotLabelPart<Msg> =>
  (options = {}) => {
    const { h, derived } = scope;
    scope.plotLayout("Chart.SlotLabel", owner);
    const key = String(scope.ordinal(owner, "slot-label"));
    // The server draws none of it, nor does a horizontal chart, whose axis prints every category.
    if (scope.frame(owner) === null || derived.orientation !== "vertical") return null;
    const { id, labels } = slotLabelsOf(derived, options.format);
    const { duration, easing } = springTiming(CHART_SPRINGS.ticker);
    const stacks = labels.rolling?.stacks ?? [[""]];
    const span = (part: string) => h.span.attr("data-part", part);
    return (options.element ?? h.div)
      .attrs({
        "data-slot": "chart-slot-label",
        "data-compact": labels.compact ? "" : undefined,
        "aria-hidden": "true",
        [PART]: "slot-label",
        [KEY]: key,
        [OWNER]: owner,
        [SLOT_FORMAT]: id,
      })
      .forward((node) =>
        node.attr(
          "style",
          underStyle(
            `--_spring-duration:${String(duration)}ms;--_spring-easing:${easing}`,
            node.elementAttrs.style
          )
        )
      )
      .children(
        span("rider").children(
          labels.compact ? null : span("pill"),
          ...stacks.map((stack) =>
            span("part").children(span("stack").children(...stack.map((value) => h.span.children(value))))
          )
        )
      );
  };
