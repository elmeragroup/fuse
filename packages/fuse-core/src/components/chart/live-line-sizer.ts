import type { SupportedLocale } from "../../intl/supported-locale";
/**
 * The labels a live line chart's hidden sizers hold, so a column beside the plot takes the width of
 * the widest label it has printed under one locale and format, on the server and in every engine.
 */
import type { ValueFormat } from "./chart-types";
import { formatValue } from "./format/value-format";
import { labelWidth } from "./layout/label-width";
import { linearScale, scaleTicks } from "./layout/linear-scale";
import type { LiveFeed } from "./layout/live-clock";
import { liveDomain, liveExtent } from "./layout/live-window";
import { latestWindow } from "./live-line-chart-text";

/** The value ticks a domain aims for. */
export const LIVE_VALUE_TICKS = 5;

/** The widest label a sizer has held, and the scope it printed in: its locale and format. */
export type LiveWidest = { readonly text: string | null; readonly scope: string };

/**
 * The scope a sizer's labels print in: its locale and its format's options in key order, with an
 * option set to undefined left out. Two calls share a scope when they name one locale and formats
 * that `sameFormat` calls one.
 *
 * @param locale - The locale.
 * @param format - The format.
 * @returns The scope.
 */
export function liveSizerScope(locale: SupportedLocale, format: ValueFormat): string {
  const options = Object.entries(format)
    .filter(([, value]) => value !== undefined)
    .toSorted(([a], [b]) => (a < b ? -1 : 1));
  return JSON.stringify([locale, options]);
}

/** The widest of some labels by their width estimate, the first on a tie, or null for none. */
function widestOf(texts: readonly string[]): string | null {
  let widest: string | null = null;
  for (const text of texts) if (widest === null || labelWidth(text) > labelWidth(widest)) widest = text;
  return widest;
}

/**
 * The widest label shown so far under one locale and format, by its width estimate. It is the widest
 * of the labels shown now, or a wider one shown before. Another locale or format starts over, since
 * its labels print differently.
 *
 * @param held - The widest label held so far, or null for none.
 * @param texts - The labels shown now.
 * @param scope - The scope they print in, from `liveSizerScope`.
 * @returns The widest label to hold now, `held` itself when it stays.
 */
export function liveWidest(held: LiveWidest | null, texts: readonly string[], scope: string): LiveWidest {
  const now = widestOf(texts);
  const same = held?.scope === scope;
  const keeps = same && held.text !== null && (now === null || labelWidth(held.text) >= labelWidth(now));
  const text = keeps ? held.text : now;
  return same && text === held.text ? held : { text, scope };
}

/**
 * The labels a sizer prints: the ones shown now and the widest held, each once, since two labels
 * that print alike take the same width.
 *
 * @param texts - The labels shown now.
 * @param widest - The widest label held.
 * @returns The labels.
 */
export function liveSizerTexts(texts: readonly string[], widest: string | null): string[] {
  return [...new Set(widest === null ? texts : [...texts, widest])];
}

/**
 * The tick labels of the domain the latest window's readings fit, which size the value axis column.
 *
 * @param feed - The shown feed.
 * @param locale - The locale.
 * @param format - The axis's format.
 * @returns The labels, none for a feed with no value.
 */
export function liveSizerLabels(feed: LiveFeed, locale: SupportedLocale, format: ValueFormat): string[] {
  if (feed.tip === null) return [];
  const extent = liveExtent(feed.points, latestWindow(feed.points, feed.duration), feed.tip);
  return scaleTicks(linearScale(liveDomain(extent), [0, 1]), LIVE_VALUE_TICKS).map(
    (value) => formatValue(locale, value, format, "tick").text
  );
}
