import { valueGlowWiring } from "@elmeragroup/fuse-core/components/chart/chart-glow";
// The Area part: one series filled down to its baseline, drawn at rest from the same placement
// DrawPlot moves.
import { seriesPaintOf, stackedScaleError } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { hasPathPaint } from "@elmeragroup/fuse-core/components/chart/chart-path-paint";
import type { ChartCurve } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { assertKnownKey, ChartCompositionError } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { seriesOf } from "@elmeragroup/fuse-core/components/chart/layout/series-of";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import type { SvgBuilder } from "./bespoke-svg";
import type { MarkScope } from "./chart-mark-scope";
import { FuseChartArea } from "./chart-marks-area";
import type { AreaVariant } from "./chart-marks-area";
import { CURVE, KEY, OWNER, PART } from "./chart-parts";
import { layoutOf, linePlace } from "./chart-place";
import { underStyle } from "./chart-style";

/** An Area's options. */
export type ChartAreaOptions<Msg, R, K extends string> = {
  /** The layer the area draws in, an `svg`. */
  readonly element?: SvgBuilder<Msg, R> | undefined;
  /**
   * The series the area draws. An unknown key throws `unknown-key`. The area fills from 0, so it
   * throws `baseline-required` under `yBaseline="none"`. It draws the fill only, and a Line on the
   * same key draws its edge. The spans of estimated, bridged and projected readings fill hatched.
   * Series that share a `stack` id stack, each filling from the series below it. A data update moves
   * the area as it moves a Line. A second Area on the same key throws `series-drawn-twice`.
   */
  readonly dataKey: K;
  /**
   * The fill's look. `gradient` fades from the value toward the baseline, and `gradient-reverse`
   * fades the other way. `solid` fills at `--chart-area-opacity`, and `dotted`, `lines` and `hatched`
   * fill with a texture of the series color. Defaults to `gradient`.
   */
  readonly variant?: AreaVariant | undefined;
  /**
   * The d3 curve along the area's edge, as a Line's `curve`. Defaults to `monotone`. `step-after`
   * and `step-before` throw `step-curve-needs-cells` under `xScale="point"`.
   */
  readonly curve?: ChartCurve | undefined;
};

/** The Area part over one layout's keys. */
export type ChartAreaPart<Msg, K extends string> = <R = never>(
  options: ChartAreaOptions<Msg, R, K>
) => SvgBuilder<Msg, R>;

/**
 * The Area part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The Area part.
 */
export const areaPart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartAreaPart<Msg, string> =>
  (options) => {
    const { h, core, derived } = scope;
    const { dataKey, variant = "gradient", curve = "monotone" } = options;
    const element = options.element ?? h.svg;
    assertKnownKey("Chart.Area", derived.config, dataKey);
    scope.plotLayout("Chart.Area", owner);
    scope.inLayout("Chart.Area", owner, dataKey);
    const { baseline } = layoutOf(derived, owner) ?? derived.root;
    if (baseline === "none")
      throw new ChartCompositionError(
        "Chart.Area",
        "baseline-required",
        'draws in a layout with yBaseline="none", but an area encodes its value as the filled height from 0. Keep the zero baseline, or draw a Chart.Line alone.'
      );
    if ((curve === "step-after" || curve === "step-before") && derived.xScaleName === "point")
      throw new ChartCompositionError(
        "Chart.Area",
        "step-curve-needs-cells",
        `draws curve="${curve}" under xScale="point", where slots have no cells to run across. Use xScale="band", xScale="linear" to run each step to the next x, or curve="step".`
      );
    const { model: chartModel, config, orientation } = derived;
    const color = config[dataKey]?.color ?? "chart-1";
    const stacked = chartModel.stacks.some(({ keys }) => keys.includes(dataKey));
    const scaleRule = stackedScaleError("Chart.Area", color, stacked, derived.stackOffset);
    if (scaleRule !== null) throw scaleRule;
    scope.claim("Chart.Area", "area", dataKey);
    const series = seriesOf(chartModel, dataKey);
    const seriesIndex = series?.seriesIndex ?? 0;
    const paint = seriesPaintOf(dataKey, color, series);
    const frame = scope.frame(owner);
    const place =
      frame === null
        ? null
        : linePlace(derived, frame, { key: dataKey, owner, curve, variant: null }, 0, core.id, "area");
    const margins = place?.margins ?? { before: "0px", after: "0px" };
    const paintServer =
      hasPathPaint(paint) && place !== null ? `--_paint-server:url(#${place.prefix}-paint);` : "";
    const glow = place === null ? null : valueGlowWiring(paint, place.prefix);
    return element
      .attrs({
        ...chartPart("area-series"),
        [PART]: "area",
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
        place === null || series === undefined
          ? null
          : FuseChartArea(h, { key: JSON.stringify(["area", owner, dataKey]), props: { place, variant } })
      );
  };
