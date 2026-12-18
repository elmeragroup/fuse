/**
 * DataTable's table parts: `root`, `header`, `body` and `row`, the plain parts React Fuse's
 * `DataTable.Root`, `Header`, `Body` and `Row` are, and `content`, which draws them together, and
 * the `sortButton`. One resolved column list draws the headers, the cells and the spans, so the body
 * never shows other columns than the header. A sized table's `root` draws the `<colgroup>` of its
 * layout, where React Fuse's `DataTable.Header` draws it, so a `header` stays one `<thead>`.
 */
import * as Predicate from "effect/Predicate";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import * as View from "effect/ui/View";

import { trackWidth } from "@elmeragroup/fuse-core/components/data-table/data-table-layout";
import type { TableLayout } from "@elmeragroup/fuse-core/components/data-table/data-table-layout";
import { dataTableVariants } from "@elmeragroup/fuse-core/components/data-table/data-table-variants";
import { skeletonRowCount } from "@elmeragroup/fuse-core/components/data-table/skeleton-row-count";
import { pxToRem } from "@elmeragroup/fuse-core/theme/css-values";
import type { RemLength } from "@elmeragroup/fuse-core/theme/css-values";

import { Button } from "../button";
import type { ColumnView, RowView } from "../data-table";
import { CaretDown, CaretUp, CaretUpDown } from "../icons";
import { Skeleton } from "../skeleton";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "../table";
import type { DataTableOwner } from "./data-table-owner";
import type { TagBuilder } from "./styled";
import { drawTableRoot } from "./table-root";
import { replaceNodes } from "./view-tree";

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
  /** The column's resize handle in a sized table, or `undefined` for a column without one. */
  readonly handle: View.Input<Msg> | undefined;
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
  /** A sized table's layout, `undefined` for a table without `sizing`. */
  readonly layout: TableLayout | undefined;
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
 * A style attribute with `declarations` ahead of the element's own, so the element's own wins, as
 * React Fuse merges its layout style under the consumer's `style`.
 */
const withStyle = (own: string | undefined, declarations: string): string =>
  own === undefined || own.trim() === "" ? declarations : `${declarations};${own}`;

/**
 * The attribute that marks a sized table's own element until its sizing lands on it. A consumer's
 * `forward` may wrap the table, pass it to another component's slot or rewrite its `style`, so the
 * sizing finds the table in what the consumer's hooks built, and removes the mark there.
 */
const SIZED_TABLE = "data-fuse-sized-table";

/** The elements HTML's table content model puts after the column groups. */
const TABLE_SECTIONS: ReadonlySet<string> = new Set(["thead", "tbody", "tfoot", "tr"]);

/**
 * `children` with `colgroup` right before the first section, as React Fuse's `DataTable.Header`
 * draws it before its `<thead>`, or last when there is none. A caption ahead of the sections, an
 * element or one a child component draws, stays first, as HTML's table content model puts it.
 */
const withColgroup = <Msg, R>(
  children: ReadonlyArray<View.Node<Msg, R>>,
  colgroup: View.Node<Msg, R>
): ReadonlyArray<View.Node<Msg, R>> => {
  const section = children.findIndex((child) => child._tag === "Element" && TABLE_SECTIONS.has(child.tag));
  return children.toSpliced(section === -1 ? children.length : section, 0, colgroup);
};

/**
 * A sized table's `<colgroup>`: one `<col>` per shown column, its width from the layout as
 * `--_data-table-column`, which a resize drag's preview overrides. The handle finds its `<col>` by
 * `data-column-id`.
 */
const drawColgroup = <Msg>(h: Html.H<Msg>, layout: TableLayout) =>
  h.colgroup.class(slots.sizedColgroup()).children(
    layout.tracks.map((track) =>
      h.col
        .key(track.id)
        .attrs({ "data-column-id": track.id, style: `--_data-table-column:${trackWidth(track)}` })
        .class(slots.sizedColumn())
    )
  );

/**
 * A weighted table's minimum width, which its container takes, and the bounds the table reads, both
 * always set so a nested table inherits neither. Any other table has none.
 */
const weightedBounds = (
  layout: TableLayout
): { readonly minWidth: RemLength; readonly style: string } | undefined => {
  if (layout._tag !== "weighted") return undefined;
  const minWidth = pxToRem(layout.minWidth);
  const maxWidth = layout.maxWidth === undefined ? "none" : pxToRem(layout.maxWidth);
  return { minWidth, style: `--_data-table-min-width:${minWidth};--_data-table-max-width:${maxWidth}` };
};

