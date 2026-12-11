import { countOf } from "../../intl/count-of";
/**
 * The table a scatter chart's Table part lists, in a module of the Table's own, so a Root with no
 * Table never loads it: one row per point in the walk order, by x, then y, then series, under the
 * series, x and y columns, paged by row range past 500 points.
 */
import { rowTablePages } from "./chart-row-pages";
import type { ChartTableModel, ChartTablePage } from "./chart-series-table";
import { POINT_WORDS } from "./format/point-words";
import { SCATTER_STRINGS } from "./format/scatter-strings";
import { seriesLabel } from "./format/series-label";
import { pointOf } from "./layout/scatter-model";
import { axisNames, xValueText, yValueText } from "./scatter-chart-text";
import type { ScatterText } from "./scatter-chart-text";

/**
 * A scatter chart's table. Each row keys by its place on its page, so a page or data change updates
 * the rows in place.
 *
 * @param text - The Root's words.
 * @param name - The chart's name, which the generated caption leads with.
 * @returns The table.
 */
export function scatterTable(text: ScatterText, name: string | undefined): ChartTableModel {
  const { model, locale } = text;
  const names = axisNames(text);
  let pages: ChartTablePage[] | null = null;
  const caption = [name, countOf(locale, model.count, POINT_WORDS[locale])].filter(Boolean).join(", ");
  return {
    pages: () => (pages ??= rowTablePages(model.count, locale)),
    caption: () => ({ text: caption, spoken: caption }),
    xHeader: () => SCATTER_STRINGS[locale].seriesHeader,
    heads: () => [
      { text: names.x, spoken: names.x },
      { text: names.y, spoken: names.y },
    ],
    rows: (page) =>
      page.slots.map((place, offset) => {
        const { key, x, y } = pointOf(model, model.order[place] ?? 0);
        return {
          key: offset,
          slot: place,
          head: seriesLabel(text, key),
          cells: [
            { kind: "value", key: "x", text: xValueText(text, x, "full"), words: [], rows: 1 },
            { kind: "value", key: "y", text: yValueText(text, key, y, "full"), words: [], rows: 1 },
          ],
        };
      }),
    cell: () => null,
    hasColumn: () => false,
    timeZone: "UTC",
  };
}
