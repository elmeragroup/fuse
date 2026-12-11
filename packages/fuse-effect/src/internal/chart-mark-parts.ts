// The parts that draw in one layout, the chart's own or a Panel's, assembled over one render's
// mark scope. Each part lives in its own `chart-part-*` module.
import type { SvgBuilder } from "./bespoke-svg";
import type { MarkScope } from "./chart-mark-scope";
import type { ChartXAxisOptions, ChartYAxisOptions } from "./chart-part-axes";
import { xAxisPart, yAxisPart } from "./chart-part-axes";
import type { ChartBarGroupPart, ChartBarOptions } from "./chart-part-bar";
import { barGroupPart, barPart } from "./chart-part-bar";
import type { ChartActiveDotOptions, ChartCrosshairOptions } from "./chart-part-follow";
import { activeDotPart, crosshairPart } from "./chart-part-follow";
import type { ChartLineOptions } from "./chart-part-line";
import { linePart } from "./chart-part-line";
import type { TagBuilder } from "./styled";

/** The parts that draw in one layout, the chart's own or a Panel's, scoped to its keys. */
export type ChartMarkParts<Msg, K extends string> = {
  /**
   * The x axis, at the bottom, or at the left edge under `orientation="horizontal"`. Labels never
   * rotate: when long labels do not fit, the axis shows fewer, and a wider axis never shows fewer
   * labels than a narrower one. It is hidden from screen readers.
   */
  readonly xAxis: <R = never>(options?: ChartXAxisOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /** The value axis, with d3 nice ticks over the layout's value domain. */
  readonly yAxis: <R = never>(options?: ChartYAxisOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /**
   * The marker of the active slot. Draw one in each Panel that needs one: the Crosshairs of several
   * Panels share one active slot, so they move as one. The chart moves it by writing its geometry,
   * so a pointer move renders nothing. The band covers the same pixel columns as the focused option.
   */
  readonly crosshair: <R = never>(options?: ChartCrosshairOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * A dot on the series' point at the active slot: a line's vertex, or the far end of its bar. It
   * shows only where the series has a reading, in the paint of that reading. During a data update it
   * moves with the bar or the line it sits on. It is hidden from screen readers.
   */
  readonly activeDot: <R = never>(options: ChartActiveDotOptions<Msg, R, K>) => SvgBuilder<Msg, R>;
  /** One series' bars. */
  readonly bar: <R = never>(options: ChartBarOptions<Msg, R, K>) => TagBuilder<Msg, R, "div">;
  /** One series as a line. */
  readonly line: <R = never>(options: ChartLineOptions<Msg, R, K>) => SvgBuilder<Msg, R>;
  /**
   * Bars side by side in one band, one sub-band per entry of `series`. Series that share a `stack`
   * share one sub-band. Each Bar inside names a listed key, or it throws `bar-not-in-group`.
   */
  readonly barGroup: ChartBarGroupPart<Msg, K>;
};

/**
 * The parts of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The layout's parts.
 */
export const markParts = <Msg>(scope: MarkScope<Msg>, owner: string): ChartMarkParts<Msg, string> => ({
  activeDot: activeDotPart(scope, owner),
  crosshair: crosshairPart(scope, owner),
  xAxis: xAxisPart(scope, owner),
  yAxis: yAxisPart(scope, owner),
  bar: barPart(scope, owner, null),
  line: linePart(scope, owner),
  barGroup: barGroupPart(scope, owner),
});
