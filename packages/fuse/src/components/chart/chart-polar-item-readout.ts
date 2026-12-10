"use client";

/**
 * The readout of a pie and a radial chart, which their Roots attach to the item model: the legend
 * lists the items, Other last, and the tooltip shows the active item alone.
 */
import type { ReactElement } from "react";

import type { ItemSource } from "@elmeragroup/fuse-core/components/chart/chart-polar-item";
import {
  paintOf,
  qualityOf,
  valueOf,
  valueText,
} from "@elmeragroup/fuse-core/components/chart/chart-polar-item";
import type { ItemModel } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { POLAR_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/polar-strings";
import { seriesLabel } from "@elmeragroup/fuse-core/components/chart/format/series-label";
import { assertKnownKey } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { OTHER_KEY } from "@elmeragroup/fuse-core/components/chart/layout/pie";

import type { PolarKernel, PolarModel } from "./chart-polar-context";
import type { ChartReadout, ReadoutItem } from "./chart-readout-port";
import type { ChartQuality } from "./chart-types";

/**
 * An item model with its readout over the Root's kernel.
 *
 * @param model - A pie's or a radial chart's model.
 * @returns The model the Root takes.
 */
export function withItemReadout(model: ItemModel<ReactElement>): PolarModel {
  const { source, empty } = model.reader;
  return { ...model, readout: (kernel) => itemReadout(source, kernel, empty) };
}

/** The readout over items. */
function itemReadout(source: ItemSource<ReactElement>, kernel: PolarKernel, empty: boolean): ChartReadout {
  const { items, input } = source;
  const { locale } = input;
  const indexOf = new Map(items.map(({ key }, index) => [key, index]));
  const readoutItems = new Map(
    items.map((item, index): [string, ReadoutItem] => [
      item.key,
      {
        index,
        label: item.label,
        icon: item.icon,
        selectable: item.key !== OTHER_KEY && Object.hasOwn(input.config, item.key),
        sides: null,
      },
    ])
  );
  // A config key that draws no item, folded into Other or with no row, still answers its label and
  // paint from config, as a cartesian key with no series does, at no index and with no value.
  for (const key of Object.keys(input.config)) {
    if (readoutItems.has(key)) continue;
    readoutItems.set(key, {
      index: undefined,
      label: seriesLabel({ config: input.config }, key),
      icon: input.config[key]?.icon,
      selectable: false,
      sides: null,
    });
  }
  // Each config key's own reading, the row of its category, a folded one's included. Duplicates are
  // already dropped, and lookups go by config key.
  const ownRows = new Map(source.rows.map((row) => [row.category, row]));
  // Each config key reads its own row, so a folded category keeps its reading, and Other, which
  // names no config key, has none. Neither depends on the active item.
  const values: Record<string, number | null> = {};
  const quality: Record<string, ChartQuality> = {};
  for (const key of Object.keys(input.config)) {
    const row = ownRows.get(key);
    const value = row === undefined ? null : valueOf(row.reading);
    values[key] = value;
    // A reading with no quality state is measured; a pending one, with no value, has no entry.
    const state = row === undefined ? undefined : qualityOf(row.reading);
    if (state !== undefined) quality[key] = state;
    else if (value !== null) quality[key] = "measured";
  }
  const itemAt = (key: string) => items[indexOf.get(key) ?? -1];
  return {
    id: kernel.id,
    locale,
    root: kernel.root,
    store: kernel.store,
    followers: kernel.followers,
    window: items.length === 0 ? null : { first: 0, last: items.length - 1 },
    empty,
    legendKeys: items.map(({ key }) => key),
    toggleGroupName: POLAR_STRINGS[input.locale].categoryGroup,
    item: (key) => readoutItems.get(key),
    assertKey: (part, key) => {
      // Other is no config key, so naming it fails as any other unknown key does.
      assertKnownKey(part, input.config, key);
    },
    pointKey: (active) => (active === null ? null : (items[active]?.key ?? null)),
    itemsFollowActive: true,
    tooltipKeys: (active) => {
      const item = active === null ? undefined : items[active];
      return item === undefined ? [] : [item.key];
    },
    activeLabel: (active) => items[active]?.label.text ?? "",
    valueText: (key, _at, format) => {
      const item = itemAt(key);
      return item === undefined ? "" : valueText(locale, item, format).text;
    },
    share: (key, _at, digits) => source.share(indexOf.get(key) ?? -1, digits),
    legendAt: (key) => indexOf.get(key) ?? null,
    legendShare: (key, digits) => source.share(indexOf.get(key) ?? -1, digits),
    swatch: (key) => ({
      paint: itemAt(key)?.paint ?? (Object.hasOwn(input.config, key) ? paintOf(input.config, key) : ""),
      look: undefined,
    }),
    point: (active) => {
      const item = items[active];
      return {
        index: active,
        x: item?.key === OTHER_KEY ? item.label.text : (item?.key ?? ""),
        label: item?.label ?? { text: "", spoken: "" },
        key: item === undefined || item.key === OTHER_KEY ? null : item.key,
        values,
        quality,
      };
    },
    select: kernel.select,
    registerToggleGroup: kernel.registerToggleGroup,
    highlight: kernel.highlight,
    warnOnce: kernel.warnOnce,
    usePick: kernel.usePick,
  };
}
