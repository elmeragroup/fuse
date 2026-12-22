// The cartesian chart's table: React Fuse's `Chart.Table`, a "Show as table" button and the chart's
// data as a table that stays in the accessibility tree while it is visually collapsed, with the
// pagination past 500 rows. Its rows draw in a keyed plain child that takes the table model and the
// shown page by identity, so a render of the chart that leaves both alone renders no row.
import { LocalizedStringFormatter } from "@internationalized/string";
import * as Schema from "effect/Schema";
import type * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { seriesTable } from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import type {
  ChartTableCell,
  ChartTableModel,
  ChartTablePage,
} from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import { tableColumnText } from "@elmeragroup/fuse-core/components/chart/chart-table-column";
import type { ValueFormat, XFormat } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import type { FormattedText } from "@elmeragroup/fuse-core/components/chart/format/formatted-text";
import {
  ChartDataError,
  DATA_MESSAGES,
  isChartDevelopment,
} from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { slotIds } from "@elmeragroup/fuse-core/components/chart/layout/slot-keys";
import { pageStatus } from "@elmeragroup/fuse-core/components/data-table/data-table-pagination-status";
import { dataTableStrings } from "@elmeragroup/fuse-core/components/data-table/intl/index";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { SUPPORTED_LOCALES } from "@elmeragroup/fuse-core/intl/supported-locale";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { Button } from "../button";
import { CaretDoubleLeft, CaretDoubleRight, CaretLeft, CaretRight } from "../icons";
import { TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "../table";
import type { ChartCore } from "./chart-core";
import type { Derived } from "./chart-derive";
import { own } from "./chart-model";
import type { LiveCore } from "./live-line-core";
import type { PolarCore } from "./polar-core";
import type { ScatterCore } from "./scatter-core";
import type { TagBuilder } from "./styled";
import { drawTableRoot } from "./table-root";

/**
 * An extra table column, for a row column the chart does not plot, such as a change percentage or
 * the hour of a day's peak. Number cells print through a `ValueFormat`, `Date` cells through an
 * `XFormat` in the chart's zone, strings verbatim, and every other cell as `–`. A format that does
 * not fit its cells throws `table-column-format` in development and warns once in production, and a
 * column no row holds warns `absent-column` in development.
 */
export type ChartTableColumn = {
  /** The row column to list. It names a row column, not a config key. */
  readonly dataKey: string;
  /** The column header. It wraps at spaces, as every chart table header does. */
  readonly header: string;
  /** How number and `Date` cells print. */
  readonly format?: ValueFormat | XFormat | undefined;
};

/** A Table's options. */
export type ChartTableOptions<Msg, R> = {
  /** The element around the button, the table and the pagination, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** The table's caption, in place of the generated one, which names the chart and the period. */
  readonly caption?: string | undefined;
  /** The first column's header, in place of the one the interval picks. */
  readonly xHeader?: string | undefined;
  /**
   * The show button's text, in place of the dictionary's "Show as table". The button shows the
   * table and moves focus to it. While collapsed the table stays out of the Tab order and stays in
   * the accessibility tree. Past 500 rows it pages, by calendar period on a time axis, so a year of
   * hours reads as 53 ISO weeks, and by 500 rows otherwise.
   */
  readonly showLabel?: string | undefined;
  /** The hide button's text, in place of the dictionary's "Hide table". */
  readonly hideLabel?: string | undefined;
  /** Extra columns, after the series and total columns. */
  readonly columns?: readonly ChartTableColumn[] | undefined;
};

type Core = Component.Headless.Parts<typeof ChartCore>;
type PolarParts = Component.Headless.Parts<typeof PolarCore>;
type ScatterParts = Component.Headless.Parts<typeof ScatterCore>;
type LiveParts = Component.Headless.Parts<typeof LiveCore>;

/** What a chart core gives the shared Table part: its table model, its state and its buttons. */
export type ChartTablePort = {
  /** The id prefix every generated id of the chart starts with. */
  readonly id: string;
  readonly locale: SupportedLocale;
  /** The chart's table model, or null for an empty chart, which draws no Table. */
  readonly table: () => ChartTableModel | null;
  /** Whether the table shows. */
  readonly shown: boolean;
  /** The key of the page the reader last showed, or null for the first. */
  readonly page: number | null;
  /** The show and hide button's behavior. */
  readonly tableToggle: Core["tableToggle"];
  /** The table's behavior, which takes focus when the table shows. */
  readonly tableContent: Core["tableContent"];
  /** A page button's behavior. */
  readonly tablePage:
    | Core["tablePage"]
    | PolarParts["tablePage"]
    | ScatterParts["tablePage"]
    | LiveParts["tablePage"];
};

/** A table model, compared by identity: `tableOf` returns one per derived chart. */
const TableModelSchema = own<ChartTableModel>("ChartTableModel", (left, right) => left === right);

/** A table page, compared by identity: a table model builds its pages once. */
const TablePageSchema = own<ChartTablePage>("ChartTablePage", (left, right) => left === right);

/**
 * The extra columns, compared by value: a consumer's view writes a new array on every render, and
 * its formats are plain options, so equal columns render no row again.
 */
const ColumnsSchema = own<readonly ChartTableColumn[]>(
  "ChartTableColumn[]",
  (left, right) => left === right || JSON.stringify(left) === JSON.stringify(right)
);

/** The `table-column-format` warnings given, by table model, so production warns once per column. */
const warned = new WeakMap<ChartTableModel, Set<string>>();

/** Warns once per table model, rule and column. */
const warnOnce = (table: ChartTableModel, rule: string, dataKey: string, message: string): void => {
  const given = warned.get(table) ?? new Set<string>();
  warned.set(table, given);
  const id = `${rule} ${dataKey}`;
  if (given.has(id)) return;
  given.add(id);
  console.warn(message);
};

/** An extra column's cell text, throwing or warning `table-column-format` for a format that does not fit. */
const columnCell = (
  table: ChartTableModel,
  slot: number,
  column: ChartTableColumn,
  locale: SupportedLocale
) => {
  const { text, mismatch } = tableColumnText(
    locale,
    table.timeZone,
    table.cell(slot, column.dataKey),
    column.format
  );
  if (mismatch) {
    const message = DATA_MESSAGES["table-column-format"];
    if (isChartDevelopment()) throw new ChartDataError("Chart.TableColumn", "table-column-format", message);
    warnOnce(table, "table-column-format", column.dataKey, `Chart.TableColumn ${message}`);
  }
  return text;
};

/** The words a twin cell shows and speaks: one text, or the shown text hidden beside the spoken. */
const twin = <Msg>(h: Html.H<Msg>, text: FormattedText): ReadonlyArray<View.Input<Msg, never>> =>
  text.text === text.spoken
    ? [text.text]
    : [h.span.attr("aria-hidden", "true").children(text.text), h.span.class("sr-only").children(text.spoken)];

/**
 * One body cell: its text with each word in parentheses after it, or words for screen readers
 * alone. The space before each word sits outside the word's muted span, because accessible-name
 * rules that join inline children drop a space inside it.
 */
const bodyCell = (h: Html.H<never>, cell: ChartTableCell): View.Input<never, never> => {
  if (cell.kind === "covered") return null;
  const td = TableCell(h).key(cell.key);
  const spanned = cell.rows > 1 ? td.attr("rowspan", String(cell.rows)) : td;
  if (cell.kind === "silent") return spanned.children(h.span.class("sr-only").children(cell.spoken));
  return spanned.children(
    ...twin(h, cell.text),
    ...cell.words.flatMap((word) => [" ", h.span.attr("data-quality", "").children(`(${word})`)])
  );
};

/** The shown page's rows, a keyed plain child that renders only when the model or the page changes. */
export const FuseChartRows = Html.component({
  name: "FuseChartRows",
  props: Schema.Struct({
    table: TableModelSchema,
    page: TablePageSchema,
    columns: ColumnsSchema,
    locale: Schema.Literals(SUPPORTED_LOCALES),
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const { table, page, columns, locale } = h.props;
    return TableBody(h).children(
      ...table.rows(page).map((row) =>
        TableRow(h)
          .key(String(row.key))
          .children(
            TableHead(h)
              .attr("scope", "row")
              .children(...twin(h, row.head)),
            ...row.cells.map((cell) => bodyCell(h, cell)),
            ...columns.map((column) =>
              TableCell(h)
                .key(`column:${column.dataKey}`)
                .children(
                  h.span
                    .attr("data-slot", "chart-table-column")
                    .children(...twin(h, columnCell(table, row.slot, column, locale)))
                )
            )
          )
      )
    );
  },
});

const tables = new WeakMap<Derived, Map<string, ChartTableModel>>();

/** The table model of a derived chart and its name, one per pair, so its pages build once. */
const tableOf = (derived: Derived, name: string | undefined): ChartTableModel => {
  const byName = tables.get(derived) ?? new Map<string, ChartTableModel>();
  tables.set(derived, byName);
  const key = name ?? "";
  const kept = byName.get(key);
  if (kept !== undefined) return kept;
  const made = seriesTable({ ...derived.text, name, rows: derived.data }, slotIds(derived.model.domain));
  byName.set(key, made);
  return made;
};

/** The page a key names, or the nearest remaining one when its period vanished. */
const shownPage = (pages: readonly ChartTablePage[], key: number | null): number => {
  if (key === null) return 0;
  let index = 0;
  let distance = Number.POSITIVE_INFINITY;
  pages.forEach((page, position) => {
    const gap = Math.abs(page.key - key);
    if (gap < distance) {
      distance = gap;
      index = position;
    }
  });
  return index;
};

/**
 * The cartesian chart's table port over its core's parts of one render.
 *
 * @param core - The chart core's parts.
 * @param name - The chart's `label`, which the generated caption names.
 * @returns The port the Table part reads.
 */
export const seriesTablePort = (core: Core, name: string | undefined): ChartTablePort => ({
  id: core.id,
  locale: core.derived.text.locale,
  table: () => (core.derived.model.empty ? null : tableOf(core.derived, name)),
  shown: core.model.table.shown,
  page: core.model.table.page,
  tableToggle: core.tableToggle,
  tableContent: core.tableContent,
  tablePage: core.tablePage,
});

/**
 * The Table part of one chart render.
 *
 * @param h - The view helper.
 * @param port - The chart's table port.
 * @returns The Table.
 */
export const tablePart =
  <Msg>(h: Html.H<Msg>, port: ChartTablePort) =>
  <R = never>(options: ChartTableOptions<Msg, R> = {}): TagBuilder<Msg, R, "div"> | null => {
    const table = port.table();
    if (table === null) return null;
    const { locale, id } = port;
    const strings = CHART_STRINGS[locale];
    const pages = table.pages();
    const index = shownPage(pages, port.page);
    const page = pages[index] ?? { key: 0, slots: [], label: "", spoken: "" };
    const { shown } = port;
    const tableId = `${id}-rows`;
    const element = options.element ?? h.div;
    const head = table.heads();
    const columns = options.columns ?? [];
    if (isChartDevelopment())
      for (const column of columns)
        if (!table.hasColumn(column.dataKey))
          warnOnce(
            table,
            "absent-column",
            column.dataKey,
            `Chart.TableColumn lists ${JSON.stringify(column.dataKey)}, a column no row holds, so every cell prints –. Check the dataKey against the rows.`
          );
    return element.attr("data-slot", "chart-table").children(
      Button(h, {
        variant: "outline",
        size: "xs",
        element: port.tableToggle(h.button.attrs({ ...chartPart("table-toggle"), "aria-controls": tableId })),
      }).children(
        shown ? (options.hideLabel ?? strings.hideTable) : (options.showLabel ?? strings.showTable)
      ),
      drawTableRoot(h, port.tableContent(h.table), {
        weightedMinWidth: undefined,
        tableClass: undefined,
        tableTabIndex: shown ? "0" : "-1",
      })
        .attrs({
          id: tableId,
          "data-slot": "chart-table-content",
          class: shown ? undefined : "sr-only",
        })
        .children(
          TableCaption(h).children(
            ...(options.caption === undefined ? twin(h, table.caption()) : [options.caption])
          ),
          TableHeader(h).children(
            TableRow(h).children(
              TableHead(h)
                .attr("scope", "col")
                .children(options.xHeader ?? table.xHeader()),
              // The columns never reorder within a model, so the position is their identity.
              ...head.map((text, column) =>
                TableHead(h)
                  .key(String(column))
                  .attr("scope", "col")
                  .children(...twin(h, text))
              ),
              ...columns.map((column) =>
                TableHead(h)
                  .key(`column:${column.dataKey}`)
                  .attr("scope", "col")
                  .children(h.span.attr("data-slot", "chart-table-column").children(column.header))
              )
            )
          ),
          FuseChartRows(h, { key: `${id}:rows`, props: { table, page, columns, locale } })
        ),
      pages.length > 1 ? pagination(h, port, pages, index, shown) : null
    );
  };

/**
 * The pagination: first, back, the status, forward and last, after the data table's moves. While
 * the table is collapsed it is visually hidden and its buttons take no Tab stop.
 */
const pagination = <Msg>(
  h: Html.H<Msg>,
  port: ChartTablePort,
  pages: readonly ChartTablePage[],
  index: number,
  shown: boolean
) => {
  const { locale } = port;
  const strings = CHART_STRINGS[locale];
  const tableStrings = new LocalizedStringFormatter(locale, dataTableStrings);
  const state = pageStatus(index, { kind: "known", pageCount: pages.length });
  const status = (at: number, spoken: boolean) => {
    const target = pages[at];
    return strings.pageStatus(
      String(at + 1),
      String(pages.length),
      target === undefined ? "" : spoken ? target.spoken : target.label
    );
  };
  const moves = [
    { to: "first", label: "goToFirstPage", icon: CaretDoubleLeft, target: 0, enabled: state.canPrevious },
    {
      to: "previous",
      label: "goToPreviousPage",
      icon: CaretLeft,
      target: index - 1,
      enabled: state.canPrevious,
    },
    { to: "next", label: "goToNextPage", icon: CaretRight, target: index + 1, enabled: state.canNext },
    {
      to: "last",
      label: "goToLastPage",
      icon: CaretDoubleRight,
      target: pages.length - 1,
      enabled: state.canNext,
    },
  ] as const;
  const button = ({ to, label, icon, target, enabled }: (typeof moves)[number]) => {
    const page = pages[target];
    const base = h.button.key(to).attrs({
      "aria-label": tableStrings.format(label),
      tabindex: shown ? undefined : "-1",
    });
    return Button(h, {
      variant: "outline",
      size: "icon-xs",
      props: { disabled: !enabled, focusableWhenDisabled: true },
      // The status region reads the spoken period, such as `week 41` for the visible `W41`.
      element: !enabled || page === undefined ? base : port.tablePage(base, page.key, status(target, true)),
    }).children(icon(h));
  };
  const [first, previous, next, last] = moves;
  return h.div
    .attrs({ "data-slot": "chart-table-pagination", class: shown ? undefined : "sr-only" })
    .children(
      button(first),
      button(previous),
      h.span.children(status(index, false)),
      button(next),
      button(last)
    );
};
