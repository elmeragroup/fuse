// The cartesian chart's tooltip part: React Fuse's `Chart.Tooltip` and its content parts, drawn with
// the consumer's builders. The view draws the positioner at the viewport's origin and the popup's
// content at the active slot. `DrawPlot` places the positioner, glides it between slots and runs the
// popup's entrance and exit.
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import {
  shareDigits,
  shareText,
  stackTotal,
} from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import type { TextContext } from "@elmeragroup/fuse-core/components/chart/chart-text";
import {
  TOOLTIP_POSITIONER,
  tooltipInput,
  tooltipPopupClass,
} from "@elmeragroup/fuse-core/components/chart/chart-tooltip-popup";
import type {
  ChartFractionDigits,
  ValueFormat,
  XFormat,
} from "@elmeragroup/fuse-core/components/chart/chart-types";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import { formatValue } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { ChartCompositionError } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { chartPart, defaultLabelMarker } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import type { ChartEntryPartOptions, ChartIconConfig, ChartSwatchOptions, Core } from "./chart-legend";
import { seriesEntryParts } from "./chart-legend";
import { seriesReadout } from "./chart-readout";
import type { ChartReadout } from "./chart-readout";
import { Positioner } from "./positioner";
import { styled } from "./styled";
import type { TagBuilder } from "./styled";

/**
 * The positioner's own place: pinned at the viewport's origin, where the chart's `translate` moves
 * it, as Base UI pins its positioner and writes the translation. The view never writes `transform`.
 */
const PINNED = "position:fixed;inset:0 auto auto 0;margin:0";

/** A tooltip value's options. */
export type ChartTooltipValueOptions<Msg, R> = ChartEntryPartOptions<Msg, R> & {
  /** The value format. Defaults to the series' config `format`. */
  readonly format?: ValueFormat | undefined;
};

/** A tooltip share's options. */
export type ChartTooltipShareOptions<Msg, R> = ChartEntryPartOptions<Msg, R> & {
  /** The percentage digits. */
  readonly format?: ChartFractionDigits | undefined;
};

/** One tooltip row's parts: the series and what its row prints at the active slot. */
export type ChartTooltipEntry<Msg> = {
  /** The row's series. */
  readonly key: string;
  /** The series' swatch, painted for its reading at the active slot. Screen readers skip it. */
  readonly swatch: <R = never>(options?: ChartSwatchOptions<Msg, R>) => TagBuilder<Msg, R, "span">;
  /** The series' visible label. */
  readonly label: <R = never>(options?: ChartEntryPartOptions<Msg, R>) => TagBuilder<Msg, R, "span">;
  /** The series' config `icon`, empty when it has none. Screen readers skip it. */
  readonly icon: <R = never>(options?: ChartEntryPartOptions<Msg, R>) => TagBuilder<Msg, R, "span">;
  /** The series' reading at the active slot, in its format, with the quality words a reading takes. */
  readonly value: <R = never>(options?: ChartTooltipValueOptions<Msg, R>) => TagBuilder<Msg, R, "span">;
  /** The series' share of the active slot's total. */
  readonly share: <R = never>(options?: ChartTooltipShareOptions<Msg, R>) => TagBuilder<Msg, R, "span">;
};

/** A tooltip label's options. */
export type ChartTooltipLabelOptions<Msg, R> = ChartEntryPartOptions<Msg, R> & {
  /** The slot label format. Defaults to the chart's `xFormat`. A linear axis prints its x number. */
  readonly format?: XFormat | undefined;
};

/** A tooltip's rows' options. */
export type ChartTooltipItemsOptions<Msg, R> = {
  /** The rows' element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** Draws one row's content. Defaults to the swatch, the label and the value. */
  readonly row?: ((entry: ChartTooltipEntry<Msg>) => ReadonlyArray<View.Input<Msg, R>>) | undefined;
};

