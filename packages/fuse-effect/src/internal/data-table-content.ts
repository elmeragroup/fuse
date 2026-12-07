/**
 * DataTable's table parts: `root`, `header`, `body` and `row`, the plain parts React Fuse's
 * `DataTable.Root`, `Header`, `Body` and `Row` are, and `content`, which draws them together, and
 * the `sortButton`. One resolved column list draws the headers, the cells and the spans, so the body
 * never shows other columns than the header.
 */
import * as Predicate from "effect/Predicate";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { dataTableVariants } from "@elmeragroup/fuse-core/components/data-table/data-table-variants";
import { skeletonRowCount } from "@elmeragroup/fuse-core/components/data-table/skeleton-row-count";

import { Button } from "../button";
import type { ColumnView, RowView } from "../data-table";
import { CaretDown, CaretUp, CaretUpDown } from "../icons";
import { Skeleton } from "../skeleton";
import { TableBody, TableCell, TableHead, TableHeader, TableRoot, TableRow } from "../table";
import type { DataTableOwner } from "./data-table-owner";
import type { TagBuilder } from "./styled";

const slots = dataTableVariants();

/** The direction caret of a sort button, by the column's sort. */
const SORT_ICONS = { asc: CaretUp, desc: CaretDown, none: CaretUpDown } as const;

/**
 * How a header cell gets its accessible name: from the column's `name` as its text, from content of
 * the consumer's own, which may hold no text, so the column's name names it and gives it hidden
 * text, or from a built-in header that names itself, such as the actions header's hidden word or
 * the select-all checkbox.
 */
export type HeaderNaming = "name" | "own" | "builtin";

/**
 * One shown column as the parts draw it: its state from the snapshot, and its header and cells
 * resolved from the definition and the view's overrides.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template RH - What the view's header overrides require.
 * @template RC - What the view's cell overrides require.
 */
export type ResolvedColumn<Row, Msg, RH, RC> = {
  readonly view: ColumnView;
  readonly naming: HeaderNaming;
  /**
   * The header's name: the column's `headerName` in the view's locale, else its `name`. A header of
   * the consumer's own carries it, and a column with no header shows it.
   */
  readonly name: string;
  /** The header cell's content. */
  readonly header: () => View.Input<Msg, RH>;
  /** A row's cell content. */
  readonly cell: (row: RowView<Row>) => View.Input<Msg, RC>;
};

/**
 * What the table parts draw from.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template RH - What the view's header overrides require.
 * @template RC - What the view's cell overrides require.
 */
