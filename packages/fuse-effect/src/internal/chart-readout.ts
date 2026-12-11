// The readout port: what every chart core gives the parts the families share, the legend, the
// legend toggles and the tooltip's rows, as React Fuse's `chart-readout-port.ts` does. A shared part
// reads its chart through this record alone, so a family hands it its own model and never another
// family's. An index names what the readout steps through: a slot on a cartesian chart, an item such
// as a slice or a ring on a pie or a radial chart. A key names a config key, a series or a category.
import type * as Component from "effect/ui/Component";

import {
  fallbackSlot,
  readingText,
  seriesSwatch,
  slotShares,
  windowShares,
} from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import { slotLabel } from "@elmeragroup/fuse-core/components/chart/chart-text";
import type { TextContext } from "@elmeragroup/fuse-core/components/chart/chart-text";
import type {
  ChartFallback,
  ChartThresholdSide,
  ValueFormat,
  XFormat,
} from "@elmeragroup/fuse-core/components/chart/chart-types";
import { seriesLabel } from "@elmeragroup/fuse-core/components/chart/format/series-label";
import { barForm, drawnBarVariant } from "@elmeragroup/fuse-core/components/chart/layout/bar-geometry";
import { isThresholdColor } from "@elmeragroup/fuse-core/components/chart/layout/color-key";
import { assertKnownKey } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { seriesOf } from "@elmeragroup/fuse-core/components/chart/layout/series-of";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import type { ChartCore } from "./chart-core";
import type { PolarCore } from "./polar-core";

/** One legend entry's or tooltip row's subject: a series on a cartesian chart, a category on a polar one. */
export type ReadoutItem = {
  /**
   * Its position among the chart's items, which `data-series` carries, or undefined for a config key
   * that draws no item, such as a pie's folded key.
   */
  readonly index: number | undefined;
  /** Its visible name. */
  readonly label: string;
  /** Whether the default legend toggle group lists a toggle for it. */
  readonly selectable: boolean;
  /** The two sides of a threshold color, above first, or null for every other color. */
  readonly sides: readonly [ChartThresholdSide, ChartThresholdSide] | null;
};

type CartesianParts = Component.Headless.Parts<typeof ChartCore>;

/** A legend toggle's behavior on its button, which a press asks for its key with. */
export type ReadoutToggle = CartesianParts["toggle"] | Component.Headless.Parts<typeof PolarCore>["toggle"];

/** What a chart core's readout gives the shared parts. */
export type ChartReadout = {
  readonly locale: SupportedLocale;
  /** The legend's keys in legend order. */
  readonly legendKeys: readonly string[];
  /** The toggle group's default name: the series word, or the category word on a polar chart. */
  readonly toggleGroupName: string;
  /** The selected key, or null. */
  readonly selected: string | null;
  /** A key's item, or undefined for a key the chart lacks. */
  readonly item: (key: string) => ReadoutItem | undefined;
  /**
   * Checks a key a part names explicitly.
   *
   * @throws {ChartCompositionError} `unknown-key` for a key the config lacks.
   */
  readonly assertKey: (part: string, key: string) => void;
  /** A key's swatch paint at an index, or over everything at null, and the look its marks draw in. */
  readonly swatch: (
    key: string,
    at: number | null
  ) => { readonly paint: string; readonly look: string | undefined };
  /** The keys the tooltip's rows show at an index: every series, or the active item alone. */
  readonly tooltipKeys: (at: number) => readonly string[];
  /** An index's label, in a format or the chart's own. */
  readonly activeLabel: (at: number, format: XFormat | undefined) => string;
  /** A key's reading at an index, as a tooltip row or a legend value prints it. */
  readonly valueText: (key: string, at: number, format: ValueFormat | undefined) => string;
  /** A key's share in percent at an index, or null for a zero denominator. */
  readonly share: (key: string, at: number, digits: number) => number | null;
  /** The index a legend value prints: the active one, else the one its fallback keyword selects. */
  readonly legendAt: (key: string, fallback: ChartFallback) => number | null;
  /** A key's legend share in percent, or null for a zero denominator. */
  readonly legendShare: (key: string, digits: number) => number | null;
  /** The legend toggle's behavior on its button. */
  readonly toggle: ReadoutToggle;
};

