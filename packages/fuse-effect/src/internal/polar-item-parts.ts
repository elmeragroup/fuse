// The parts a pie and a radial chart share, as React Fuse's `PieChart.Center` and its lines,
// `Empty`, `Headline`, `Takeaway`, `Legend`, `LegendToggleGroup` and `Table` serve both families:
// the figure with its listbox and status, the center in the square inscribed in the hole, the empty
// state, the headline and the takeaway, the legend, its toggles and the table.
import * as Equal from "effect/Equal";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import type {
  CenterModel,
  ItemModel,
  PolarModel,
} from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import {
  centerOf,
  pieDrawingOf,
  radialDrawingOf,
} from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { RadialDrawing, RadialRing } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { shareDigits, shareText } from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import type { ChartFractionDigits, ValueFormat } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import { formatValueRun } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import type { ValueRun } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { arcPath, ringTrack } from "@elmeragroup/fuse-core/components/chart/layout/arc-path";
import { viewBoxOf } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import type { sweepBox } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { POP_DURATION, POP_EASING } from "@elmeragroup/fuse-core/dom/chart/chart-pie-frame";
import { ringDash } from "@elmeragroup/fuse-core/dom/chart/chart-ring-frame";

import type { SvgBuilder } from "./bespoke-svg";
import { createKept } from "./chart-kept";
import type { KeptEntries } from "./chart-kept";
import { legendParts } from "./chart-legend";
import type { ChartIconConfig, ChartLegendOptions, ChartLegendToggleGroupOptions } from "./chart-legend";
import { backgroundOf } from "./chart-part-background";
import type { ChartBackgroundOptions } from "./chart-part-background";
import { emptyPart, headlinePart, takeawayPart } from "./chart-part-figure";
import type { ChartReadout } from "./chart-readout";
import { statusText, surfaceNameOf } from "./chart-spoken";
import { styleOf, withOwnStyle } from "./chart-style";
import { svg } from "./chart-svg";
import { tablePart } from "./chart-table";
import type { ChartTableOptions } from "./chart-table";
import type { ChartTablePort } from "./chart-table";
import { tooltipContentParts, tooltipShell } from "./chart-tooltip";
import type { ChartTooltipItemsOptions, ChartTooltipLabelOptions } from "./chart-tooltip";
import { digitRoll, valueRun } from "./chart-value-run";
import type { PolarCore } from "./polar-core";
import { POLAR_SERIES_KEY } from "./polar-model";
import { itemReadout, itemTablePort } from "./polar-readout";
import { attributed } from "./styled";
import type { TagBuilder } from "./styled";

/** A closed layer's options: its `svg`. */
export type PolarLayerOptions<Msg, R> = {
  /** The layer, an `svg`. */
  readonly element?: SvgBuilder<Msg, R> | undefined;
};

/** A Glow's options: the category it glows behind, and its layer. */
export type PieChartGlowOptions<Msg, R> = PolarLayerOptions<Msg, R> & {
  /** The category whose slice or ring glows. An unknown key throws `unknown-key`. */
  readonly dataKey: string;
};

/** A center line's options: its element. */
export type PieChartCenterLineOptions<Msg, R> = {
  /** The line's element, a `span`. */
  readonly element?: TagBuilder<Msg, R, "span"> | undefined;
};

/** The CenterValue's and the CenterMax's options. */
export type PieChartCenterValueOptions<Msg, R> = PieChartCenterLineOptions<Msg, R> & {
  /**
   * The value format. Defaults to the category's config `format`, then Root's `valueFormat`. The
   * part prints the active slice's value, and with nothing active the total, or nothing when the
   * categories' formats differ.
   */
  readonly format?: ValueFormat | undefined;
};

/** The CenterShare's options. */
export type PieChartCenterShareOptions<Msg, R> = PieChartCenterLineOptions<Msg, R> & {
  /**
   * The percentage digits. The part prints the active slice's share of the total, and with nothing
   * active a gauge pie prints its total over `max`.
   */
  readonly format?: ChartFractionDigits | undefined;
};