/**
 * The `root` part: Fuse's `TableRoot`, named and marked busy while loading. A sized table is
 * `table-layout: fixed` from the `<colgroup>` the part draws before its first section: a pixel table is
 * exactly as wide as its columns, and a weighted table fills its viewport between its minimum and
 * maximum widths, and hands its container that minimum, as React Fuse's `DataTable.Root` does.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template R - The table element's requirements.
 * @param h - The view helper.
 * @param input - The table's columns, rows and layout.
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
  const busy = loading || input.refetching ? named.attr("aria-busy", "true") : named;
  const { layout } = input;
  if (layout === undefined)
    return drawTableRoot(h, busy, { weightedMinWidth: undefined, tableClass: undefined });
  const bounds = weightedBounds(layout);
  const style = bounds?.style;
  // Set after the consumer's hooks, so it runs before them, and finds the table in what they build:
  // the `<colgroup>` goes in it before its first section, and the layout style under its final `style`. Set
  // before `drawTableRoot`'s own hooks, so their container goes around what the consumer's hooks
  // built.
  const sized = busy.forward((node) => {
    const built = View.build(node.attr(SIZED_TABLE, ""), []);
    const colgroup = View.build(drawColgroup(h, layout), []);
    // The first marked element in document order is the table. The search does not go into it.
    let found = false;
    const [placed] = replaceNodes([built], (candidate) => {
      if (found || candidate._tag !== "Element" || !Object.hasOwn(candidate.attrs, SIZED_TABLE)) {
        return undefined;
      }
      found = true;
      const { [SIZED_TABLE]: _mark, ...attrs } = candidate.attrs;
      return [
        {
          ...candidate,
          attrs: style === undefined ? attrs : { ...attrs, style: withStyle(attrs.style, style) },
          children: withColgroup(candidate.children, colgroup),
        },
      ];
    });
    // A table the search cannot reach is built again unmarked, so the mark never reaches the page.
    return placed !== built && placed?._tag === "Element" ? placed : View.build(node, []);
  });
  return drawTableRoot(h, sized, {
    weightedMinWidth: bounds?.minWidth,
    tableClass: slots.sizedTable({ layout: layout._tag }),
  });
};

/**
 * The `header` part: the `<thead>` with one header row of the shown columns. A header cell carries
 * `aria-sort` only when its column can sort. In a sized table each cell holds its content in two
 * blocks that clip it to the column and cut it short with an ellipsis, as React Fuse's sized header
 * cells do, carries its column's id for the resize handle, and, with a handle, its column's name as
 * `aria-label`, so the handle's name and width stay out of the cell's.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template R - The header element's requirements.
 * @param h - The view helper.
 * @param input - The table's columns and layout.
 * @param element - The consumer's `h.thead`.
 * @returns The header.
 */
export const drawHeader = <Row, Msg, R, RH, RC>(
  h: Html.H<Msg>,
  input: TableInput<Row, Msg, RH, RC>,
  element: TagBuilder<Msg, R, "thead"> | undefined
): TagBuilder<Msg, R | RH, "thead"> => {
  const sized = input.layout !== undefined;
  const thead = TableHeader(h, { element }).attr("data-slot", "data-table-header");
  return (sized ? thead.class(slots.sizedHeader()) : thead).children(
    TableRow(h).children(
      input.columns.map(({ view, naming, name, header, handle }) => {
        const head = TableHead(h, { element: h.th.class(slots.head({ sized })) })
          .key(view.id)
          .attrs({
            "aria-sort": ariaSort(view),
            "data-column-id": sized ? view.id : undefined,
            "aria-label": naming === "own" || handle !== undefined ? name : undefined,
          });
        const hidden = naming === "own" ? h.span.class("sr-only").children(name) : null;
        return sized
          ? head.children(
              h.div
                .attr("data-slot", "data-table-head-content")
                .class(slots.sizedHeadContent())
                .children(
                  h.div
                    .attr("data-slot", "data-table-head-label")
                    .class(slots.sizedHeadLabel())
                    .children(header(), hidden, handle ?? null)
                )
            )
          : head.children(header(), hidden);
      })
    )
  );
};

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
            h.div.class(slots.emptyMessage()).children(empty ?? input.noResults)
          )
        ),
    ];
  };
  return TableBody(h, { element }).attr("data-slot", "data-table-body").children(content());
};
