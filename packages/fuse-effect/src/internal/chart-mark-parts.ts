// The parts that draw in one layout, the chart's own or a Panel's, assembled over one render's
// mark scope. Each part lives in its own `chart-part-*` module.
import type { SvgBuilder } from "./bespoke-svg";
import type { MarkScope } from "./chart-mark-scope";
import type { ChartAreaOptions } from "./chart-part-area";
import { areaPart } from "./chart-part-area";
import type { ChartXAxisOptions, ChartYAxisOptions } from "./chart-part-axes";
import { xAxisPart, yAxisPart } from "./chart-part-axes";
import type { ChartBackgroundPart } from "./chart-part-background";
import { backgroundPart } from "./chart-part-background";
import type { ChartBarGroupPart, ChartBarOptions } from "./chart-part-bar";
import { barGroupPart, barPart } from "./chart-part-bar";
import type { ChartWrapperPart } from "./chart-part-effects";
import { glowPart, revealPart } from "./chart-part-effects";
import type { ChartActiveDotOptions, ChartCrosshairOptions } from "./chart-part-follow";
import { activeDotPart, crosshairPart } from "./chart-part-follow";
import type { ChartGridPart } from "./chart-part-grid";
import { gridPart } from "./chart-part-grid";
import type { ChartLineOptions } from "./chart-part-line";
import { linePart } from "./chart-part-line";
import type { ChartDotsPart, ChartMarkerPart } from "./chart-part-points";
import { dotsPart, markerPart } from "./chart-part-points";
import type { ChartReferenceAreaPart, ChartReferenceLinePart } from "./chart-part-reference";
import { referenceAreaPart, referenceLinePart } from "./chart-part-reference";
import type { ChartSlotLabelPart } from "./chart-part-slot-label";
import { slotLabelPart } from "./chart-part-slot-label";
import type { ChartActiveValueLinePart, ChartActiveValuePart } from "./chart-part-values";
import { activeValueLinePart, activeValuePart } from "./chart-part-values";
import type { TagBuilder } from "./styled";

