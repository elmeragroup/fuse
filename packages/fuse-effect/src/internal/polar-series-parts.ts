// The parts a radar and a clock share, as React Fuse's `Chart.Legend`, `LegendToggleGroup`, `Empty`,
// `Headline`, `Takeaway`, `Background`, the series Table and the polar Tooltip serve both families:
// the figure with its listbox and status, over the shared series readout of their slots.
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import type { SeriesModel } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";

import type { SvgBuilder } from "./bespoke-svg";
import type { ChartIconConfig, ChartLegendOptions, ChartLegendToggleGroupOptions } from "./chart-legend";
import { backgroundOf } from "./chart-part-background";
import type { ChartBackgroundOptions } from "./chart-part-background";
import type { ChartTableOptions } from "./chart-table";
import type { PolarCore } from "./polar-core";
import { polarParts } from "./polar-item-parts";
import type {
  ChartPolarTooltipOptions,
  PieChartEmptyOptions,
  PieChartHeadlineOptions,
  PieChartTakeawayOptions,
} from "./polar-item-parts";
import { polarSeriesReadout, seriesTablePortOf } from "./polar-readout";
import type { TagBuilder } from "./styled";

/** What a radar's and a clock's `view` receive beside their own marks. */
export type PolarSeriesParts<Msg> = {
  /**
   * The figure: the description, the instructions, the aspect-locked frame with the cell's listbox,
   * then `body`, the chart's parts, and the status region.
   */
  readonly root: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    element: TagBuilder<Msg, R, "figure">,
    ...body: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "figure">;
  /** Fuse Empty in the plot cell, shown when no slot holds a reading. While any does, it draws nothing. */
  readonly empty: <R = never, RC = never>(
    options?: PieChartEmptyOptions<Msg, R, RC>
  ) => TagBuilder<Msg, R | RC, "div"> | null;
  /**
   * The key figure above the chart. Add its children with `.children`. The headline's own text
   * takes the theme's heading 2 role, and every child after the first takes the small muted
   * paragraph role.
   */
  readonly headline: <R = never>(options?: PieChartHeadlineOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /** The takeaway in words. Fuse never writes one. It takes the theme's default paragraph role. */
  readonly takeaway: <R = never>(options: PieChartTakeawayOptions<Msg, R>) => TagBuilder<Msg, R, "p">;
  /** One of core's tiles repeated behind the marks, faded out toward the plot's edges. Readers skip it. */
  readonly background: <R = never>(options?: ChartBackgroundOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * The legend: one entry per config key, with its swatch and label by default. `series` names the
   * keys to list instead. The list is visible text, so screen readers read it, and its swatches are
   * decoration.
   */
  readonly legend: <R = never>(options?: ChartLegendOptions<Msg, R, string>) => TagBuilder<Msg, R, "ul">;
  /**
   * Fuse's ToggleGroup over the chart's `selectedKey`: one toggle per series. Each asks for its key
   * through `RequestedSelectedKey` with reason `"legend"`, and pressing the pressed toggle asks for
   * none. While the group is drawn, Enter on an option and a press on the plot select the focused
   * series too. Each change is announced through the chart's status region, and hovering or focusing
   * a toggle highlights its series.
   */
  readonly legendToggleGroup: <R = never>(
    options?: ChartLegendToggleGroupOptions<Msg, R, string>
  ) => View.Content<Msg, R>;
  /**
   * A "Vis som tabell" button and the chart's slots as a table, one column per series, which stays
   * in the accessibility tree while it is visually collapsed. An empty chart draws none.
   */
  readonly table: <R = never>(options?: ChartTableOptions<Msg, R>) => TagBuilder<Msg, R, "div"> | null;
  /**
   * The popup over the active option, with one row per series, in a side lane beside the dial at the
   * height where the hand meets the outer ring, moving with the hand. A pointer step that leaps across
   * the dial fades it in where the step lands, as a change of lane does, and a key step moves it at
   * once. A side lane takes it only when the lane's room holds its content; otherwise it rests below
   * the dial and its labels, or above the chart where below would leave the viewport. It may reach
   * past the chart's box and stays inside the viewport, but it never covers its dial, its labels or
   * its title. Escape closes it and keeps the reader's place. Screen readers skip it and read the
   * same values from the option.
   */
  readonly tooltip: <R = never, RB = never>(
    options?: ChartPolarTooltipOptions<Msg, R, RB>
  ) => View.Content<Msg, R | RB>;
  /** The active slot's index, or null while none is active. */
  readonly active: number | null;
};

/**
 * The parts a radar and a clock share, of one render.
 *
 * @param h - The view helper.
 * @param core - The polar core's parts.
 * @param polar - The chart's series model.
 * @param icons - The consumer's config, whose icons the model leaves out.
 * @param labelledBy - The heading's id that names the chart, if any.
 * @returns The shared parts.
 */
export const seriesParts = <Msg>(
  h: Html.H<Msg>,
  core: Component.Headless.Parts<typeof PolarCore>,
  polar: SeriesModel,
  icons: ChartIconConfig,
  labelledBy: string | undefined
): PolarSeriesParts<Msg> => {
  let backgrounds = 0;
  return {
    ...polarParts(
      h,
      core,
      polarSeriesReadout(core, polar),
      seriesTablePortOf(core, polar.table),
      icons,
      labelledBy
    ),
    background: (options) => {
      backgrounds += 1;
      return backgroundOf(h, `${core.id}-bg-${String(backgrounds)}`.replace(/[^\w-]/gu, "_"), options);
    },
  };
};
