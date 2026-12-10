// The Bar and BarGroup parts: one series' bars, drawn at rest from the same placement DrawPlot
// moves, and the group that splits a band into sub-bands.
import * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { datumSlots, drawnValues } from "@elmeragroup/fuse-core/components/chart/chart-datum";
import { BAR_GLOW, valueGlowWiring } from "@elmeragroup/fuse-core/components/chart/chart-glow";
import { seriesPaintOf } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import type { ChartDatum } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { barForm, drawnBarVariant } from "@elmeragroup/fuse-core/components/chart/layout/bar-geometry";
import { assertKnownKey, ChartCompositionError } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { seriesOf } from "@elmeragroup/fuse-core/components/chart/layout/series-of";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import type { MarkScope } from "./chart-mark-scope";
import { FuseChartBars, valueGlowFilter } from "./chart-marks";
import { FuseChartColumns } from "./chart-marks-columns";
import { EMPHASIS, EMPHASIS_LABEL, KEY, OWNER, PART, SUB } from "./chart-parts";
import { barPlace, columnsPlace, fillPrefix, layoutOf } from "./chart-place";
import { underStyle } from "./chart-style";
import { svg } from "./chart-svg";
import type { TagBuilder } from "./styled";

/** A Bar's options. */
export type ChartBarOptions<Msg, R, K extends string> = {
  /** The element the series draws in, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** The series the bars draw. A second Bar on the same key throws `series-drawn-twice`. */
  readonly dataKey: K;
  /** The slots to emphasize: `"now"`, `"max"`, `"min"` or x values. */
  readonly emphasis?: ChartDatum | undefined;
  /** The word the option appends to an emphasized slot. Defaults to the dictionary's. */
  readonly emphasisLabel?: string | undefined;
};

/** The Bar part over one layout's keys. */
export type ChartBarPart<Msg, K extends string> = <R = never>(
  options: ChartBarOptions<Msg, R, K>
) => TagBuilder<Msg, R, "div">;

/** A BarGroup's options. */
export type ChartBarGroupOptions<Msg, R, G extends string> = {
  /** The group's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** The keys of the group's sub-bands, in order. */
  readonly series: readonly G[];
};

/** The BarGroup part over one layout's keys. */
export type ChartBarGroupPart<Msg, K extends string> = <const G extends K, R = never, RB = never>(
  options: ChartBarGroupOptions<Msg, R, G>,
  body: (group: { readonly bar: ChartBarPart<Msg, G> }) => ReadonlyArray<View.Input<Msg, RB>>
) => TagBuilder<Msg, R | RB, "div">;

type Group = {
  readonly index: ReadonlyMap<string, number>;
  readonly count: number;
};

/** The overlay a Bar draws over the active slot, hidden until a slot is active. */
const activeBar = (series: string) =>
  new Html.Element<never, never, Html.SvgEvents, Element, string>("polygon").attrs({
    ...chartPart("bar-active"),
    "data-series": series,
    visibility: "hidden",
  });

/**
 * The Bar part of one layout, inside a group or not.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @param group - The enclosing BarGroup's sub-bands, or null.
 * @returns The Bar part.
 */