/** The parts that draw in one layout, the chart's own or a Panel's, scoped to its keys. */
export type ChartMarkParts<Msg, K extends string> = {
  /**
   * The x axis, at the bottom, or at the left edge under `orientation="horizontal"`. Labels never
   * rotate: when long labels do not fit, the axis shows fewer, and a wider axis never shows fewer
   * labels than a narrower one. A label wider than the axis ends in an ellipsis. Under
   * `orientation="horizontal"` the category column takes at most 40% of the chart's width, and a
   * longer label ends in an ellipsis inside it. The tooltip and the table print every label whole.
   * It is hidden from screen readers.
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
   * A dot on the series' point at the active slot: a line's vertex, an area's top edge, or the far
   * end of its bar. It shows only where the series has a reading, in the paint of that reading. A
   * pointer step from one reading to another glides it along the drawn line, or along a straight
   * track through the bars' far ends, which the tooltip's roof holds; a key step, a gap and reduced
   * motion move it at once. During a data update it moves with what it sits on, and when that
   * crossfades, the old dot fades out over the new. It is hidden from screen readers.
   */
  readonly activeDot: <R = never>(options: ChartActiveDotOptions<Msg, R, K>) => SvgBuilder<Msg, R>;
  /** One series' bars. */
  readonly bar: <R = never>(options: ChartBarOptions<Msg, R, K>) => TagBuilder<Msg, R, "div">;
  /** One series as a filled area down to its baseline. */
  readonly area: <R = never>(options: ChartAreaOptions<Msg, R, K>) => SvgBuilder<Msg, R>;
  /** One series as a line. */
  readonly line: <R = never>(options: ChartLineOptions<Msg, R, K>) => SvgBuilder<Msg, R>;
  /**
   * Bars side by side in one band, one sub-band per entry of `series`. Series that share a `stack`
   * share one sub-band. Each Bar inside names a listed key, or it throws `bar-not-in-group`.
   */
  readonly barGroup: ChartBarGroupPart<Msg, K>;
  /**
   * Wraps marks, added as its children, and glows their drawn layer, so the glow follows the mark's
   * curve, group slot and shape. Each bar series casts a halo of its own color at half alpha, and
   * each line or area series one at full alpha. A series a scale or a threshold paints glows
   * through a filter of its own, so each halo takes the color of the mark it surrounds.
   */
  readonly glow: ChartWrapperPart<Msg>;
  /**
   * Wraps lines, areas and dots, added as its children, and shows them at full strength up to the
   * active slot, as a hover trace. Past the active slot they draw at `--chart-hover-dim`, in their
   * own color. With no slot active they draw whole. A pointer step glides the edge on the
   * crosshair's spring; a key step, showing, a commit and reduced motion place it at once.
   */
  readonly reveal: ChartWrapperPart<Msg>;
  /**
   * A dot on every reading of one series, on its Line's or Area's vertices. The dots move with the
   * series' path on a data update, and a dot that an update adds fades in.
   */
  readonly dots: ChartDotsPart<Msg, K>;
  /**
   * A resting dot on one series at the slots `at` selects, such as the current slot, the latest
   * reading or the minimum. It sits on a Line's or an Area's vertex, or at a Bar's tip, and moves
   * with what it sits on during a data update. It is hidden from assistive technology, and the
   * option and its description give its meaning.
   */
  readonly marker: ChartMarkerPart<Msg, K>;
  /**
   * Lines at the value ticks, behind the marks. The line at 0 always draws solid, so negative values
   * hang below a visible zero line. Lines across the value axis sit between the slots, or at the x
   * axis's nice ticks under `xScale="linear"`. Every line is a hairline on the device pixel grid.
   */
  readonly grid: ChartGridPart<Msg>;
  /**
   * A line at one value or one x, such as a price cap. Readers hear it as a visually hidden sentence
   * that always carries the value, in the reference's own place after the plot. Pass the value to
   * the chart's `yInclude` when it may sit outside the data, because the chart never reads its
   * parts' values, and a development build warns with `reference-outside-domain` when it does. It
   * moves with the marks on a data update, and on a vertical chart its label stacks clear of the
   * other references' labels in its layout.
   */
  readonly referenceLine: ChartReferenceLinePart<Msg>;
  /**
   * A band between two values or two x values, such as a tariff step. Readers hear it as a visually
   * hidden sentence with the range. Both ends are inclusive.
   */
  readonly referenceArea: ChartReferenceAreaPart<Msg>;
  /**
   * A decorative pattern behind the marks, in the border role. A blurred alpha mask fades it out
   * toward the plot's edges, so the pattern shows most in the plot's middle. It is plot output that
   * readers skip. Draw it before the marks, since a layer paints in its part's place.
   */
  readonly background: ChartBackgroundPart<Msg>;
  /**
   * The value at the active slot, or the `fallback` value while nothing is active, as plot output
   * above the active bar's far end or the series' point. It moves with the pointer, and with the
   * bars on a data update, its old text crossfading out with the path it sits on. Readers skip it;
   * for the Headline's exposed value, use `headlineValue`.
   */
  readonly activeValue: ChartActiveValuePart<Msg, K>;
  /**
   * A line across the plot at the active value. `valueLabel` adds the value as a pill at the value
   * axis. It moves with the pointer, and with the bars on a data update.
   */
  readonly activeValueLine: ChartActiveValueLinePart<Msg, K>;
  /**
   * The active slot's label as a pill on the x axis. It moves along the axis to the active slot and
   * prints the slot in `format`, and the tick labels under it fade out until it moves on. Each part
   * of the label, such as a day or a month, rolls to its new value, so a part that keeps its value
   * stays still, and the pill glides and resizes on a spring. A key step moves and resizes the pill
   * and swaps its parts at once. Above 60 labels it prints one label, written at once. It is plot
   * output that screen readers skip, and they hear the slot from the focused option. The server
   * renders none of it, and neither does a horizontal chart, whose axis prints every category.
   */
  readonly slotLabel: ChartSlotLabelPart<Msg>;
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
  area: areaPart(scope, owner),
  barGroup: barGroupPart(scope, owner),
  glow: glowPart(scope),
  reveal: revealPart(scope, owner),
  dots: dotsPart(scope, owner),
  marker: markerPart(scope, owner),
  grid: gridPart(scope, owner),
  referenceLine: referenceLinePart(scope, owner),
  referenceArea: referenceAreaPart(scope, owner),
  background: backgroundPart(scope, owner),
  activeValue: activeValuePart(scope, owner),
  activeValueLine: activeValueLinePart(scope, owner),
  slotLabel: slotLabelPart(scope, owner),
});