export type TableInput<Row, Msg, RH, RC> = {
  /** The shown columns, in order. */
  readonly columns: ReadonlyArray<ResolvedColumn<Row, Msg, RH, RC>>;
  readonly rows: ReadonlyArray<RowView<Row>>;
  /** The page size, for the skeleton rows, or `undefined` for a table that does not page. */
  readonly pageSize: number | undefined;
  /** The dictionary's empty-row text. */
  readonly noResults: string;
  /** Whether the snapshot asks the server for a page, which draws the table as loading. */
  readonly refetching: boolean;
  /** Whether a pressable row presses, which needs the view's `onEvent`. */
  readonly presses: boolean;
  /** The table's owner, whose `row` part makes a row press. */
  readonly owner: Component.Headless.Parts<typeof DataTableOwner>;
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
export const plainText = (value: unknown): string | null => {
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
 * What `root` takes.
 *
 * @template Msg - The message the view sends.
 * @template R - The table element's requirements.
 */
export type RootOptions<Msg, R> = {
  /** The consumer's `h.table`, drawn as the table. `h.table` when left out. */
  readonly element?: TagBuilder<Msg, R, "table"> | undefined;
  /** The table's accessible name, written as `aria-label`. An `aria-label` on `element` wins. */
  readonly label?: string | undefined;
  /**
   * Whether the rows are loading, which marks the table busy. A table whose snapshot names a
   * `refetch` is busy either way.
   */
  readonly loading?: boolean | undefined;
};

/**
 * The `root` part: Fuse's `TableRoot`, named and marked busy while loading.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template R - The table element's requirements.
 * @param h - The view helper.
 * @param input - The table's columns and rows.
 * @param options - The consumer's table element, label and loading flag.
 * @returns The table, for the header and body to go in.
 */
export const drawRoot = <Row, Msg, R, RH, RC>(
  h: Html.H<Msg>,
  input: TableInput<Row, Msg, RH, RC>,
  { element, label, loading = false }: RootOptions<Msg, R>
): TagBuilder<Msg, R, "table"> => {
  const table = element ?? h.table;
  const named =
    label === undefined || table.elementAttrs["aria-label"] !== undefined
      ? table
      : table.attr("aria-label", label);
  return TableRoot(h, { element: loading || input.refetching ? named.attr("aria-busy", "true") : named });
};

/**
 * The `header` part: the `<thead>` with one header row of the shown columns. A header cell carries
 * `aria-sort` only when its column can sort.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template R - The header element's requirements.
 * @param h - The view helper.
 * @param input - The table's columns.
 * @param element - The consumer's `h.thead`.
 * @returns The header.
 */
export const drawHeader = <Row, Msg, R, RH, RC>(
  h: Html.H<Msg>,
  input: TableInput<Row, Msg, RH, RC>,
  element: TagBuilder<Msg, R, "thead"> | undefined
): TagBuilder<Msg, R | RH, "thead"> =>
  TableHeader(h, { element })
    .attr("data-slot", "data-table-header")
    .children(
      TableRow(h).children(
        input.columns.map(({ view, naming, name, header }) => {
          const head = TableHead(h, { element: h.th.class(slots.head()) })
            .key(view.id)
            .attrs({ "aria-sort": ariaSort(view) });
          return naming === "own"
            ? head.attr("aria-label", name).children(header(), h.span.class("sr-only").children(name))
            : head.children(header());
        })
      )
    );

/**
 * What `row` takes.
 *
 * @template Msg - The message the view sends.
 * @template R - The row element's requirements.
 */
export type RowOptions<Msg, R> = {
  /** The consumer's `h.tr`, drawn as the row. `h.tr` when left out. */
  readonly element?: TagBuilder<Msg, R, "tr"> | undefined;
  /**
   * Whether a press on the row sends `RowPressed` through the view's `onEvent`, which it needs. The
   * whole row is clickable and keeps its role, with no `role="button"` and no `tabindex`, so table
   * navigation keeps working. A press on a link, button, checkbox or other control in the row, in a
   * menu it opens, or one that ends a text selection in the row, does not press it. Keyboard users
   * need the same action through a control in the row, such as a link in its first cell.
   */
  readonly pressable?: boolean | undefined;
};

/**
 * The `row` part: one row with a cell per shown column, `data-state="selected"` while selected.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template R - The row element's requirements.
 * @param h - The view helper.
 * @param input - The table's columns and the press message.
 * @param row - The row.
 * @param options - The consumer's row element and whether the row presses.
 * @returns The row, keyed by its id.
 */
export const drawRow = <Row, Msg, R, RH, RC>(
  h: Html.H<Msg>,
  input: TableInput<Row, Msg, RH, RC>,
  row: RowView<Row>,
  { element, pressable = false }: RowOptions<Msg, R>
): TagBuilder<Msg, R | RC, "tr"> => {
  const presses = pressable && input.presses;
  const tr = TableRow(h, { element })
    .key(row.id)
    .attrs({ "data-slot": "data-table-row", "data-state": row.selected ? "selected" : undefined })
    .class(slots.row({ pressable: presses }));
  return (presses ? input.owner.row(tr, row.id) : tr).children(
    input.columns.map((column) => TableCell(h).key(column.view.id).children(column.cell(row)))
  );
};

/**
 * What `body` takes.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template R - The requirements of the body element, the row renderer and the empty row.
 */
export type BodyOptions<Row, Msg, R> = {
  /** The consumer's `h.tbody`, drawn as the body. `h.tbody` when left out. */
  readonly element?: TagBuilder<Msg, R, "tbody"> | undefined;
  /**
   * Whether the rows are loading: with no rows the body shows skeleton rows, as many as the page
   * size and at most ten. A table whose snapshot names a `refetch` shows them either way.
   */
  readonly loading?: boolean | undefined;
  /** What the empty row shows. The dictionary's "No results." when left out. */
  readonly empty?: View.Input<Msg, R> | undefined;
  /** Draws each row, such as `(row) => parts.row(row, { pressable: true })`. `parts.row` when left out. */
  readonly row?: ((row: RowView<Row>) => View.Content<Msg, R>) | undefined;
};

/**
 * The `body` part: the rows, else skeleton rows while loading, else one empty row across the shown
 * columns.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template R - The body element's requirements.
 * @param h - The view helper.
 * @param input - The table's columns and rows.
 * @param options - The consumer's body element, loading flag, empty row and row renderer.
 * @returns The body.
 */
export const drawBody = <Row, Msg, R, RH, RC>(
  h: Html.H<Msg>,
  input: TableInput<Row, Msg, RH, RC>,
  { element, loading = false, empty, row }: BodyOptions<Row, Msg, R>
): TagBuilder<Msg, R | RC, "tbody"> => {
  const { columns, rows } = input;
  const span = Math.max(1, columns.length);
  const content = () => {
    if (rows.length > 0) {
      return rows.map((shown) =>
        row === undefined ? drawRow<Row, Msg, never, RH, RC>(h, input, shown, {}) : row(shown)
      );
    }
    if (loading || input.refetching) {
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
  return TableBody(h, { element }).attr("data-slot", "data-table-body").children(content());
};
