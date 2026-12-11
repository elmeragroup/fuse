// The value followers: ActiveValue, the active slot's value above its bar or point, and
// ActiveValueLine, a rule across the plot at the active value with an optional pill. Each draws at
// rest from the server until the plot is measured, and DrawPlot moves it from then on.
import { fallbackSlot, readingAt } from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import type { ChartFallback } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { formatValue } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import type { ValueFormat } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { barEndValue } from "@elmeragroup/fuse-core/components/chart/layout/bar-geometry";
import { assertKnownKey } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { slotCenter, valueTop } from "@elmeragroup/fuse-core/components/chart/layout/plot-geometry";
import { cellAt } from "@elmeragroup/fuse-core/dom/chart/chart-active-value";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import type { MarkScope } from "./chart-mark-scope";
import { FOLLOWER_ID, followerId, KEY, MARKER_AT, OWNER, PART } from "./chart-parts";
import { valueDomainOf } from "./chart-place";
import { underStyle } from "./chart-style";
import { svg } from "./chart-svg";
import type { TagBuilder } from "./styled";

/** An ActiveValue's options. */
export type ChartActiveValueOptions<Msg, R, K extends string> = {
  /** The value's element, a `span`. */
  readonly element?: TagBuilder<Msg, R, "span"> | undefined;
  /** The series to print. */
  readonly dataKey: K;
  /**
   * The datum to print when nothing is active: the first or last reading, the lowest or highest, or
   * the slot that contains the chart's `now`. Defaults to `last`.
   */
  readonly fallback?: ChartFallback | undefined;
  /** The value format. Defaults to the series' config `format`. */
  readonly format?: ValueFormat | undefined;
};

/** An ActiveValueLine's options. */
export type ChartActiveValueLineOptions<Msg, R, K extends string> = {
  /** The line's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** The series whose active value the line marks. */
  readonly dataKey: K;
  /**
   * Adds the value as a pill at the value axis. `format` defaults to the series' config `format`.
   * The pill is plot output that readers skip.
   */
  readonly valueLabel?: { readonly format?: ValueFormat | undefined } | undefined;
};

/** The ActiveValue part over one layout's keys. */
export type ChartActiveValuePart<Msg, K extends string> = <R = never>(
  options: ChartActiveValueOptions<Msg, R, K>
) => TagBuilder<Msg, R, "span">;

/** The ActiveValueLine part over one layout's keys. */
export type ChartActiveValueLinePart<Msg, K extends string> = <R = never>(
  options: ChartActiveValueLineOptions<Msg, R, K>
) => TagBuilder<Msg, R, "div">;

/**
 * The ActiveValue part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The ActiveValue part.
 */
export const activeValuePart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartActiveValuePart<Msg, string> =>
  (options) => {
    const { h, derived, core } = scope;
    const { dataKey, fallback = "last", format } = options;
    assertKnownKey("Chart.ActiveValue", derived.config, dataKey);
    scope.plotLayout("Chart.ActiveValue", owner);
    scope.inLayout("Chart.ActiveValue", owner, dataKey);
    const slot = core.point.slot ?? fallbackSlot(derived.text, dataKey, fallback);
    const reading = slot === null ? undefined : readingAt(derived.text, dataKey, slot);
    const label =
      reading?.kind === "reading"
        ? formatValue(
            derived.text.locale,
            reading.value,
            format ?? derived.config[dataKey]?.format ?? {},
            "full"
          )
        : null;
    const id = followerId("active-value", owner, dataKey, scope.ordinal(owner, `active-value ${dataKey}`));
    scope.attached(owner, id);
    // Before the plot is measured, as on the server, the value sits at its datum's shares of the
    // plot. DrawPlot draws it from its first placement on, so the view writes no position after.
    const window = derived.model.window;
    const resting = cellAt(derived.model, dataKey, slot);
    const at = window === null || slot === null ? 0 : slotCenter(window, slot, derived.xScale);
    const top = resting === null ? 0 : valueTop(valueDomainOf(derived, owner).domain, barEndValue(resting));
    const measured = scope.frame(owner) !== null;
    return (options.element ?? h.span)
      .attrs({
        "data-slot": "chart-active-value",
        "data-orientation": derived.orientation,
        "aria-hidden": "true",
        [PART]: "active-value",
        [KEY]: dataKey,
        [OWNER]: owner,
        [FOLLOWER_ID]: id,
        [MARKER_AT]: fallback,
      })
      .forward((node) =>
        measured
          ? node
          : node.attr(
              "style",
              underStyle(
                `--chart-value-at:${String(at)};--chart-value-top:${String(top)}%`,
                node.elementAttrs.style
              )
            )
      )
      .children(label?.text ?? null);
  };

/**
 * The ActiveValueLine part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The ActiveValueLine part.
 */
export const activeValueLinePart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartActiveValueLinePart<Msg, string> =>
  (options) => {
    const { h, derived, core } = scope;
    const { dataKey, valueLabel } = options;
    assertKnownKey("Chart.ActiveValueLine", derived.config, dataKey);
    scope.plotLayout("Chart.ActiveValueLine", owner);
    scope.inLayout("Chart.ActiveValueLine", owner, dataKey);
    const id = followerId(
      "active-value-line",
      owner,
      dataKey,
      scope.ordinal(owner, `active-value-line ${dataKey}`)
    );
    scope.attached(owner, id);
    const slot = core.point.slot;
    const reading = slot === null ? undefined : readingAt(derived.text, dataKey, slot);
    const text =
      valueLabel !== undefined && reading?.kind === "reading"
        ? formatValue(
            derived.text.locale,
            reading.value,
            valueLabel.format ?? derived.config[dataKey]?.format ?? {},
            "tick"
          ).text
        : null;
    return (options.element ?? h.div)
      .attrs({
        "data-slot": "chart-active-value-line",
        "data-orientation": derived.orientation,
        "aria-hidden": "true",
        [PART]: "active-value-line",
        [KEY]: dataKey,
        [OWNER]: owner,
        [FOLLOWER_ID]: id,
      })
      .children(
        h.svg
          .attr("aria-hidden", "true")
          .children(
            scope.frame(owner) === null
              ? null
              : svg("line").attrs({ ...chartPart("active-value-rule"), x1: "0", y1: "0", x2: "0", y2: "0" })
          ),
        valueLabel === undefined
          ? null
          : h.span.attrs({ ...chartPart("value-label"), "aria-hidden": "true" }).children(text)
      );
  };
