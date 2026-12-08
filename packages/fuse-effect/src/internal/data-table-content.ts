/**
 * DataTable's `content` and `sortButton` parts: the table, its header row and its rows, skeleton
 * rows or empty row. One resolved column list draws the headers, the cells and the spans, so the body
 * never shows other columns than the header.
 */
import * as Predicate from "effect/Predicate";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { dataTableVariants } from "@elmeragroup/fuse-core/components/data-table/data-table-variants";
import { skeletonRowCount } from "@elmeragroup/fuse-core/components/data-table/skeleton-row-count";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { Button } from "../button";
import type { CellRenderer, ColumnView, ContentOptions, HeaderRenderer, RowView } from "../data-table";
import { CaretDown, CaretUp, CaretUpDown } from "../icons";
import { Skeleton } from "../skeleton";
import { TableBody, TableCell, TableHead, TableHeader, TableRoot, TableRow } from "../table";
import type { TagBuilder } from "./styled";

const slots = dataTableVariants();

/** The direction caret of a sort button, by the column's sort. */
const SORT_ICONS = { asc: CaretUp, desc: CaretDown, none: CaretUpDown } as const;

/**
 * One column as the content draws it: its state from the snapshot and its renderers from the
 * definition.
 *
 * @template Row - The table's row type.
 */
export type ResolvedColumn<Row> = {
  readonly view: ColumnView;
  /** The header renderer, the column's name when left out. */
  readonly header: HeaderRenderer | undefined;
  /**
   * Whether the header draws its own content, which may hold no text, so the column's name names it
   * and gives it hidden text.
   */
  readonly ownHeader: boolean;
  readonly cell: CellRenderer<Row> | undefined;
};

/**
 * What the content draws from.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 */
export type ContentInput<Row, Msg> = {
  readonly columns: ReadonlyArray<ResolvedColumn<Row>>;
  readonly rows: ReadonlyArray<RowView<Row>>;
  /** The page size, for the skeleton rows, or `undefined` for a table that does not page. */
  readonly pageSize: number | undefined;
  /** The dictionary's empty-row text. */
  readonly noResults: string;
  readonly locale: SupportedLocale;
  readonly timeZone: string | undefined;
  /** What a press on a column's sort button sends, `multi` with Shift held. */
  readonly sortToggled: (columnId: string, multi: boolean) => Msg;
};

/** A column's `aria-sort`: only a column that can sort has one. */
const ariaSort = (column: ColumnView): "ascending" | "descending" | "none" | undefined =>
  !column.canSort
    ? undefined
    : column.sorted === "asc"
      ? "ascending"
      : column.sorted === "desc"
        ? "descending"
        : "none";

/**
 * A cell's text when its column names no renderer. It calls the value's own `toString` on the
 * value, as TanStack's default cell `value?.toString?.()` does, so an array reads `new,priority`
 * and a symbol `Symbol(mark)`. A value without a callable `toString`, or no value, writes nothing.
 * So does a `toString` that returns anything but text.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- a column's value is untyped, as TanStack reads it
const plainText = (value: unknown): string | null => {
  if (Predicate.isString(value)) return value;
  if (
    Predicate.isNumber(value) ||
    Predicate.isBigInt(value) ||
    Predicate.isBoolean(value) ||
    Predicate.isSymbol(value)
  ) {
    return value.toString();
  }
  if (!Predicate.hasProperty(value, "toString")) return null;
  // Called on the value itself, as TanStack's `value.toString?.()` calls it.
  const method = value.toString;
  const text: unknown = Predicate.isFunction(method) ? method.call(value) : null;
  return Predicate.isString(text) ? text : null;
};

/**
 * A column's sort button with `label`, the column's name when left out. A label of the consumer's
 * own may not name the button, so the column's name does. A column that cannot sort shows the
 * plain label.
 *
 * @param h - The view helper.
 * @param column - The column.
 * @param label - What the button shows.
 * @param sortToggled - What a press sends.
 * @returns The button, or the label.
 */