/** What a series readout reads of its core beside the family's words. */
export type SeriesReadoutHost = {
  /** The selected key, or null. */
  readonly selected: string | null;
  /** The active slot, which a legend value prints before its fallback. */
  readonly active: number | null;
  /** The toggle group's default name. */
  readonly seriesGroup: string;
  readonly toggle: ReadoutToggle;
};

/** Each context's legend shares by digits, so a legend that renders again on a step sums no window again. */
const legendShares = new WeakMap<TextContext, Map<number, ReadonlyMap<string, number | null>>>();

/**
 * Every series' share of the window's total, made once for a context and a digit count.
 *
 * @param text - The family's series model and words.
 * @param digits - The fraction digits each share rounds to.
 * @returns Each key's share in percent, or null for a zero denominator.
 */
const keptWindowShares = (text: TextContext, digits: number): ReadonlyMap<string, number | null> => {
  const byDigits = legendShares.get(text) ?? new Map<number, ReadonlyMap<string, number | null>>();
  legendShares.set(text, byDigits);
  const found = byDigits.get(digits);
  if (found !== undefined) return found;
  const made = windowShares(text, digits);
  byDigits.set(digits, made);
  return made;
};

/**
 * The readout over a series model, which every family that builds a `CartesianModel` shares, as
 * React Fuse's `seriesReadoutOf`: an index is a slot, the legend lists every config key, a threshold
 * series listing both sides, and the tooltip's rows list every series at the active slot.
 *
 * @param text - The family's series model and words.
 * @param host - What the readout reads of the core.
 * @param options - The readout's options.
 * @param options.look - The look a key's marks draw in, which its swatch wears. None by default.
 * @param options.known - The config a part's `dataKey` must name, the context's own by default. A
 *   radar past its series cap draws a capped config, and a part may still name a key it leaves out,
 *   which answers its label and paint from this config at no index, and reads unselectable.
 * @returns The readout.
 */
export const seriesReadoutOf = (
  text: TextContext,
  host: SeriesReadoutHost,
  {
    look = () => undefined,
    known = text.config,
  }: {
    readonly look?: (key: string) => string | undefined;
    readonly known?: TextContext["config"];
  } = {}
): ChartReadout => {
  const { model, config } = text;
  const keys = Object.keys(config);
  const seriesKeys = model.series.map(({ key }) => key);
  return {
    locale: text.locale,
    legendKeys: keys,
    toggleGroupName: host.seriesGroup,
    selected: host.selected,
    item: (key) => {
      const entry = known[key];
      if (entry === undefined) return undefined;
      const drawn = Object.hasOwn(config, key);
      const color = entry.color;
      return {
        index: drawn ? (seriesOf(model, key)?.seriesIndex ?? keys.indexOf(key)) : undefined,
        label: seriesLabel({ config: known }, key).text,
        selectable: drawn,
        sides: isThresholdColor(color) ? [color.above, color.below] : null,
      };
    },
    assertKey: (part, key) => assertKnownKey(part, known, key),
    swatch: (key, at) => ({ paint: seriesSwatch(text, known, key, at), look: look(key) }),
    tooltipKeys: () => seriesKeys,
    activeLabel: (at, format) => slotLabel(text, at, format).text,
    valueText: (key, at, format) => readingText(text, key, at, format),
    share: (key, at, digits) => slotShares(text, at, digits).get(key) ?? null,
    legendAt: (key, fallback) => host.active ?? fallbackSlot(text, key, fallback),
    legendShare: (key, digits) => keptWindowShares(text, digits).get(key) ?? null,
    toggle: host.toggle,
  };
};

/**
 * The cartesian chart's readout over its core's parts of one render.
 *
 * @param core - The chart core's parts.
 * @returns The readout the shared parts read.
 */
export const seriesReadout = (core: CartesianParts): ChartReadout => {
  const { text, config, model, orientation } = core.derived;
  return seriesReadoutOf(
    text,
    {
      selected: core.selected,
      active: core.point.slot,
      seriesGroup: core.strings.seriesGroup,
      toggle: core.toggle,
    },
    {
      look: (key) => {
        const drawn = drawnBarVariant(config[key]?.barVariant ?? "default", barForm(model, orientation));
        return drawn === "default" ? undefined : drawn;
      },
    }
  );
};
