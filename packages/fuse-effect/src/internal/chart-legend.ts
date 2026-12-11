// The cartesian chart's legend parts: React Fuse's `Chart.Legend` family and its
// `Chart.LegendToggleGroup`, drawn with the consumer's builders from the chart's derived text.
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import {
  fallbackSlot,
  readingText,
  seriesSwatch,
  shareDigits,
  shareText,
  windowShares,
} from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import type {
  ChartFallback,
  ChartFractionDigits,
  ChartThresholdSide,
  ValueFormat,
} from "@elmeragroup/fuse-core/components/chart/chart-types";
import { seriesLabel } from "@elmeragroup/fuse-core/components/chart/format/series-label";
import { barForm, drawnBarVariant } from "@elmeragroup/fuse-core/components/chart/layout/bar-geometry";
import { isThresholdColor, seriesPaint } from "@elmeragroup/fuse-core/components/chart/layout/color-key";
import { assertKnownKey } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { seriesOf } from "@elmeragroup/fuse-core/components/chart/layout/series-of";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import { ToggleGroup } from "../toggle-group";
import type { ChartCore } from "./chart-core";
import { PART } from "./chart-parts";
import { underStyle } from "./chart-style";
import type { TagBuilder } from "./styled";

/** Where a legend sits around the plot. */
export type ChartLegendSide = "top" | "bottom" | "start" | "end";

/** A swatch's shape. */
export type ChartSwatchVariant = "square" | "circle" | "square-outline" | "circle-outline" | "line" | "bar";

/** A legend entry part's element, a `span`. */
export type ChartEntryPartOptions<Msg, R> = {
  readonly element?: TagBuilder<Msg, R, "span"> | undefined;
};

/** A swatch's options. */
export type ChartSwatchOptions<Msg, R> = ChartEntryPartOptions<Msg, R> & {
  /** The swatch's shape. Defaults to `"square"`. */
  readonly variant?: ChartSwatchVariant | undefined;
};

/** A legend value's options. */
export type ChartLegendValueOptions<Msg, R> = ChartEntryPartOptions<Msg, R> & {
  /** The reading to print when nothing is active. Defaults to `"last"`. */
  readonly fallback?: ChartFallback | undefined;
  /** The value format. Defaults to the series' config `format`. */
  readonly format?: ValueFormat | undefined;
};

/** A legend share's options. */
export type ChartLegendShareOptions<Msg, R> = ChartEntryPartOptions<Msg, R> & {
  /** The percentage digits. */
  readonly format?: ChartFractionDigits | undefined;
};

/**
 * One legend entry's parts: the series, or one side of a threshold series, and the parts its item
 * draws. A threshold side's swatch and label show the side's paint and label, while its value and
 * share print the whole series'.
 */
export type ChartLegendEntry<Msg> = {
  /** The entry's series. */
  readonly key: string;
  /** The threshold side the entry shows, or null for a series with one entry. */
  readonly side: ChartThresholdSide | null;
  /** The entry's swatch: the series' paint, or the side's. Screen readers skip it. */
  readonly swatch: <R = never>(options?: ChartSwatchOptions<Msg, R>) => TagBuilder<Msg, R, "span">;
  /** The series' visible label, or the side's label in a threshold side's entry. */
  readonly label: <R = never>(options?: ChartEntryPartOptions<Msg, R>) => TagBuilder<Msg, R, "span">;
  /** The series' config `icon`, empty when it has none. Screen readers skip it. */
  readonly icon: <R = never>(options?: ChartEntryPartOptions<Msg, R>) => TagBuilder<Msg, R, "span">;
  /**
   * The series' value at the active slot, or the `fallback` reading when nothing is active. It
   * renders once per change of the active slot, never on a pointer move inside one slot.
   */
  readonly value: <R = never>(options?: ChartLegendValueOptions<Msg, R>) => TagBuilder<Msg, R, "span">;
  /**
   * The series total's share of every series' total over the effective window. The legend's shares
   * round together, so they sum to 100 %.
   */
  readonly share: <R = never>(options?: ChartLegendShareOptions<Msg, R>) => TagBuilder<Msg, R, "span">;
};

