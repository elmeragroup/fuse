/**
 * The table a live line chart's Table part lists, as the shared row table reads it: the readings of
 * one window back from the latest, newest first, as a live log reads, under the time and the value
 * columns, paged by row range past 500 readings.
 */
import { countOf } from "../../intl/count-of";
import { rowTablePages } from "./chart-row-pages";
import type { ChartTableModel, ChartTablePage } from "./chart-series-table";
import { CHART_STRINGS } from "./format/chart-strings";
import { POINT_WORDS } from "./format/point-words";
import type { LiveFeed } from "./layout/live-clock";
import { latestWindow, liveName, liveTimeText, liveValueText } from "./live-line-chart-text";
import type { LiveText } from "./live-line-chart-text";

/**
 * A live line chart's table over the feed the plot shows. Each row keys by its place on its page, so
 * a new reading updates the rows in place, and the first row is always the latest reading.
 *
 * @param text - Root's words.
 * @param feed - The shown feed.
 * @param name - The chart's name, which the generated caption leads with.
 * @returns The table, or null when the window holds no reading.
 */
export function liveTable(text: LiveText, feed: LiveFeed, name: string | undefined): ChartTableModel | null {
  const { points, duration } = feed;
  const { locale } = text;
  const span = latestWindow(points, duration);
  const count = span.end - span.first;
  if (count === 0) return null;
  let pages: ChartTablePage[] | null = null;
  const caption = [name, countOf(locale, count, POINT_WORDS[locale])].filter(Boolean).join(", ");
  const value = liveName(text);
  return {
    pages: () => (pages ??= rowTablePages(count, locale)),
    caption: () => ({ text: caption, spoken: caption }),
    xHeader: () => CHART_STRINGS[locale].xHeaderTime,
    heads: () => [{ text: value, spoken: value }],
    rows: (page) =>
      page.slots.flatMap((place, offset) => {
        // A row's place counts back from the latest reading.
        const point = points[span.end - 1 - place];
        if (point === undefined) return [];
        return [
          {
            key: offset,
            slot: place,
            head: liveTimeText(text, point.time, "full"),
            cells: [
              {
                kind: "value",
                key: "value",
                text: liveValueText(text, point.value, "full"),
                words: [],
                rows: 1,
              },
            ],
          },
        ];
      }),
    cell: () => null,
    hasColumn: () => false,
    timeZone: text.timeZone,
  };
}
