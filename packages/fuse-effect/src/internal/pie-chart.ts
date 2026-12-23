/**
 * Fuse's PieChart for Effect UI: React Fuse's `PieChart.Root` and its parts, drawn from the same
 * core modules.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: the kit has no chart module, so this is a headless component in the kit's style.
 *   `props` holds Root's data props, and the consumer's model holds the selected category: every
 *   change is a `RequestedSelectedKey` event with its `reason`, which the consumer stores and passes
 *   back as `selectedKey`.
 * - Runtime: one mount on the frame runs React Fuse's polar Root: the motion loop, the entrance once
 *   the cell comes into view, `data-entering` for the entrance's span, the active state on the
 *   figure, and each slice as a mark of its own, which sweeps in on its own stagger, tweens to new
 *   data over 480 ms, and leaves as a ghost that collapses onto its neighbor's seam. The pie's frame
 *   paints every slice of a frame together through the rim floor, and reduced motion draws every
 *   slice at rest at once.
 * - Parts and their `data-slot`: `root` (`pie-chart`), `pie`, `track`, `labels`, `glow`,
 *   `background`, `center`, `centerValue`, `centerShare`, `centerMax`, `centerLabel`, `centerName`,
 *   `empty`, `headline`, `takeaway`, `legend`, `legendToggleGroup`, `table` and `tooltip`, with React
 *   Fuse's markup, `data-slot`s and `chart.css`. `PieChartSkeleton` stands in for the chart while
 *   it loads.
 * - Labels and glow: the runtime places the labels from their measured boxes and moves them with
 *   their slices' frames, and paints each glow with its slice's path in every frame, through core's
 *   `bindPieLabels` and the pie frame's mirror, as React Fuse's parts do.
 * - The center's digits roll, and a key step or a hover step less than 150 ms after the last one
 *   swaps them at once.
 * - Server render: the view draws every slice at rest, so the first paint matches React Fuse's
 *   server HTML, and the stylesheet hides the slices until the entrance writes `data-drawn`.
 * - Tab stop: the current option enters the tab order once the browser measures and draws the
 *   plot, as in React Fuse.
 * - Names: the figure is named by the required `label` or `labelledBy`; the plot is one listbox with
 *   one option per keyboard step, named as React Fuse names them. A pointer anywhere in the cell
 *   picks the slice under its angle.
 *
 * **Decided differences from React Fuse**
 *
 * - The consumer owns selection: there is no `defaultSelectedKey`.
 * - A category's `icon` is an icon function, such as `Lightning`, where React Fuse takes an element.
 * - `intro` is a prop, where React Fuse reads `data-intro` off the figure.
 * - The tracks never grow in on the first entrance: the kit gives a mount no way to tell hydration
 *   from a fresh mount, so the figure takes `data-grow` only when a chart that has played its
 *   entrance leaves its empty state.
 * - `center` takes its content after its element, `takeaway` takes its sentence as `text`, and
 *   `empty` takes its body as `content`, where React Fuse takes children. `empty` returns `null`
 *   while the chart holds data. `centerName` takes its idle text as `text`.
 * - Each closed part takes its layer's element in `element`, such as `h.svg.class("…")`, where React
 *   Fuse takes `className` and `style`.
 * - The Pie names its corner in a private `data-chart-corner` attribute, the Labels their position
 *   in `data-chart-position` and a Glow its category in `data-chart-series-key`, which the runtime
 *   reads.
 * - `labels` takes its template as `content`, a function of each slice's legend entry, where React
 *   Fuse takes children that read the slice from context.
 * - A swap draws the center's digits fresh, so a key step to an item that prints the same number
 *   ends a roll in flight at its target, where React Fuse leaves that roll running.
 * - The tooltip's positioner is a popover inside the figure, which the polar Root's runtime puts on
 *   its lane's corner with the kit's `Positioning.place`, where React Fuse hands the corner to Base
 *   UI as a virtual anchor. The positioner lands there at once, so the popup's placement hold waits
 *   only for its content to be measured.
 * - Escape closes the topmost open layer, so a tooltip in a dialog closes before the dialog does,
 *   and two open tooltips close one by one. In React Fuse, one Escape closes them all while focus is
 *   outside the plot.
 * - A thrown `ChartCompositionError` fails the chart's core, which Effect UI logs, and the chart
 *   shows the fallback its caller gives, where React Fuse's reaches the nearest error boundary.
 *
 * @module
 */
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { pieModel } from "@elmeragroup/fuse-core/components/chart/chart-polar-item";
import { pieDrawingIn } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { ItemModel, PieDrawing } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type {
  ChartCategoryKey,
  ChartQualityKey,
  ChartRowOf,
  ChartSeriesKey,
  ValueFormat,
} from "@elmeragroup/fuse-core/components/chart/chart-types";
import { arcPath } from "@elmeragroup/fuse-core/components/chart/layout/arc-path";
import {
  boxPercent,
  parseSweep,
  viewBoxOf,
} from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { TRACK_GROW, TRACK_GROW_DURATION } from "@elmeragroup/fuse-core/components/chart/layout/polar-motion";
import {
  nominalPieLabels,
  pieLabelCrowded,
  pieLeaderPoints,
} from "@elmeragroup/fuse-core/components/chart/pie-chart-labels";
import { lookOf, restPath, targetsOf } from "@elmeragroup/fuse-core/components/chart/pie-chart-marks";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { POP_DURATION, POP_EASING } from "@elmeragroup/fuse-core/dom/chart/chart-pie-frame";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import type { SvgBuilder } from "./bespoke-svg";
import type { ChartConfig } from "./chart-config";
import { legendEntries } from "./chart-legend";
import type { ChartLegendEntry } from "./chart-legend";
import type { ChartName } from "./chart-model";
import { styleOf, withOwnStyle } from "./chart-style";
import { svg } from "./chart-svg";
import { DEFAULT_LOCALE, makeLocaleReader } from "./locale-reader";
import { PolarCore } from "./polar-core";
import { PIE_CORNER, PIE_LABELS_POSITION } from "./polar-draw-pie";
import { createKeptModels, hatch, itemParts, layerAttrs } from "./polar-item-parts";
import type { PolarItemParts, PolarLayerOptions } from "./polar-item-parts";
import type { PolarEvents } from "./polar-model";
import { itemReadout } from "./polar-readout";
import { attributed } from "./styled";
import type { TagBuilder } from "./styled";