/** The CenterName's options. */
export type PieChartCenterNameOptions<Msg, R> = PieChartCenterLineOptions<Msg, R> & {
  /**
   * The text with nothing active, such as "Total" under the total. With a slice active the line
   * prints that slice's config label instead. A hole narrower than 4rem leaves the line out.
   */
  readonly text?: string | undefined;
};

/** The Empty state's options. */
export type PieChartEmptyOptions<Msg, R, RC> = {
  /** The plot cell's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** What Fuse Empty holds, in place of the dictionary's "Ingen data for perioden" as an Empty description. */
  readonly content?: View.Content<Msg, RC> | undefined;
};

/** The Headline's options. */
export type PieChartHeadlineOptions<Msg, R> = {
  /** The headline's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
};

/** The Takeaway's options. */
export type PieChartTakeawayOptions<Msg, R> = {
  /** The takeaway's element, a `p`. */
  readonly element?: TagBuilder<Msg, R, "p"> | undefined;
  /** The takeaway sentence. Interpolated strings and numbers pass, and elements fail the type. */
  readonly text: string | number | readonly (string | number)[];
};

export type PolarItemParts<Msg> = {
  /**
   * The figure: the description, the instructions, the aspect-locked frame with the cell's listbox,
   * then `body`, the chart's parts, and the status region.
   */
  readonly root: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    element: TagBuilder<Msg, R, "figure">,
    ...body: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "figure">;
  /**
   * The center's content, such as `centerValue` over a `centerLabel`, in the square inscribed in the
   * hole. Its text never shrinks below 12 px. When the lines overflow the square it drops every line
   * but the value, and then the value.
   */
  readonly center: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    element: TagBuilder<Msg, R, "div">,
    ...content: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "div">;
  /** The active item's value, or with nothing active the total. Its digits roll to each new value. */
  readonly centerValue: <R = never>(
    options?: PieChartCenterValueOptions<Msg, R>
  ) => TagBuilder<Msg, R, "span">;
  /** The active slice's share of the total or the active ring's share of its maximum, or a gauge pie's total over `max`. */
  readonly centerShare: <R = never>(
    options?: PieChartCenterShareOptions<Msg, R>
  ) => TagBuilder<Msg, R, "span">;
  /** The active ring's maximum, or a gauge pie's `max`. */
  readonly centerMax: <R = never>(options?: PieChartCenterValueOptions<Msg, R>) => TagBuilder<Msg, R, "span">;
  /**
   * The consumer's `h.span`, drawn as a text line in the center that stays the same whatever is
   * active, such as "av" before a `centerMax`.
   */
  readonly centerLabel: <R = never>(element: TagBuilder<Msg, R, "span">) => TagBuilder<Msg, R, "span">;
  /** The active item's config label, or `text` with nothing active. */
  readonly centerName: <R = never>(options?: PieChartCenterNameOptions<Msg, R>) => TagBuilder<Msg, R, "span">;
  /** Fuse Empty in the plot cell, shown when no value is above 0. While any is, it draws nothing. */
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
  /**
   * A glow on one slice or ring: a copy of the mark behind it, the mark's own paint at half alpha
   * blurred by 8 px, which the pie's or the radial chart's frame writes in every frame the mark
   * draws. `dataKey` names the category. A category that folds into Other glows nothing, and Other
   * has no config key to name.
   */
  readonly glow: <R = never>(options: PieChartGlowOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /** A plot background: dots, a grid, lines or diagonal hatching, behind the marks. */
  readonly background: <R = never>(options?: ChartBackgroundOptions<Msg, R>) => SvgBuilder<Msg, R>;
  /**
   * The legend: one entry per slice or ring in drawing order, Other last, each with its swatch and
   * label by default. `series` names the config keys to list instead. The list is visible text, so screen
   * readers read it, and its swatches are decoration.
   */
  readonly legend: <R = never>(options?: ChartLegendOptions<Msg, R, string>) => TagBuilder<Msg, R, "ul">;
  /**
   * Fuse's ToggleGroup over the chart's `selectedKey`: one toggle per category that draws a slice or
   * a ring, Other left out. Each asks for its category through `RequestedSelectedKey` with reason
   * `"legend"`, and pressing the pressed toggle asks for none. While the group is drawn, Enter on a
   * slice or a ring and a press on the plot select a category too. Each change is announced through the
   * chart's status region, and hovering or focusing a toggle highlights its category.
   */
  readonly legendToggleGroup: <R = never>(
    options?: ChartLegendToggleGroupOptions<Msg, R, string>
  ) => View.Content<Msg, R>;
  /**
   * A "Vis som tabell" button and the chart's rows as a table, every category unfolded with its value
   * and its share, or a ring's maximum, which stays in the accessibility tree while it is visually collapsed. An empty
   * chart draws none.
   */
  readonly table: <R = never>(options?: ChartTableOptions<Msg, R>) => TagBuilder<Msg, R, "div"> | null;
  /**
   * The popup over the active slice or ring. It rests at the dial's height in a side lane beside the
   * dial, outside the labels, and only its content changes from item to item; a radial chart's popup
   * keeps the side lane it opened in until it closes. A side lane takes it only when the lane's room
   * holds its content; otherwise it rests below the dial and its labels, or above the chart where
   * below would leave the viewport. It may reach past the chart's box, below or above it, and stays
   * inside the viewport, but it never covers its dial, its labels or its title. A pointer step that
   * changes lane fades it in, and a key step changes lane at once. Escape closes it and keeps the
   * reader's place. Screen readers skip it and read the same values from the option.
   */
  readonly tooltip: <R = never, RB = never>(
    options?: ChartPolarTooltipOptions<Msg, R, RB>
  ) => View.Content<Msg, R | RB>;
  /** The active item's index, or null while none is active. */
  readonly active: number | null;
};

/** What a polar tooltip's `content` receives: its parts at the active item. */
export type PolarTooltipContent<Msg> = {
  /** The active item's label. */
  readonly label: <R = never>(options?: ChartTooltipLabelOptions<Msg, R>) => TagBuilder<Msg, R, "span">;
  /** One row for the active item, dimmed while another key is selected. */
  readonly items: <R = never>(options?: ChartTooltipItemsOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
};

/** A polar Tooltip's options. */
export type ChartPolarTooltipOptions<Msg, R, RB> = {
  /** The popup element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * The popup's surface. `"frosted"` is translucent, so its cut-outs show the surface beneath the
   * popup.
   */
  readonly variant?: "default" | "frosted" | undefined;
  /**
   * The popup's content. Defaults to the label over the active item's row, with its swatch, label
   * and value.
   */
  readonly content?: ((tooltip: PolarTooltipContent<Msg>) => ReadonlyArray<View.Input<Msg, RB>>) | undefined;
};

/** The option a polar tooltip shows: the one it opens on, or the one a closing popup keeps while it fades out. */
export const tooltipAt = (core: Component.Headless.Parts<typeof PolarCore>): number | null =>
  core.shown.slot ?? core.model.tooltip.held?.slot ?? null;

/**
 * A polar popup over its content, which a family's Tooltip draws with its own content parts.
 *
 * @param h - The view helper.
 * @param core - The polar core's parts.
 * @param options - The popup's element and variant.
 * @param children - The popup's content.
 * @returns The positioner.
 */
export const polarTooltip = <Msg, R, RB>(
  h: Html.H<Msg>,
  core: Component.Headless.Parts<typeof PolarCore>,
  options: Pick<ChartPolarTooltipOptions<Msg, R, RB>, "element" | "variant">,
  children: ReadonlyArray<View.Input<Msg, RB>>
): View.Content<Msg, R | RB> => {
  const { held, openedBy } = core.model.tooltip;
  return tooltipShell(
    h,
    {
      popup: core.tooltipPopup(options.element ?? h.div),
      variant: options.variant ?? "default",
      open: core.shown.slot !== null,
      held: held !== null,
      openedBy,
      pointerType: core.model.pointer?.type ?? null,
      positioner: {},
    },
    children
  );
};

/** What every polar layer writes. */
export const layerAttrs = (box: ReturnType<typeof sweepBox>) => ({
  "data-polar-layer": "",
  "aria-hidden": "true",
  focusable: "false",
  viewBox: viewBoxOf(box),
});

/** A share in percent with three decimals, as React Fuse writes the center's box. */
const percent = (value: number, of: number): string => `${((value / of) * 100).toFixed(3)}%`;

/** The stripes' stride: 5 px on a dial of the nominal size, 92 px per unit of the outer radius. */
const HATCH_STRIDE = 5 / 92;

/** The hatch's solid line's share of each stride, the cartesian hatch's 1.5 of 5 px. */
const HATCH_LINE = 0.3;

/** An estimated item's hatch, a paint server its slice's fill names, as React Fuse's `PolarHatch`. */
export const hatch = (id: string, paint: string) => {
  const reach = HATCH_STRIDE / Math.SQRT2;
  return svg("linearGradient")
    .key(id)
    .attrs({
      id,
      gradientUnits: "userSpaceOnUse",
      spreadMethod: "repeat",
      x1: "0",
      y1: "0",
      x2: String(reach),
      y2: String(-reach),
      "data-chart-hatch": "",
      style: `--_hatch:${paint}`,
    })
    .children(
      svg("stop").attr("offset", "0"),
      svg("stop").attr("offset", String(HATCH_LINE)),
      svg("stop").attrs({ offset: String(HATCH_LINE), "data-part": "tint" }),
      svg("stop").attrs({ offset: "1", "data-part": "tint" })
    );
};

/**
 * Creates a family's store of polar models, each the same object for the same rows and inputs, so
 * the core re-renders nothing and the runtime places nothing when only the active option or the
 * selection changes. Each family keeps its own, so a pie and a radar on one array never share one.
 *
 * @returns The store's lookup: the rows, the other inputs serialized, the config, whose icon
 *   functions the key cannot hold, and the build on a miss.
 */
export const createKeptModels = <M extends PolarModel>() => {
  const kept = createKept(new WeakMap<readonly unknown[], KeptEntries<M>>());
  return (data: readonly unknown[], key: string, config: ChartIconConfig, make: () => M): M =>
    kept(
      data,
      key,
      Object.values(config).map((entry) => entry?.icon),
      // Marked by reference, so the core's props comparison never walks the rows.
      () => Equal.byReferenceUnsafe(make())
    );
};

/** The parts every polar family shares, which `polarParts` draws over a family's readout and table. */
type PolarSharedParts<Msg> = Pick<
  PolarItemParts<Msg>,
  "root" | "empty" | "headline" | "takeaway" | "legend" | "legendToggleGroup" | "tooltip" | "table" | "active"
>;

/**
 * The parts every polar family shares, of one render: the figure, the empty state, the headline,
 * the takeaway, the legend and its toggles, the table and the tooltip.
 *
 * @param h - The view helper.
 * @param core - The polar core's parts.
 * @param readout - The family's readout.
 * @param table - The family's table port.
 * @param icons - The consumer's config, whose icons the model leaves out.
 * @param labelledBy - The heading's id that names the chart, if any.
 * @returns The shared parts.
 */
export const polarParts = <Msg>(
  h: Html.H<Msg>,
  core: Component.Headless.Parts<typeof PolarCore>,
  readout: ChartReadout,
  table: ChartTablePort,
  icons: ChartIconConfig,
  labelledBy: string | undefined
): PolarSharedParts<Msg> => {
  const { id, box } = core;
  const status = core.model.announcement;
  const surface = core.listed
    ? core
        .surface(h.div)
        .children(
          labelledBy === undefined ? null : surfaceNameOf(h, id, core.strings.surfaceName),
          ...core.optionViews().map((option) => h.div.key(option.id).attrs(option.attributes))
        )
    : null;
  const content = tooltipContentParts(h, { readout, at: tooltipAt(core) }, icons);
  return {
    ...legendParts(h, readout, icons),
    tooltip: (options = {}) =>
      polarTooltip(
        h,
        core,
        options,
        (options.content ?? ((parts) => [parts.label(), parts.items()]))(content)
      ),
    table: tablePart(h, table),
    root: (element, ...body) =>
      core.root(element).children(
        h.p.attrs({ id: core.description, "data-slot": "chart-description" }).children(core.descriptionText),
        h.p
          .attrs({ id: core.instructions, "data-slot": "chart-instructions" })
          .children(core.instructionsText),
        core.frame(h.div).children(
          h.div.attr("data-slot", "chart-polar-cell").children(
            svg("svg").attrs({
              "data-slot": "chart-polar-plot",
              "aria-hidden": "true",
              focusable: "false",
              viewBox: viewBoxOf(box),
            }),
            surface
          ),
          ...body
        ),
        core.status(h.div).children(statusText(status))
      ),
    empty: emptyPart(h, core.polar.empty, CHART_STRINGS[core.locale].noData),
    headline: headlinePart(h),
    takeaway: takeawayPart(h),
    active: core.point.slot,
  };
};

/**
 * The parts a pie and a radial chart share, of one render.
 *
 * @param h - The view helper.
 * @param core - The polar core's parts.
 * @param polar - The chart's item model.
 * @param icons - The consumer's config, whose icons the model leaves out.
 * @param hole - The hole's radius as a share of the outer radius, which the center fills.
 * @param labelledBy - The heading's id that names the chart, if any.
 * @returns The shared parts.
 */
export const itemParts = <Msg>(
  h: Html.H<Msg>,
  core: Component.Headless.Parts<typeof PolarCore>,
  polar: ItemModel,
  icons: ChartIconConfig,
  hole: number,
  labelledBy: string | undefined
): PolarItemParts<Msg> => {
  const { box } = core;
  const center: CenterModel | null = centerOf(polar);
  const active = core.point.slot;
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  const { snaps } = core.model;
  const rolling = (run: ValueRun) => valueRun(h, run, "roll", snaps);
  const readout = itemReadout(core, polar.reader.source);
  /** A ring's halo, with its ring's dash at rest, which the radial frame writes from then on. */
  const ringGlow = (radial: RadialDrawing, band: RadialRing, ring: number, dataKey: string) => {
    const width = band.band.outer - band.band.inner;
    const first = ringDash(
      band.angle,
      { radius: band.band.radius, band: width, mode: "dash" },
      radial.sweep,
      null
    );
    return svg("path")
      .key(dataKey)
      .attrs({
        "data-slot": "pie-chart-glow",
        "data-chart-ring": "",
        [POLAR_SERIES_KEY]: dataKey,
        d: ringTrack(band.band.radius, radial.sweep),
        pathLength: String(radial.sweep.width),
        "stroke-dasharray": first.dasharray,
        "stroke-dashoffset": first.dashoffset,
        "stroke-linecap": first.linecap,
        style: styleOf([
          ["--chart-slot", ring],
          ["--_band", width],
          ["--_paint", band.paint],
        ]),
      });
  };
  let backgrounds = 0;
  return {
    ...polarParts(h, core, readout, itemTablePort(core, polar.table), icons, labelledBy),
    background: (options) => {
      backgrounds += 1;
      return backgroundOf(h, `${core.id}-bg-${String(backgrounds)}`.replace(/[^\w-]/gu, "_"), options);
    },
    glow: ({ dataKey, element }) => {
      readout.assertKey("PieChart.Glow", dataKey);
      const pie = pieDrawingOf(polar);
      const radial = radialDrawingOf(polar);
      const slice = pie?.slices.findIndex((item) => item.key === dataKey) ?? -1;
      const ring = radial?.rings.findIndex((item) => item.key === dataKey) ?? -1;
      const sector = pie?.slices[slice];
      const band = radial?.rings[ring];
      return withOwnStyle(
        attributed(element ?? h.svg, { "data-layer": "glow", ...layerAttrs(box), "data-polar-mark": "" }),
        styleOf([
          ["--_spring-duration", POP_DURATION],
          ["--_spring-easing", POP_EASING],
        ])
      ).children(
        pie === null || sector === undefined
          ? null
          : svg("path")
              .key(dataKey)
              .attrs({
                "data-slot": "pie-chart-glow",
                "data-chart-sector": "",
                [POLAR_SERIES_KEY]: dataKey,
                // The server writes the slice at rest, and the pie's frame writes it from then on.
                d:
                  sector.angles === null
                    ? ""
                    : arcPath({
                        innerRadius: pie.innerRadius,
                        outerRadius: 1,
                        startAngle: sector.angles.start,
                        endAngle: sector.angles.end,
                        padAngle: sector.angles.pad,
                      }),
                style: styleOf([
                  ["--chart-slot", slice],
                  ["--_paint", sector.paint],
                ]),
              }),
        radial === null || band === undefined ? null : ringGlow(radial, band, ring, dataKey)
      );
    },
    center: (element, ...content) => {
      const half = (Math.SQRT2 * (hole > 0 ? hole : 0.5)) / 2;
      const left = Math.max(-half, box.left);
      const right = Math.min(half, box.right);
      const top = Math.max(-half, box.top);
      const bottom = Math.min(half, box.bottom);
      return element
        .attrs({ "data-slot": "pie-chart-center", "data-polar-layer": "", "aria-hidden": "true" })
        .children(
          core
            .hole(h.div)
            .attrs({
              style: styleOf([
                ["--_left", percent(left - box.left, width)],
                ["--_top", percent(top - box.top, height)],
                ["--_width", percent(right - left, width)],
                ["--_height", percent(bottom - top, height)],
              ]),
            })
            .children(...content)
        );
    },
    centerValue: (options = {}) => {
      let run: ValueRun | null = null;
      if (center !== null && active !== null) {
        const value = center.value(active);
        run =
          value === null
            ? { before: "", number: CHART_STRINGS[core.locale].missing, after: "" }
            : formatValueRun(core.locale, value, options.format ?? center.format(active), "full");
      } else if (center?.total) {
        run = formatValueRun(core.locale, center.total.value, options.format ?? center.total.format, "full");
      }
      return (options.element ?? h.span)
        .attr("data-slot", "pie-chart-center-value")
        .children(...(run === null ? [] : rolling(run)));
    },
    centerShare: (options = {}) => {
      const digits = shareDigits(options.format);
      const share =
        center === null
          ? undefined
          : active === null
            ? (center.totalShare(digits) ?? undefined)
            : center.share(active, digits);
      return (options.element ?? h.span)
        .attr("data-slot", "pie-chart-center-share")
        .children(
          share === undefined ? null : digitRoll(h, shareText(core.locale, share, options.format), snaps)
        );
    },
    centerMax: (options = {}) => {
      const max = center === null ? null : active === null ? center.totalMax : center.max(active);
      const shown =
        options.format ??
        (center === null
          ? {}
          : active === null
            ? (center.total?.format ?? center.format(0))
            : center.format(active));
      return (options.element ?? h.span)
        .attr("data-slot", "pie-chart-center-max")
        .children(...(max === null ? [] : rolling(formatValueRun(core.locale, max, shown, "full"))));
    },
    centerLabel: (element) => element.attr("data-slot", "pie-chart-center-label"),
    centerName: (options = {}) => {
      const name = center === null || active === null ? null : center.label(active);
      return (options.element ?? h.span)
        .attr("data-slot", "pie-chart-center-name")
        .children(name ?? options.text ?? null);
    },
  };
};
