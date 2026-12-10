// The readouts and table ports of the polar families over their core. A pie's and a radial chart's
// readout is React Fuse's `chart-polar-item-readout.ts`: the legend lists the items, Other last, and
// a config key that draws no item, folded into Other or with no row, answers its label and paint
// from config at no index and with no value. A radar's and a clock's is the shared series readout
// over their slots, as React Fuse's `chart-polar-series-readout.ts`.
import type * as Component from "effect/ui/Component";

import type { ItemSource } from "@elmeragroup/fuse-core/components/chart/chart-polar-item";
import { paintOf, valueText } from "@elmeragroup/fuse-core/components/chart/chart-polar-item";
import type { PolarTableInput, SeriesModel } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { seriesTable } from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import type { ChartTableModel } from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import { POLAR_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/polar-strings";
import { seriesLabel } from "@elmeragroup/fuse-core/components/chart/format/series-label";
import { assertKnownKey } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { OTHER_KEY } from "@elmeragroup/fuse-core/components/chart/layout/pie";
import { itemTable } from "@elmeragroup/fuse-core/components/chart/polar-item-table";

import { seriesReadoutOf } from "./chart-readout";
import type { ChartReadout, ReadoutItem } from "./chart-readout";
import type { ChartTablePort } from "./chart-table";
import type { PolarCore } from "./polar-core";

/**
 * The readout over a pie's or a radial chart's items.
 *
 * @param core - The polar core's parts of one render.
 * @param source - The items the model reads, with their shares.
 * @returns The readout the shared parts read.
 */
export const itemReadout = (
  core: Component.Headless.Parts<typeof PolarCore>,
  source: ItemSource
): ChartReadout => {
  const { items, input } = source;
  const { locale, config } = input;
  const indexOf = new Map(items.map(({ key }, index) => [key, index]));
  const readoutItems = new Map(
    items.map((item, index): [string, ReadoutItem] => [
      item.key,
      {
        index,
        label: item.label.text,
        selectable: item.key !== OTHER_KEY && Object.hasOwn(config, item.key),
        sides: null,
      },
    ])
  );
  for (const key of Object.keys(config)) {
    if (readoutItems.has(key)) continue;
    readoutItems.set(key, {
      index: undefined,
      label: seriesLabel({ config }, key).text,
      selectable: false,
      sides: null,
    });
  }
  const itemAt = (key: string) => items[indexOf.get(key) ?? -1];
  return {
    locale,
    legendKeys: items.map(({ key }) => key),
    toggleGroupName: POLAR_STRINGS[locale].categoryGroup,
    selected: core.selected,
    item: (key) => readoutItems.get(key),
    // Other is no config key, so naming it fails as any other unknown key does.
    assertKey: (part, key) => assertKnownKey(part, config, key),
    swatch: (key) => ({
      paint: itemAt(key)?.paint ?? (Object.hasOwn(config, key) ? paintOf(config, key) : ""),
      look: undefined,
    }),
    tooltipKeys: (at) => {
      const item = items[at];
      return item === undefined ? [] : [item.key];
    },
    activeLabel: (at) => items[at]?.label.text ?? "",
    valueText: (key, _at, format) => {
      const item = itemAt(key);
      return item === undefined ? "" : valueText(locale, item, format).text;
    },
    share: (key, _at, digits) => source.share(indexOf.get(key) ?? -1, digits),
    legendAt: (key) => indexOf.get(key) ?? null,
    legendShare: (key, digits) => source.share(indexOf.get(key) ?? -1, digits),
    toggle: core.toggle,
  };
};

/** Each item table input's table model, built once, as the cartesian Table builds its own. */
const itemTables = new WeakMap<PolarTableInput, ChartTableModel>();

/**
 * The table port over a pie's or a radial chart's items: every category unfolded, with its value
 * and its share or maximum.
 *
 * @param core - The polar core's parts of one render.
 * @param input - The model's table input, which holds items.
 * @returns The port the Table part reads.
 */
export const itemTablePort = (
  core: Component.Headless.Parts<typeof PolarCore>,
  input: PolarTableInput
): ChartTablePort => ({
  id: core.id,
  locale: core.locale,
  table: () => {
    if (core.polar.empty) return null;
    // A pie and a radial chart build their models with items, so a series table here is a defect.
    if (input.kind !== "items") throw new Error("An item Table read a series table, which lists no items.");
    const kept = itemTables.get(input);
    if (kept !== undefined) return kept;
    const made = itemTable(input.source, input.shares);
    itemTables.set(input, made);
    return made;
  },
  shown: core.model.table.shown,
  page: core.model.table.page,
  tableToggle: core.tableToggle,
  tableContent: core.tableContent,
  tablePage: core.tablePage,
});

/** Each series table input's table model, built once. */
const seriesTables = new WeakMap<PolarTableInput, ChartTableModel>();

/**
 * The readout over a radar's or a clock's series: the shared series readout over the family's slots.
 *
 * @param core - The polar core's parts of one render.
 * @param polar - The family's series model.
 * @returns The readout the shared parts read.
 */
export const polarSeriesReadout = (
  core: Component.Headless.Parts<typeof PolarCore>,
  polar: SeriesModel
): ChartReadout =>
  seriesReadoutOf(
    polar.reader.context,
    {
      selected: core.selected,
      active: core.point.slot,
      seriesGroup: core.strings.seriesGroup,
      toggle: core.toggle,
    },
    { known: polar.reader.known }
  );

/**
 * The table port over a radar's categories or a clock's slots, one column per series.
 *
 * @param core - The polar core's parts of one render.
 * @param input - The model's table input, which holds series.
 * @returns The port the Table part reads.
 */
export const seriesTablePortOf = (
  core: Component.Headless.Parts<typeof PolarCore>,
  input: PolarTableInput
): ChartTablePort => ({
  id: core.id,
  locale: core.locale,
  table: () => {
    if (core.polar.empty) return null;
    // A radar and a clock build their models with series, so an item table here is a defect.
    if (input.kind !== "series") throw new Error("A series Table read an item table, which lists no series.");
    const kept = seriesTables.get(input);
    if (kept !== undefined) return kept;
    const made = seriesTable(input.context, input.keys);
    seriesTables.set(input, made);
    return made;
  },
  shown: core.model.table.shown,
  page: core.model.table.page,
  tableToggle: core.tableToggle,
  tableContent: core.tableContent,
  tablePage: core.tablePage,
});