/** A tooltip total's options. */
export type ChartTooltipTotalOptions<Msg, R> = {
  /** The total's element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * A config stack id of two or more series. Defaults to the first in config order. Another id
   * throws `unknown-key`.
   */
  readonly stack?: string | undefined;
  /** The row's label. Defaults to the dictionary's word for a total, such as "Totalt". */
  readonly label?: string | undefined;
  /** The total's format. Defaults to the stack's first series' format. */
  readonly format?: ValueFormat | undefined;
};

/** What a tooltip's `content` receives: its parts at the active slot. */
export type ChartTooltipContent<Msg> = {
  /** The active slot's label. */
  readonly label: <R = never>(options?: ChartTooltipLabelOptions<Msg, R>) => TagBuilder<Msg, R, "span">;
  /** One row per series, in the chart's series order, each dimmed while another series is selected. */
  readonly items: <R = never>(options?: ChartTooltipItemsOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /** The total of a stack at the active slot, with "(incomplete)" when a reading is missing. */
  readonly total: <R = never>(options?: ChartTooltipTotalOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /** The ids of the stacks of two or more series, in config order. */
  readonly stacks: readonly string[];
};

/** A Tooltip's options. */
export type ChartTooltipOptions<Msg, R, RB> = {
  /** The popup element, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * The popup's surface. `"frosted"` is translucent, so its cut-outs show the surface beneath the
   * popup.
   */
  readonly variant?: "default" | "frosted" | undefined;
  /**
   * Where the popup rests on a vertical chart. `"point"` centers it on the active slot, inside the
   * chart's box and then the viewport, and rests it 8 px above the highest mark under its own width.
   * A step to a taller neighbor lifts it over every mark on the way, and a step that would lower it
   * by 16 px or less keeps its height. `"top"` pins it to the plot top and tracks x only, as a chart
   * with Panels always does. A horizontal chart places it over or under the active row either way.
   * Defaults to `"point"`.
   *
   * A pointer or touch step to another slot glides the popup there over `--chart-glide`, on a spring
   * that never overshoots. It moves at once on a key step, when it opens or flips side, on a scroll,
   * a resize or a data update, when its path would leave the viewport, and under reduced motion. A
   * key opens it with no fade.
   */
  readonly anchor?: "point" | "top" | undefined;
  /**
   * The popup's content. Defaults to the label over one row per series with its swatch, label and
   * value, then one total per stack of two or more series.
   */
  readonly content?: ((tooltip: ChartTooltipContent<Msg>) => ReadonlyArray<View.Input<Msg, RB>>) | undefined;
};

/** What a tooltip's content reads: the chart's readout, the index the popup shows, and the selection. */
export type ChartTooltipPort = {
  readonly readout: ChartReadout;
  /** The index the popup shows, or the one a closing popup holds while it fades out, or null. */
  readonly at: number | null;
};

/**
 * The content parts every family's tooltip shares: the label of the index it shows and one row per
 * key the readout shows there, each dimmed while another key is selected.
 *
 * @param h - The view helper.
 * @param port - The chart's readout and the index the popup shows.
 * @param icons - The consumer's config, whose icons the derived config leaves out.
 * @returns The label, the rows, and one row's parts by key.
 */
export const tooltipContentParts = <Msg>(h: Html.H<Msg>, port: ChartTooltipPort, icons: ChartIconConfig) => {
  const { readout, at } = port;
  const { indexOf, entry } = seriesEntryParts(h, readout, icons);
  const entryOf = (key: string): ChartTooltipEntry<Msg> => ({
    ...entry(key, null, at),
    value: <R = never>({ element = h.span, format }: ChartTooltipValueOptions<Msg, R> = {}) =>
      element
        .attr("data-slot", "chart-tooltip-value")
        .children(at === null ? null : readout.valueText(key, at, format)),
    share: <R = never>({ element = h.span, format }: ChartTooltipShareOptions<Msg, R> = {}) =>
      element
        .attr("data-slot", "chart-tooltip-share")
        .children(
          at === null ? null : shareText(readout.locale, readout.share(key, at, shareDigits(format)), format)
        ),
  });
  const label = <R = never>({ element = h.span, format }: ChartTooltipLabelOptions<Msg, R> = {}) => {
    const text = at === null ? null : readout.activeLabel(at, format);
    // The marker holds the label in the chart's format, as React Fuse's label carries it, which a
    // polar popup's width estimate prints.
    const marked =
      text !== null && at !== null && text === readout.activeLabel(at, undefined)
        ? defaultLabelMarker(text)
        : {};
    return element.attrs({ ...chartPart("tooltip-label"), ...marked }).children(text);
  };
  const items = <R = never>({ element = h.div, row }: ChartTooltipItemsOptions<Msg, R> = {}) => {
    const draw =
      row ??
      ((one: ChartTooltipEntry<Msg>): ReadonlyArray<View.Input<Msg, R>> => [
        one.swatch(),
        one.label(),
        one.value(),
      ]);
    const { selected } = readout;
    return element.attr("data-slot", "chart-tooltip-items").children(
      ...(at === null ? [] : readout.tooltipKeys(at)).map((key) =>
        h.div
          .key(key)
          .attrs({
            "data-slot": "chart-tooltip-item",
            "data-series": indexOf(key),
            "data-dimmed": selected !== null && selected !== key ? "" : undefined,
          })
          .children(...draw(entryOf(key)))
      )
    );
  };
  return { label, items };
};

/** What the popup's shell draws: its element, its state, its positioner and its content. */
export type TooltipShell<Msg, R> = {
  /** The popup, with its family's tooltip behavior on it. */
  readonly popup: TagBuilder<Msg, R, "div">;
  readonly variant: "default" | "frosted";
  /** Whether the popup shows an index. */
  readonly open: boolean;
  /** Whether a closing popup still holds what it showed, which keeps it in the page while it fades. */
  readonly held: boolean;
  /** What opened the popup, a key opening it at once. */
  readonly openedBy: string | null;
  /** The pointer type that last moved the active index, or null. */
  readonly pointerType: string | null;
  /** The positioner's own attributes past its slot, class, role and place. */
  readonly positioner: Readonly<Record<string, string | undefined>>;
};

/**
 * The popup and its positioner, which every family's tooltip draws: the positioner pinned at the
 * viewport's origin in the top layer, where the chart's runtime places it, and the popup inside it.
 *
 * @param h - The view helper.
 * @param shell - The popup, its state and its positioner's attributes.
 * @param children - The popup's content.
 * @returns The positioner.
 */
export const tooltipShell = <Msg, R, RB>(
  h: Html.H<Msg>,
  shell: TooltipShell<Msg, R>,
  children: ReadonlyArray<View.Input<Msg, RB>>
): View.Content<Msg, R | RB> => {
  const { open, held, variant } = shell;
  // A key opens the popup at once, with no entrance, and a pointer opens it with the overlay's fade.
  const motion = open && shell.openedBy === "keyboard" ? "none" : "overlay";
  const popup = styled(shell.popup, tooltipPopupClass(variant, motion, undefined)).attrs({
    ...chartPart("tooltip"),
    "data-variant": variant,
    "data-input": tooltipInput(shell.pointerType),
    "data-open": open ? "" : undefined,
    "data-closed": open ? undefined : "",
    "aria-hidden": "true",
  });
  return Positioner(h, {
    view: (adapter) =>
      adapter
        .popoverBox(
          h.div.attrs({
            ...shell.positioner,
            "data-slot": TOOLTIP_POSITIONER["data-slot"],
            class: TOOLTIP_POSITIONER.className,
            role: "presentation",
            style: PINNED,
          })
        )
        .popover("manual", open || held)
        .children(popup.children(...children)),
  });
};

/**
 * A tooltip's TooltipTotal over a series model's stacks at a slot, as the cartesian and the clock
 * tooltips draw it.
 *
 * @param h - The view helper.
 * @param text - The series model and its words.
 * @param part - The part's display name, which an unknown stack's error names.
 * @param at - The slot, or null while none shows.
 * @returns The part.
 */
export const stackTotalPart =
  <Msg>(h: Html.H<Msg>, text: TextContext<unknown>, part: string, at: number | null) =>
  <R = never>({ element = h.div, stack, label, format }: ChartTooltipTotalOptions<Msg, R> = {}) => {
    const strings = CHART_STRINGS[text.locale];
    const stacks = text.model.stacks;
    const id = stack ?? stacks[0]?.id;
    const found = stacks.find((candidate) => candidate.id === id);
    if (stack !== undefined && found === undefined)
      throw new ChartCompositionError(
        part,
        "unknown-key",
        `received stack ${JSON.stringify(stack)}, which names no stack of two or more series. Use one of ${stacks.map((candidate) => JSON.stringify(candidate.id)).join(", ")}.`
      );
    const first = found?.keys[0];
    const total = found === undefined || at === null ? null : stackTotal(text, found.id, at);
    const value =
      total === null
        ? strings.pending
        : `${formatValue(text.locale, total.total, format ?? (first === undefined ? {} : text.config[first]?.format) ?? {}, "full").text}${total.incomplete ? ` (${strings.incomplete})` : ""}`;
    return element
      .attr("data-slot", "chart-tooltip-total")
      .children(h.span.children(label ?? strings.total), h.span.children(value));
  };

/**
 * The tooltip part of one chart render.
 *
 * @param h - The view helper.
 * @param core - The chart core's parts.
 * @param icons - The consumer's config, whose icons the derived config leaves out.
 * @returns The Tooltip part.
 */
export const tooltipPart = <Msg>(h: Html.H<Msg>, core: Core, icons: ChartIconConfig) => {
  const { derived, model, shown: point } = core;
  const { text, model: chart } = derived;
  const { held, openedBy } = model.tooltip;
  const open = point.slot !== null;
  // A closing popup keeps the point it showed while it fades out.
  const at = point.slot ?? held?.slot ?? null;
  const { label, items } = tooltipContentParts(h, { readout: seriesReadout(core), at }, icons);
  const stacks = chart.stacks.map(({ id }) => id);

  const content: ChartTooltipContent<Msg> = {
    stacks,
    label,
    items,
    total: stackTotalPart(h, text, "Chart.TooltipTotal", at),
  };

  const defaultContent = (parts: ChartTooltipContent<Msg>): ReadonlyArray<View.Input<Msg, never>> => [
    parts.label(),
    parts.items(),
    ...parts.stacks.map((stack) => parts.total({ element: h.div.key(stack), stack })),
  ];

  return <R = never, RB = never>(
    options: ChartTooltipOptions<Msg, R, RB> = {}
  ): View.Content<Msg, R | RB> => {
    const { element = h.div, variant = "default", anchor = "point" } = options;
    // A popup that rests on the marks' roof bridges the gap down to the plot's top, so a pointer that
    // moves straight up from the slot never leaves both the plot and the popup. The chart writes the
    // gap's height as `--_bridge` on the positioner.
    const roofed = anchor === "point" && derived.orientation === "vertical" && derived.panels.length === 0;
    const bridge = roofed ? h.span.key("bridge").attr("data-slot", "chart-tooltip-bridge") : null;
    return tooltipShell(
      h,
      {
        popup: core.tooltipPopup(element),
        variant,
        open,
        held: held !== null,
        openedBy,
        pointerType: model.pointer?.type ?? null,
        positioner: { "data-anchor": anchor },
      },
      [...(options.content ?? defaultContent)(content), bridge]
    );
  };
};