/** A Legend's options. */
export type ChartLegendOptions<Msg, R, K extends string> = {
  /** The list element, a `ul`. */
  readonly element?: TagBuilder<Msg, R, "ul"> | undefined;
  /** Where the legend sits around the plot. Defaults to `"bottom"`, where Figma's `Chart` places it. */
  readonly side?: ChartLegendSide | undefined;
  /**
   * The series the legend lists, in order. Defaults to every config key. An unknown key throws
   * `unknown-key`.
   */
  readonly series?: readonly K[] | undefined;
  /**
   * Draws one entry on the item element it is given, an `li` that already carries the entry's
   * `data-slot`, `data-series` and `data-dimmed`. Defaults to the swatch and the label.
   */
  readonly item?:
    | ((item: TagBuilder<Msg, R, "li">, entry: ChartLegendEntry<Msg>) => TagBuilder<Msg, R, "li">)
    | undefined;
  /** The item element, an `li`. */
  readonly itemElement?: TagBuilder<Msg, R, "li"> | undefined;
};

/** A LegendToggleGroup's options. */
export type ChartLegendToggleGroupOptions<Msg, R, K extends string> = {
  /** The group element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** The group's name. Defaults to the dictionary's word for the series, such as `Series`. */
  readonly label?: string | undefined;
  /** Where the group sits around the plot. Defaults to `"bottom"`. */
  readonly side?: ChartLegendSide | undefined;
  /**
   * The series the group toggles, in order. Defaults to every config key. An unknown key throws
   * `unknown-key`.
   */
  readonly series?: readonly K[] | undefined;
  /**
   * Draws one toggle's content. Defaults to the series' swatch and its label, which names the
   * toggle, so a speech-input user can say what they see.
   */
  readonly toggle?: ((entry: ChartLegendEntry<Msg>) => ReadonlyArray<View.Input<Msg, R>>) | undefined;
};

export type Core = Component.Headless.Parts<typeof ChartCore>;

/** A config's icons by key: an icon function of the view helper, as the chart's `ChartIcon`. */
export type ChartIconConfig = {
  readonly [key: string]:
    | { readonly icon?: (<Msg>(h: Html.H<Msg>) => View.Input<Msg, never>) | undefined }
    | undefined;
};

/**
 * The swatch, label and icon of one series, which the legend and the tooltip rows draw alike.
 *
 * @param h - The view helper.
 * @param core - The chart core's parts.
 * @param icons - The consumer's config, whose icons the derived config leaves out.
 * @returns Each series' entry parts, its `data-series` index and its label text.
 */
export const seriesEntryParts = <Msg>(h: Html.H<Msg>, core: Core, icons: ChartIconConfig) => {
  const { text, config, model, orientation } = core.derived;
  const keys = Object.keys(config);
  const indexOf = (key: string): string => String(seriesOf(model, key)?.seriesIndex ?? keys.indexOf(key));
  const look = (key: string): string | undefined => {
    const drawn = drawnBarVariant(config[key]?.barVariant ?? "default", barForm(model, orientation));
    return drawn === "default" ? undefined : drawn;
  };
  const labelText = (key: string): string => seriesLabel(text, key).text;
  /**
   * A series' swatch, label and icon. The swatch paints the reading at `at`, a threshold series'
   * side at the active slot, or the side's own paint in a threshold side's legend entry.
   */
  const entry = (
    key: string,
    side: ChartThresholdSide | null,
    at: number | null
  ): Pick<ChartLegendEntry<Msg>, "key" | "side" | "swatch" | "label" | "icon"> => ({
    key,
    side,
    swatch: <R = never>({ element = h.span, variant = "square" }: ChartSwatchOptions<Msg, R> = {}) => {
      // A threshold side paints its role with the consumer override first, as the marks do.
      const paint = side === null ? seriesSwatch(text, config, key, at) : seriesPaint(key, side.color);
      return element
        .attrs({
          "data-slot": "chart-swatch",
          "data-variant": variant,
          "data-series": indexOf(key),
          "data-series-variant": look(key),
          "aria-hidden": "true",
        })
        .forward((node) =>
          node.attr("style", underStyle(`--chart-swatch-paint:${paint}`, node.elementAttrs.style))
        );
    },
    label: <R = never>({ element = h.span }: ChartEntryPartOptions<Msg, R> = {}) =>
      element.attr("data-slot", "chart-series-label").children(side?.label ?? labelText(key)),
    icon: <R = never>({ element = h.span }: ChartEntryPartOptions<Msg, R> = {}) => {
      const icon = icons[key]?.icon;
      return element
        .attrs({ "data-slot": "chart-series-icon", "aria-hidden": "true" })
        .children(icon === undefined ? null : icon(h));
    },
  });
  return { indexOf, labelText, entry };
};