export const barPart =
  <Msg>(scope: MarkScope<Msg>, owner: string, group: Group | null): ChartBarPart<Msg, string> =>
  (options) => {
    const { h, core, derived } = scope;
    const { dataKey, emphasis, emphasisLabel } = options;
    const element = options.element ?? h.div;
    assertKnownKey("Chart.Bar", derived.config, dataKey);
    scope.plotLayout("Chart.Bar", owner);
    scope.inLayout("Chart.Bar", owner, dataKey);
    scope.claim("Chart.Bar", "columns", dataKey);
    const { baseline } = layoutOf(derived, owner) ?? derived.root;
    if (baseline === "none")
      throw new ChartCompositionError(
        "Chart.Bar",
        "baseline-required",
        'draws in a layout with yBaseline="none", but a bar encodes length from 0. Keep the zero baseline, or draw a Chart.Line.'
      );
    if (derived.xScaleName === "point")
      throw new ChartCompositionError(
        "Chart.Bar",
        "bar-needs-band",
        'draws under xScale="point", where slots have no width. Use the default xScale="band".'
      );
    if (group !== null && !group.index.has(dataKey))
      throw new ChartCompositionError(
        "Chart.Bar",
        "bar-not-in-group",
        `draws ${JSON.stringify(dataKey)} inside a Chart.BarGroup whose series do not list it. Add the key to the group's series, or move the Bar out of the group.`
      );
    const { model: chartModel, config, orientation } = derived;
    const series = seriesOf(chartModel, dataKey);
    const entry = config[dataKey];
    const form = barForm(chartModel, orientation);
    const variant = drawnBarVariant(entry?.barVariant ?? "default", form);
    const paint = seriesPaintOf(dataKey, entry?.color ?? "chart-1", series);
    const seriesIndex = series?.seriesIndex ?? 0;
    const slots =
      emphasis === undefined || series === undefined
        ? []
        : datumSlots(
            { model: chartModel, now: derived.now },
            "Chart.Bar",
            series,
            emphasis,
            drawnValues(chartModel, series)
          );
    const sub =
      group === null ? undefined : `${String(group.index.get(dataKey) ?? 0)} ${String(group.count)}`;
    const scanned = core.model.parts.bars.find((part) => part.key === dataKey && part.owner === owner);
    const frame = scope.frame(owner);
    const prefix = fillPrefix(core.id, { key: dataKey, owner });
    const glow = valueGlowWiring(paint, prefix);
    // Above 100 slots a vertical Bar draws one path per paint step, as React Fuse's path form does.
    const marks = (() => {
      if (scanned === undefined || frame === null) return null;
      if (form === "path") {
        const columns = columnsPlace(derived, frame, scanned, core.id);
        return columns === null
          ? null
          : FuseChartColumns(h, {
              key: JSON.stringify(["columns", owner, dataKey]),
              props: { place: columns },
            });
      }
      const place = barPlace(derived, frame, scanned, core.entering, core.id);
      return place === null
        ? null
        : FuseChartBars(h, { key: JSON.stringify(["bar", owner, dataKey]), props: { place, prefix } });
    })();
    return element
      .attrs({
        ...chartPart("bar-series"),
        [PART]: "bar",
        [KEY]: dataKey,
        [OWNER]: owner,
        [SUB]: sub,
        [EMPHASIS]: slots.length > 0 ? slots.join(" ") : undefined,
        [EMPHASIS_LABEL]: emphasisLabel,
        "data-orientation": orientation,
        "data-variant": variant,
        "data-list": paint.stops === undefined ? undefined : "",
        "data-paint": glow?.paint,
        "data-series": String(seriesIndex),
        "data-emphasis": slots.length > 0 ? "" : undefined,
        "aria-hidden": "true",
      })
      .forward((node) =>
        node.attr(
          "style",
          underStyle(
            `--chart-series-paint:${paint.base};--chart-series:${String(seriesIndex)}${glow === null ? "" : `;--_glow:${glow.url}`}`,
            node.elementAttrs.style
          )
        )
      )
      .children(
        h.svg.children(
          frame === null || glow === null
            ? null
            : svg("defs").children(valueGlowFilter(paint, prefix, frame, BAR_GLOW)),
          marks
        ),
        h.svg.children(activeBar(String(seriesIndex)))
      );
  };

/**
 * The BarGroup part of one layout. Series that share a stack share one sub-band.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The BarGroup part.
 */
export const barGroupPart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartBarGroupPart<Msg, string> =>
  (options, body) => {
    const { h, derived } = scope;
    const element = options.element ?? h.div;
    const index = new Map<string, number>();
    const stackPlace = new Map<string, number>();
    let count = 0;
    for (const key of options.series) {
      assertKnownKey("Chart.BarGroup", derived.config, key);
      scope.inLayout("Chart.BarGroup", owner, key);
      const stack = derived.model.stacks.find(({ keys }) => keys.includes(key))?.id;
      const shared = stack === undefined ? undefined : stackPlace.get(stack);
      if (shared !== undefined) {
        index.set(key, shared);
        continue;
      }
      index.set(key, count);
      if (stack !== undefined) stackPlace.set(stack, count);
      count += 1;
    }
    return element
      .attrs({ "data-slot": "chart-bar-group", [PART]: "bar-group", [OWNER]: owner, "aria-hidden": "true" })
      .children(...body({ bar: barPart(scope, owner, { index, count }) }));
  };