const LocaleReader = makeLocaleReader("PieChart");

/** Root's props, as React Fuse's `PieChart.Root` takes them. */
export type PieChartProps<Row extends ChartRowOf<Row>, C extends ChartConfig> = {
  /**
   * The rows, one per slice, drawn in data order from `startAngle`, clockwise. Sort the rows to put
   * the largest slice first. A negative value throws `negative-polar-value`. A data update tweens
   * the slices to their new angles, and a slice that leaves collapses into its neighbor's seam.
   * Every value above 0 keeps at least one device pixel of rim, and the labels, the tooltip and
   * the table keep the true value. With no value above 0 the chart shows `empty` and has no tab
   * stop. With JavaScript off or in print the whole chart shows at once.
   */
  readonly data: readonly Row[];
  /**
   * One entry per category, keyed by category value. Each entry takes `label`, `color` and
   * optionally `format` and `icon`, and its colors are `ChartPolarColor` roles. Root's `qualityKey`
   * names the quality column.
   */
  readonly config: C;
  /** The column that names each slice. */
  readonly nameKey: ChartCategoryKey<Row>;
  /** The column that sizes each slice. */
  readonly valueKey: ChartSeriesKey<Row>;
  /**
   * The column that holds each slice's `ChartQuality`. An estimated slice draws hatched, a missing
   * one draws no arc, and the table names each slice's quality.
   */
  readonly qualityKey?: ChartQualityKey<Row> | undefined;
  /** The value format. A category's config `format` overrides it. */
  readonly valueFormat?: ValueFormat | undefined;
  /** A fraction of the outer radius. 0 draws a pie, and the Figma donut uses 0.62. */
  readonly innerRadius?: number | undefined;
  /** Degrees between slices. A negative value overlaps neighbors. */
  readonly padAngle?: number | undefined;
  /**
   * Degrees from 12 o'clock, clockwise, where the first slice starts. An angle that is not a finite
   * number, here or in `endAngle`, throws `invalid-sweep`.
   */
  readonly startAngle?: number | undefined;
  /**
   * Degrees from 12 o'clock, clockwise, where the last slice ends. The chart keeps the aspect of
   * the sweep's bounding box, so a semicircle from -90 to 90 is twice as wide as it is tall.
   */
  readonly endAngle?: number | undefined;
  /**
   * Turns the sweep into a gauge, where the slices fill their total's share of `max` and `track`
   * draws the rest. A total above `max` fills the whole sweep and sets `data-over-max`, and the
   * texts keep the true value.
   */
  readonly max?: number | undefined;
  /**
   * The most slices drawn. Past it the smallest rows fold into one Other slice, which comes last and
   * prints `otherLabel` with the number of categories it holds. The table lists every row unfolded.
   * Defaults to 6.
   */
  readonly maxSlices?: number | undefined;
  /** The Other slice's label. Defaults to the dictionary's "Annet". */
  readonly otherLabel?: string | undefined;
  /**
   * The slice that is active before any pointer or key moves. A folded category activates Other.
   * Root reads the key once, at mount. If no row holds the category yet, its slice turns active
   * when a row first does, unless a reader has already moved the active slice.
   */
  readonly defaultActiveKey?: (keyof C & string) | undefined;
  /** The selected category, which the others dim against, or null. */
  readonly selectedKey?: (keyof C & string) | null | undefined;
  /**
   * `"none"` turns off the entrance, which sweeps the slices in the first time the chart comes into
   * view.
   */
  readonly intro?: "none" | undefined;
  /** Replaces the generated description verbatim. */
  readonly description?: string | undefined;
  /** The locale. Defaults to the nearest `LocaleProvider`'s, else `en-US`. */
  readonly locale?: SupportedLocale | undefined;
};