/**
 * The legend parts of one chart render.
 *
 * @param h - The view helper.
 * @param core - The chart core's parts.
 * @param icons - The consumer's config, whose icons the derived config leaves out.
 * @returns The Legend and the LegendToggleGroup.
 */
export const legendParts = <Msg>(h: Html.H<Msg>, core: Core, icons: ChartIconConfig) => {
  const { derived, selected } = core;
  const { text, config } = derived;
  const keys = Object.keys(config);
  const { indexOf, labelText, entry } = seriesEntryParts(h, core, icons);
  const listed = (part: string, series: readonly string[] | undefined): readonly string[] => {
    if (series === undefined) return keys;
    for (const key of series) assertKnownKey(part, config, key);
    return series;
  };

  const entryOf = (key: string, side: ChartThresholdSide | null): ChartLegendEntry<Msg> => ({
    ...entry(key, side, null),
    value: <R = never>({
      element = h.span,
      fallback = "last",
      format,
    }: ChartLegendValueOptions<Msg, R> = {}) => {
      const at = core.point.slot ?? fallbackSlot(text, key, fallback);
      return element
        .attr("data-slot", "chart-legend-value")
        .children(at === null ? null : readingText(text, key, at, format));
    },
    share: <R = never>({ element = h.span, format }: ChartLegendShareOptions<Msg, R> = {}) =>
      element
        .attr("data-slot", "chart-legend-share")
        .children(shareText(text.locale, windowShares(text, shareDigits(format)).get(key) ?? null, format)),
  });

  /** A series' entries: one per side of a threshold color, the upper side first, else one. */
  const entriesOf = (key: string): readonly ChartLegendEntry<Msg>[] => {
    const color = config[key]?.color;
    return color !== undefined && isThresholdColor(color)
      ? [entryOf(key, color.above), entryOf(key, color.below)]
      : [entryOf(key, null)];
  };

  const legend = <R = never>(options: ChartLegendOptions<Msg, R, string> = {}): TagBuilder<Msg, R, "ul"> => {
    const { element = h.ul, side = "bottom", series, item, itemElement = h.li } = options;
    const draw =
      item ??
      ((li: TagBuilder<Msg, R, "li">, entry: ChartLegendEntry<Msg>) =>
        li.children(entry.swatch(), entry.label()));
    return element.attrs({ ...chartPart("legend"), "data-side": side }).children(
      ...listed("Chart.LegendItem", series).flatMap((key) =>
        entriesOf(key).map((entry, index) =>
          draw(
            itemElement.key(`${key}\u0000${String(index)}`).attrs({
              "data-slot": "chart-legend-item",
              "data-series": indexOf(key),
              "data-dimmed": selected !== null && selected !== key ? "" : undefined,
            }),
            entry
          )
        )
      )
    );
  };

  const legendToggleGroup = <R = never>(options: ChartLegendToggleGroupOptions<Msg, R, string> = {}) => {
    const { element = h.div, side = "bottom", series, toggle } = options;
    const toggles = listed("Chart.LegendToggle", series);
    const content =
      toggle ??
      ((entry: ChartLegendEntry<Msg>): ReadonlyArray<View.Input<Msg, R>> => [
        entry.swatch(),
        h.span.children(labelText(entry.key)),
      ]);
    return ToggleGroup<Msg, R>(h, {
      props: { value: selected === null ? [] : [selected], items: toggles.map((value) => ({ value })) },
      // Each toggle's own layer asks for its series, so the kit's change event asks for nothing.
      onEmit: () => undefined,
      size: "xs",
      view: (group) =>
        // Fuse's group writes its own `data-slot`, so the chart's goes on after it, as React Fuse's
        // props win over the group's defaults.
        group
          .root(element)
          .attrs({
            ...chartPart("legend-toggle-group"),
            [PART]: "legend-toggle-group",
            "data-side": side,
            "aria-label": options.label ?? core.strings.seriesGroup,
          })
          .children(
            ...toggles.map((key) =>
              group
                .item({ element: core.toggle(h.button.key(key), key), value: key })
                .attrs({ "data-slot": "chart-legend-toggle", "data-series": indexOf(key) })
                // A threshold series keeps one toggle: its swatch splits between the two sides.
                .children(...content(entryOf(key, null)))
            )
          ),
    });
  };

  return { legend, legendToggleGroup };
};
