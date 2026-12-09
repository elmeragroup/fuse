"use client";

/**
 * The readout over a series model, which every family that builds a `CartesianModel` shares. Its
 * text comes from core's `chart-series-table`.
 */
import type { ReactElement } from "react";

import {
  fallbackSlot,
  readingText,
  seriesSwatch,
  slotShares,
  windowShares,
} from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import { slotLabel } from "@elmeragroup/fuse-core/components/chart/chart-text";
import type { TextContext } from "@elmeragroup/fuse-core/components/chart/chart-text";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import { seriesLabel } from "@elmeragroup/fuse-core/components/chart/format/series-label";
import { isThresholdColor } from "@elmeragroup/fuse-core/components/chart/layout/color-key";
import { assertKnownKey } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { seriesOf } from "@elmeragroup/fuse-core/components/chart/layout/series-of";
import { slotX } from "@elmeragroup/fuse-core/components/chart/layout/x-domain";

import type { ChartReadout, ReadoutItem } from "./chart-readout-port";
import type { ChartConfig, ChartQuality } from "./chart-types";

/** What a series readout takes from its Root beside the series model: its identity, store and calls. */
export type SeriesReadoutHost = Pick<
  ChartReadout,
  | "id"
  | "root"
  | "store"
  | "followers"
  | "select"
  | "registerToggleGroup"
  | "highlight"
  | "warnOnce"
  | "usePick"
>;

/**
 * The readout over a series model, which every family that builds a `CartesianModel` shares: an
 * index is a slot, the legend lists every config key, a threshold series listing both sides, and the
 * tooltip rows list every series at the active slot.
 *
 * @param context - The family's series model and words.
 * @param host - The Root's identity, store, calls and pick.
 * @param options - The readout's options.
 * @param options.look - The look a key's marks draw in, which its swatch wears. None by default.
 * @param options.known - The config a part's dataKey must name, the context's own by default. A
 *   radar past its series cap draws a capped config, and a part may still name a key it leaves out,
 *   which answers its label, icon and paint from this config at no index, and reads unselectable.
 * @returns The readout.
 */
export function seriesReadoutOf(
  context: TextContext<ReactElement>,
  host: SeriesReadoutHost,
  {
    look = () => undefined,
    known = context.config,
  }: {
    readonly look?: (key: string) => string | undefined;
    readonly known?: ChartConfig;
  } = {}
): ChartReadout {
  const { model, config } = context;
  const legendKeys = Object.keys(config);
  const seriesKeys = model.series.map(({ key }) => key);
  const items = new Map<string, ReadoutItem>();
  const item = (key: string): ReadoutItem | undefined => {
    const kept = items.get(key);
    if (kept !== undefined) return kept;
    const entry = known[key];
    if (entry === undefined) return undefined;
    const drawn = Object.hasOwn(config, key);
    const color = entry.color;
    const made: ReadoutItem = {
      index: drawn ? (seriesOf(model, key)?.seriesIndex ?? legendKeys.indexOf(key)) : undefined,
      label: seriesLabel({ config: known }, key),
      icon: entry.icon,
      selectable: drawn,
      sides: isThresholdColor(color) ? [color.above, color.below] : null,
    };
    items.set(key, made);
    return made;
  };
  return {
    ...host,
    locale: context.locale,
    window: model.window,
    empty: model.empty,
    legendKeys,
    toggleGroupName: CHART_STRINGS[context.locale].seriesGroup,
    item,
    assertKey: (part, key) => {
      assertKnownKey(part, known, key);
    },
    pointKey: (_active, near) => (near === null ? null : (model.series[near]?.key ?? null)),
    itemsFollowActive: false,
    tooltipKeys: () => seriesKeys,
    activeLabel: (active, format) => slotLabel(context, active, format).text,
    valueText: (key, at, format) => readingText(context, key, at, format),
    share: (key, at, digits) => slotShares(context, at, digits).get(key) ?? null,
    legendAt: (key, active, fallback) => active ?? fallbackSlot(context, key, fallback),
    legendShare: (key, digits) => windowShares(context, digits).get(key) ?? null,
    swatch: (key, at) => ({ paint: seriesSwatch(context, known, key, at), look: look(key) }),
    point: (active, near) => {
      const values: Record<string, number | null> = {};
      const quality: Record<string, ChartQuality> = {};
      for (const series of model.series) {
        const reading = series.readings[active];
        values[series.key] = reading?.kind === "reading" ? reading.value : null;
        if (reading?.kind === "reading") quality[series.key] = reading.quality;
        else if (reading?.kind === "missing") quality[series.key] = "missing";
      }
      return {
        index: active,
        x: slotX(model.domain, active),
        label: slotLabel(context, active),
        key: near === null ? null : (model.series[near]?.key ?? null),
        values,
        quality,
      };
    },
  };
}