/** The chart's name: a label, a heading's id, or both. */
export type PieChartName = ChartName;

/** The Pie's options. */
export type PieChartPieOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /**
   * The slices' corner radius as a fraction of the outer radius, from 0 to 0.5. It is a fraction
   * because the plot keeps its aspect.
   */
  readonly cornerRadius?: number | undefined;
};

/** What a pie's `view` receives. */
export type PieChartParts<Msg> = PolarItemParts<Msg> & {
  /**
   * The slices, drawn in data order from `startAngle`, clockwise, Other last. A slice that holds a
   * role list paints from the rim to the hole along its bisector, the list's tip at the rim. The
   * active slice pops `--chart-slice-pop` along its bisector on a spring, and the rest dim to
   * `--chart-hover-dim`. A selected or highlighted category dims the rest too. Every finite reading
   * above 0 keeps at least one device pixel of rim.
   */
  readonly pie: <R = never>(options?: PieChartPieOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * The unfilled sweep behind a gauge pie: the whole sweep from `startAngle` to `endAngle`, with the
   * Pie's `cornerRadius`, which the slices fill only to their total's share of `max`. It draws at
   * once, before the slices' entrance.
   */
  readonly track: <R = never>(options?: PolarLayerOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * One label per slice, HTML placed in percentages of the dial's box, so the server's markup holds
   * at any width. As the slices sweep in or tween to new data, each label and its leader follow
   * their slice, and an inside label's value and share read in the slice's on-color.
   */
  readonly labels: <R = never, RC = never>(
    options?: PieChartLabelsOptions<Msg, R, RC>
  ) => TagBuilder<Msg, R | RC, "div">;
};

/** The Labels' options: where they sit, their layer and the template each label renders. */
export type PieChartLabelsOptions<Msg, R, RC> = {
  /** The labels' layer, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * Where each label sits. `"outside"` draws a leader from the rim and takes a gutter beside the dial.
   * An inside label draws outside its slice when the slice's role has no on-color role, such as a
   * sequential step, or when its box does not fit the slice. Outside labels that do not fit beside
   * the dial hide, those of the smallest slices first, and each hidden value still shows in the
   * tooltip, the legend and the data table.
   */
  readonly position?: "inside" | "outside" | undefined;
  /**
   * A template each label renders from its slice's legend entry. Defaults to the entry's label and
   * share.
   */
  readonly content?: ((entry: ChartLegendEntry<Msg>) => ReadonlyArray<View.Input<Msg, RC>>) | undefined;
};

/** A pie's options. */
export type PieChartOptions<Msg, Row extends ChartRowOf<Row>, C extends ChartConfig, RV> = PieChartName & {
  /** The chart's key, unique among the charts in the same view. One in a view needs none. */
  readonly key?: string | undefined;
  readonly props: PieChartProps<Row, C>;
  readonly onEmit?: ((event: PolarEvents) => NoInfer<Msg> | undefined) | undefined;
  readonly view: (pie: PieChartParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  /**
   * Shown in place of the chart while it fails, until its `key` changes, such as for a
   * `ChartCompositionError` its props throw. Without it, the failed chart is blank.
   */
  readonly fallback?: (() => View.Content<NoInfer<Msg>, never>) | undefined;
};

/** The paint servers a pie's slices name: a hatch for an estimated slice, a gradient for a role list. */
const pieDefs = (pie: PieDrawing, prefix: string) =>
  svg("defs").children(
    ...pie.slices.map((slice, index) => {
      const id = `${prefix}-paint-${String(index)}`;
      if (slice.quality === "estimated") return hatch(id, slice.paint);
      if (slice.stops === undefined) return null;
      const stops = slice.stops.toReversed();
      return svg("radialGradient")
        .key(slice.key)
        .attrs({ id, gradientUnits: "userSpaceOnUse", cx: "0", cy: "0", r: "1" })
        .children(
          // A role list may name a role twice, so a stop's place keys it.
          ...stops.map((stop, place) =>
            svg("stop")
              .key(String(place))
              .attrs({
                offset: String(
                  pie.innerRadius + ((1 - pie.innerRadius) * place) / Math.max(1, stops.length - 1)
                ),
                style: `--_stop:${stop}`,
              })
          )
        );
    })
  );

/** The pie layer's spring, which the pop's transition reads. */
const POP_STYLE = styleOf([
  ["--_spring-duration", POP_DURATION],
  ["--_spring-easing", POP_EASING],
]);

/** The pie models this family keeps, by rows and inputs. */
const keptPies = createKeptModels<ItemModel>();

/**
 * The pie's model, the same object for the same rows and inputs, so the core re-renders nothing
 * and the runtime places nothing when only the active slice or the selection changes.
 */
const pieModelOf = <Row extends ChartRowOf<Row>, C extends ChartConfig>(
  props: PieChartProps<Row, C>,
  locale: SupportedLocale,
  name: string | undefined
): ItemModel => {
  const {
    data,
    config,
    nameKey,
    valueKey,
    qualityKey,
    valueFormat,
    innerRadius = 0,
    padAngle = 0,
    startAngle = 0,
    endAngle = 360,
    max,
    maxSlices = 6,
    otherLabel,
  } = props;
  const key = JSON.stringify([
    config,
    nameKey,
    valueKey,
    qualityKey,
    valueFormat,
    innerRadius,
    padAngle,
    startAngle,
    endAngle,
    max,
    maxSlices,
    otherLabel,
    locale,
    name,
  ]);
  return keptPies(data, key, config, () =>
    pieModel({
      rows: data,
      config,
      nameKey,
      valueKey,
      qualityKey,
      valueFormat,
      sweep: parseSweep("PieChart.Root", startAngle, endAngle),
      locale,
      name,
      part: "PieChart.Root",
      maxSlices,
      innerRadius,
      padAngle,
      max,
      otherLabel,
    })
  );
};

/**
 * A pie or donut chart: slices in data order from 12 o'clock, clockwise, and past `maxSlices` the
 * smallest rows folded into one Other slice. The entrance sweeps slice i in from 100 ms + i ·
 * `--chart-stagger` over `--chart-intro`, both read from the figure's style.
 *
 * @param h - The view helper.
 * @param options - The data props, the name, the events and the view that draws the parts.
 * @returns The chart's locale reader around its core.
 */
export const PieChart = <Msg, Row extends ChartRowOf<Row>, const C extends ChartConfig, RV = never>(
  h: Html.H<Msg>,
  options: PieChartOptions<Msg, Row, C, RV>
) => {
  const { key, props, onEmit, view, label, labelledBy, fallback } = options;
  return LocaleReader<Msg, RV, never>(h, {
    key,
    fallback,
    view: (reader) => {
      const locale = props.locale ?? reader.locale ?? DEFAULT_LOCALE;
      const polar = pieModelOf(props, locale, label);
      return PolarCore<Msg, RV, never>(h, {
        props: {
          polar,
          selectedKey: props.selectedKey ?? null,
          defaultActive: props.defaultActiveKey ?? null,
          intro: props.intro !== "none",
          description: props.description,
          label,
          labelledBy,
        },
        onEmit,
        fallback,
        view: (core) => {
          const { id, box } = core;
          const pie = pieDrawingIn(polar, "PieChart.Pie");
          const parts: PieChartParts<Msg> = {
            ...itemParts(h, core, polar, props.config, pie.innerRadius, labelledBy),
            labels: (options = {}) => {
              const { position = "inside", content } = options;
              const { entryOf } = legendEntries(h, itemReadout(core, polar.reader.source), props.config);
              // The server places every label from the width table at the cell's nominal size,
              // within the room above and below it, and asks for the gutter beside the dial that
              // the labels it shows need. The runtime places them again from their measured boxes.
              const { placed, room } = nominalPieLabels(pie, box, position);
              const draw = content ?? ((entry: ChartLegendEntry<Msg>) => [entry.label(), " ", entry.share()]);
              return attributed(options.element ?? h.div, {
                "data-slot": "pie-chart-labels",
                "data-polar-layer": "",
                "data-polar-mark": "",
                "data-outside": placed.some((at) => at?.placement === "outside") ? "" : undefined,
                "data-room": room === undefined ? undefined : String(room),
                "aria-hidden": "true",
                [PIE_LABELS_POSITION]: position,
              }).children(
                svg("svg")
                  .attrs({ "data-part": "leaders", viewBox: viewBoxOf(box), focusable: "false" })
                  .children(
                    ...pie.slices.map((slice, index) => {
                      const points = pieLeaderPoints(placed[index]);
                      return svg("polyline")
                        .key(slice.key)
                        .attrs({
                          ...chartPart("pie-leader"),
                          "data-index": String(index),
                          points,
                          visibility: points === "" ? "hidden" : undefined,
                        });
                    })
                  ),
                ...pie.slices.map((slice, index) => {
                  const at = placed[index];
                  if (at === null || at === undefined) return null;
                  const [left, top] = boxPercent(box, at.x, at.y);
                  return h.span
                    .key(slice.key)
                    .attrs({
                      ...chartPart("pie-label"),
                      "data-index": String(index),
                      "data-placement": at.placement,
                      "data-side": at.placement === "outside" ? at.side : undefined,
                      "data-crowded": pieLabelCrowded(at) ? "" : undefined,
                      style: styleOf([
                        ["--_x", left],
                        ["--_y", top],
                        ["--_on", `var(--${slice.role}-foreground)`],
                      ]),
                    })
                    .children(...draw(entryOf(slice.key, null)));
                })
              );
            },
            pie: (options = {}) => {
              const { cornerRadius = 0 } = options;
              const look = lookOf(pie, cornerRadius);
              const targets = targetsOf(pie);
              const prefix = `${id}-pie`;
              return withOwnStyle(
                attributed(options.element ?? h.svg, {
                  "data-slot": "pie-chart-pie",
                  ...layerAttrs(box),
                  "data-polar-mark": "",
                  "data-over-max": pie.over ? "" : undefined,
                  [PIE_CORNER]: String(look.cornerRadius),
                }),
                POP_STYLE
              ).children(
                pieDefs(pie, prefix),
                ...pie.slices.map((slice, index) => {
                  const target = targets[index] ?? ([pie.fill.start, pie.fill.start] as const);
                  const fill =
                    slice.stops === undefined && slice.quality !== "estimated"
                      ? slice.paint
                      : `url(#${prefix}-paint-${String(index)})`;
                  return svg("path")
                    .key(slice.key)
                    .attrs({
                      "data-slot": "pie-chart-sector",
                      "data-chart-sector": "",
                      "data-quality": slice.quality,
                      d: restPath(look, target, slice.angles?.pad ?? 0),
                      style: styleOf([
                        ["--chart-slot", index],
                        ["--chart-series", slice.series],
                        ["--_paint", fill],
                      ]),
                    });
                }),
                // The ghosts' layer, which the runtime alone writes into.
                svg("g")
              );
            },
            track: (options = {}) =>
              withOwnStyle(
                attributed(options.element ?? h.svg, { "data-layer": "track", ...layerAttrs(box) }),
                styleOf([
                  ["--_spring-duration", POP_DURATION],
                  ["--_spring-easing", POP_EASING],
                  ["--_grow-duration", TRACK_GROW_DURATION],
                  ["--_grow-easing", TRACK_GROW.easing],
                ])
              ).children(
                svg("path").attrs({
                  "data-slot": "pie-chart-track",
                  d: arcPath({
                    innerRadius: pie.innerRadius,
                    outerRadius: 1,
                    startAngle: pie.track.start,
                    endAngle: pie.track.end,
                  }),
                })
              ),
          };
          return view(parts);
        },
      });
    },
  });
};
