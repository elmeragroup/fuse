import type { SupportedLocale } from "../../intl/supported-locale";
/**
 * The pages of a table that pages by row range, as a scatter chart's and a live line chart's tables
 * do: 500 rows a page, each named by its range, such as `Rad 1 til 500`.
 */
import { PAGE_ROWS } from "./chart-series-table";
import type { ChartTablePage } from "./chart-series-table";
import { CHART_STRINGS } from "./format/chart-strings";

/**
 * A table's pages by row range: one page for an empty table, and otherwise 500 rows a page.
 *
 * @param count - How many rows the table holds.
 * @param locale - The locale the ranges print in.
 * @returns The pages, each listing its rows' places from 0.
 */
export function rowTablePages(count: number, locale: SupportedLocale): ChartTablePage[] {
  const strings = CHART_STRINGS[locale];
  const pages = Math.max(1, Math.ceil(count / PAGE_ROWS));
  return Array.from({ length: pages }, (_, key) => {
    const from = key * PAGE_ROWS;
    const to = Math.min(count, from + PAGE_ROWS);
    const range = strings.rowRange(String(from + 1), String(to));
    return {
      key,
      slots: Array.from({ length: to - from }, (__, offset) => from + offset),
      label: range,
      spoken: range,
    };
  });
}