export const drawSortButton = <Msg>(
  h: Html.H<Msg>,
  column: ColumnView,
  label: View.Input<Msg> | undefined,
  sortToggled: (columnId: string, multi: boolean) => Msg
): View.Input<Msg> => {
  const shown = label ?? column.name;
  if (!column.canSort) return shown;
  const Icon = SORT_ICONS[column.sorted === false ? "none" : column.sorted];
  const button = Button(h, {
    variant: "ghost",
    size: "sm",
    element: h.button.attr("data-slot", "data-table-sort-button").class(slots.sortButton()),
  });
  return (label === undefined ? button : button.attr("aria-label", column.name))
    .on("click", ({ shift }) => sortToggled(column.id, shift))
    .children(
      h.span.class(slots.sortLabel()).children(shown),
      Icon(h, {
        element: h.svg.attrs({ "aria-hidden": "true", "data-icon": "inline-end" }).class(slots.sortIcon()),
      })
    );
};

/**
 * The `content` part: the table with its header row and its rows, skeleton rows or empty row.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template R - The table element's requirements.
 * @param h - The view helper.
 * @param input - The columns, the rows and what the cells read.
 * @param options - The consumer's table element, label, loading flag and empty row.
 * @returns The table.
 */
export const drawContent = <Row, Msg, R>(
  h: Html.H<Msg>,
  input: ContentInput<Row, Msg>,
  { element, label, loading = false, empty }: ContentOptions<Msg, R>
): TagBuilder<Msg, R, "table"> => {
  const { columns, rows, locale, timeZone, sortToggled } = input;
  const span = Math.max(1, columns.length);
  const headers = columns.map(({ view, header, ownHeader }) => {
    const head = TableHead(h, { element: h.th.class(slots.head()) })
      .key(view.id)
      .attrs({ "aria-sort": ariaSort(view) });
    const drawn =
      header === undefined
        ? view.name
        : header(h, { column: view, sortButton: (shown) => drawSortButton(h, view, shown, sortToggled) });
    return ownHeader
      ? head.attr("aria-label", view.name).children(drawn, h.span.class("sr-only").children(view.name))
      : head.children(drawn);
  });
  const body = () => {
    if (rows.length > 0) {
      return rows.map((row) =>
        TableRow(h)
          .key(row.id)
          .attr("data-slot", "data-table-row")
          .children(
            columns.map(({ view, cell }) => {
              const value = row.values.get(view.id);
              return TableCell(h)
                .key(view.id)
                .children(
                  cell === undefined
                    ? plainText(value)
                    : cell(h, {
                        row: row.original,
                        rowId: row.id,
                        columnId: view.id,
                        value,
                        locale,
                        timeZone,
                      })
                );
            })
          )
      );
    }
    if (loading) {
      return Array.from({ length: skeletonRowCount(input.pageSize) }, (_, index) =>
        TableRow(h)
          .key(`skeleton-${String(index)}`)
          .attr("data-slot", "data-table-skeleton-row")
          .children(
            Array.from({ length: span }, (_cell, column) =>
              TableCell(h)
                .key(String(column))
                .children(Skeleton(h, { element: h.div.class(slots.skeleton()) }))
            )
          )
      );
    }
    return [
      TableRow(h)
        .key("empty")
        .attr("data-slot", "data-table-empty-row")
        .children(
          TableCell(h, { element: h.td.attr("colspan", String(span)).class(slots.emptyCell()) }).children(
            empty ?? input.noResults
          )
        ),
    ];
  };
  const table = element ?? h.table;
  const named =
    label === undefined || table.elementAttrs["aria-label"] !== undefined
      ? table
      : table.attr("aria-label", label);
  return TableRoot(h, { element: loading ? named.attr("aria-busy", "true") : named }).children(
    TableHeader(h).attr("data-slot", "data-table-header").children(TableRow(h).children(headers)),
    TableBody(h).attr("data-slot", "data-table-body").children(body())
  );
};
