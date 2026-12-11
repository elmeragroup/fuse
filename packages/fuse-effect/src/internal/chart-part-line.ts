import { valueGlowWiring } from "@elmeragroup/fuse-core/components/chart/chart-glow";
// The Line part: one series as a line, drawn at rest from the same placement DrawPlot moves.
import { seriesPaintOf, stackedScaleError } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { hasPathPaint } from "@elmeragroup/fuse-core/components/chart/chart-path-paint";
import type { ChartCurve } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { assertKnownKey, ChartCompositionError } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { seriesOf } from "@elmeragroup/fuse-core/components/chart/layout/series-of";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import type { SvgBuilder } from "./bespoke-svg";
import type { MarkScope } from "./chart-mark-scope";
import { FuseChartLine } from "./chart-marks";
import { CURVE, KEY, OWNER, PART } from "./chart-parts";
import { linePlace } from "./chart-place";
import { underStyle } from "./chart-style";

/** A Line's options. */
export type ChartLineOptions<Msg, R, K extends string> = {
  /** The layer the line draws in, an `svg`. */
  readonly element?: SvgBuilder<Msg, R> | undefined;
  /**
   * The series the line draws. A missing reading leaves a gap, and a reading between two gaps draws
   * a dot. Config `missing: "connect"` bridges a gap with a dashed segment instead. The segments
   * that touch an estimated reading and the tail from config `projectedFrom` draw dashed too. A
   * second Line on the same key throws `series-drawn-twice`.
   *
   * A data update moves the line to its new readings. An update that appends a reading and drops
   * the first slides the line along the axis, one that shares no slot pairs the old and new
   * readings by position, and any other change of slots crossfades. Above 2,000 slots in the window,
   * the line draws the lowest, highest, first and last reading of each pixel column.
   */
  readonly dataKey: K;
  /**
   * The line's look. `dashed` dashes the whole line, `flowing` runs its dashes along it, which
   * reduced motion stops, and `quiet` draws a thin, faint line for a reference series such as last
   * year. Defaults to `default`.
   */
  readonly variant?: "default" | "dashed" | "flowing" | "quiet" | undefined;
  /**
   * The d3 curve through the readings. Defaults to `monotone`, which stays monotone along the
   * category axis. `step-after` and `step-before` run each reading across its whole cell under
   * `xScale="band"`, and throw `step-curve-needs-cells` under `"point"`.
   */
  readonly curve?: ChartCurve | undefined;
};

/** The Line part over one layout's keys. */
export type ChartLinePart<Msg, K extends string> = <R = never>(
  options: ChartLineOptions<Msg, R, K>
) => SvgBuilder<Msg, R>;

/**
 * The Line part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The Line part.
 */
export const linePart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartLinePart<Msg, string> =>
  (options) => {
    const { h, core, derived } = scope;
    const { dataKey, variant = "default", curve = "monotone" } = options;
    const element = options.element ?? h.svg;
    assertKnownKey("Chart.Line", derived.config, dataKey);
    scope.plotLayout("Chart.Line", owner);
    scope.inLayout("Chart.Line", owner, dataKey);
    if ((curve === "step-after" || curve === "step-before") && derived.xScaleName === "point")
      throw new ChartCompositionError(
        "Chart.Line",
        "step-curve-needs-cells",
        `draws curve="${curve}" under xScale="point", where slots have no cells to run across. Use xScale="band", xScale="linear" to run each step to the next x, or curve="step".`
      );
    const { model: chartModel, config, orientation } = derived;
    const color = config[dataKey]?.color ?? "chart-1";
    const stacked = chartModel.stacks.some(({ keys }) => keys.includes(dataKey));
    const scaleRule = stackedScaleError("Chart.Line", color, stacked, derived.stackOffset);
    if (scaleRule !== null) throw scaleRule;
    scope.claim("Chart.Line", "line", dataKey);
    const series = seriesOf(chartModel, dataKey);
    const seriesIndex = series?.seriesIndex ?? 0;
    const paint = seriesPaintOf(dataKey, color, series);
    const frame = scope.frame(owner);
    // A quiet line strokes 1 px and every other look 2 px, until DrawPlot reads its style.
    const width = core.model.strokes[JSON.stringify([owner, dataKey])] ?? (variant === "quiet" ? 1 : 2);
    const place =
      frame === null
        ? null
        : linePlace(derived, frame, { key: dataKey, owner, curve, variant }, width, core.id);
    const margins = place?.margins ?? { before: "0px", after: "0px" };
    const paintServer =
      hasPathPaint(paint) && place !== null ? `--_paint-server:url(#${place.prefix}-paint);` : "";
    const glow = place === null ? null : valueGlowWiring(paint, place.prefix);
    return element
      .attrs({
        ...chartPart("line-series"),
        [PART]: "line",
        [KEY]: dataKey,
        [OWNER]: owner,
        [CURVE]: curve,
        "data-orientation": orientation,
        "data-variant": variant,
        "data-series": String(seriesIndex),
        "data-paint": glow?.paint,
        "aria-hidden": "true",
      })
      .forward((node) =>
        node.attr(
          "style",
          underStyle(
            `--chart-series-paint:${paint.base};--chart-series:${String(seriesIndex)};${paintServer}--_run-before:${margins.before};--_run-after:${margins.after}${glow === null ? "" : `;--_glow:${glow.url}`}`,
            node.elementAttrs.style
          )
        )
      )
      .children(
        place === null
          ? null
          : FuseChartLine(h, { key: JSON.stringify(["line", owner, dataKey]), props: { place } })
      );
  };
