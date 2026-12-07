/**
 * Fuse's Table and VerticalTable for Effect UI: a semantic `<table>` in a box that scrolls sideways,
 * and a key/value facts sheet, drawn from Fuse's table classes.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module. Each part is a view function, as the kit's `Separator` is: it takes
 *   the consumer's `h` and an optional `element`, and returns the builder, so the consumer chains
 *   classes, attributes and children on it. The table keeps no state in the consumer's model.
 * - Parts: `table-container`, `table-viewport`, `table-focus-indicator`, `table`, `table-header`,
 *   `table-body`, `table-footer`, `table-row`, `table-head`, `table-cell`, `table-caption`,
 *   `vertical-table-root`, `vertical-table-header`, `vertical-table`, `vertical-table-body` and
 *   `skeleton`, as React Fuse writes them. `TableRoot` returns the `<table>` builder and draws the
 *   container, the viewport and the focus indicator around it when it is built.
 * - Scrolling stop: while the table is wider than the viewport and the viewport can scroll, the
 *   viewport is a tab stop, a `group` named by the table's `aria-labelledby` and `aria-label`, else
 *   by its caption, which gets a generated id when it has none. A mount on the viewport measures
 *   the overflow and finds the caption on the next animation frame after a resize of the viewport
 *   or the table, or a change to the text, children, `class`, `style` or `id` below the viewport.
 *   It is the one writer of the stop's attributes, which it writes from the measure and from the
 *   mounted table's own `aria-label`, `aria-labelledby` and `tabindex`, those a `forward` hook sets
 *   included, so they follow a renamed table and leave together. React Fuse also remeasures after every render. So an ancestor's change that causes no resize, such as a class that sets the viewport's `overflow`,
 *   updates the stop there, and here only at the next resize or change below the viewport. Without
 *   `ResizeObserver` or `MutationObserver` the table gets no stop, as in React Fuse. A table with
 *   its own `tabindex` handles its own focus: the viewport writes `tabindex="-1"` and nothing else,
 *   and its caption gets no id, as in React Fuse.
 * - Selection: the table never marks a row selected. Write `data-state="selected"` on the row from
 *   the consumer's model, as in React Fuse. DataTable's rows write it from their selection.
 * - Column header: `TableHead` writes `scope="col"` unless the element sets its own `scope`.
 * - VerticalTable: `VerticalTableBody` takes its rows as `data` and the inner table as `table`, where
 *   React Fuse takes `tableProps`. Its children land in the inner `<tbody>` after the data rows.
 *   `VerticalTableKey` takes `h.th.attr("scope", "row")` as `element` for a row header, and
 *   `VerticalTableHeader` another heading, where React Fuse takes `render`. A row's `hidden` option
 *   is React Fuse's `isHidden`, and a cell's `loading` its `isLoading`.
 * - Weighted layout: DataTable hands the table it draws the minimum width of its weighted columns,
 *   as React Fuse's DataTable does through a context. The container then gives a host that sizes to
 *   its content that minimum, and the viewport is the inline-size container the weighted `<col>`
 *   widths read; see `weightedContainerClass` and `weightedViewportClass`. `TableRoot` takes none,
 *   so a table nested in a weighted table's cell lays out on its own, as in React Fuse.
 */
import type * as Html from "effect/ui/html/Html";
import * as View from "effect/ui/View";

import { skeletonClass } from "@elmeragroup/fuse-core/components/skeleton/skeleton-class";
import { TABLE_CELL_CLASSES } from "@elmeragroup/fuse-core/components/table/table-cell-classes";
import {
  tableBodyClass,
  tableCaptionClass,
  tableFooterClass,
  tableHeadClass,
  tableHeaderClass,
  tableRowClass,
  verticalTableBodyClass,
  verticalTableHeaderClass,
  verticalTableKeyClass,
  verticalTableRootClass,
  verticalTableRowClass,
  verticalTableSkeletonClass,
  verticalTableTableClass,
  verticalTableTbodyClass,
  verticalTableValueClass,
} from "@elmeragroup/fuse-core/components/table/table-classes";
import { verticalTableCellText } from "@elmeragroup/fuse-core/components/table/vertical-table-cell-text";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";
import { drawTableRoot } from "./internal/table-root";

/**
 * The table: a semantic `<table>` in a box that scrolls sideways. Name a table that may scroll
 * with `aria-label`, `aria-labelledby` or a `TableCaption`, since the viewport's stop takes that
 * name. A table with its own `tabindex` handles its own focus, and the viewport adds no stop.
 *
 * @template Msg - The message the table's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.table`.
 * @returns The `<table>` builder, drawn inside its container when it is built.
 */
export const TableRoot = <Msg, R = never>(
  h: Html.H<Msg>,
  options: { readonly element?: TagBuilder<Msg, R, "table"> | undefined } = {}
): TagBuilder<Msg, R, "table"> =>
  drawTableRoot(h, options.element ?? h.table, { weightedMinWidth: undefined, tableClass: undefined });

/**
 * The `<thead>`.
 *
 * @template Msg - The message the header's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.thead`.
 * @returns The `<thead>` builder.
 */
export const TableHeader = <Msg, R = never>(
  h: Html.H<Msg>,
  options: { readonly element?: TagBuilder<Msg, R, "thead"> | undefined } = {}
): TagBuilder<Msg, R, "thead"> =>
  styled(options.element ?? h.thead, tableHeaderClass, { "data-slot": "table-header" });

/**
 * The `<tbody>`. In a Frame it paints as a panel.
 *
 * @template Msg - The message the body's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.tbody`.
 * @returns The `<tbody>` builder.
 */
export const TableBody = <Msg, R = never>(
  h: Html.H<Msg>,
  options: { readonly element?: TagBuilder<Msg, R, "tbody"> | undefined } = {}
): TagBuilder<Msg, R, "tbody"> =>
  styled(options.element ?? h.tbody, tableBodyClass, { "data-slot": "table-body" });

/**
 * The `<tfoot>`.
 *
 * @template Msg - The message the footer's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.tfoot`.
 * @returns The `<tfoot>` builder.
 */
export const TableFooter = <Msg, R = never>(
  h: Html.H<Msg>,
  options: { readonly element?: TagBuilder<Msg, R, "tfoot"> | undefined } = {}
): TagBuilder<Msg, R, "tfoot"> =>
  styled(options.element ?? h.tfoot, tableFooterClass, { "data-slot": "table-footer" });

/**
 * A `<tr>`. Write `data-state="selected"` on it while the consumer's model selects it, and it takes
 * the muted fill.
 *
 * @template Msg - The message the row's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.tr`.
 * @returns The `<tr>` builder.
 */
export const TableRow = <Msg, R = never>(
  h: Html.H<Msg>,
  options: { readonly element?: TagBuilder<Msg, R, "tr"> | undefined } = {}
): TagBuilder<Msg, R, "tr"> => styled(options.element ?? h.tr, tableRowClass, { "data-slot": "table-row" });

/**
 * A column header, a `<th>` with `scope="col"` unless the element sets its own `scope`.
 *
 * @template Msg - The message the header's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.th`.
 * @returns The `<th>` builder.
 */
export const TableHead = <Msg, R = never>(
  h: Html.H<Msg>,
  options: { readonly element?: TagBuilder<Msg, R, "th"> | undefined } = {}
): TagBuilder<Msg, R, "th"> =>
  styled(
    (options.element ?? h.th).forward((node) =>
      node.elementAttrs.scope === undefined ? node.attr("scope", "col") : node
    ),
    tableHeadClass,
    { "data-slot": "table-head" }
  );

/**
 * A `<td>`.
 *
 * @template Msg - The message the cell's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.td`.
 * @returns The `<td>` builder.
 */
export const TableCell = <Msg, R = never>(
  h: Html.H<Msg>,
  options: { readonly element?: TagBuilder<Msg, R, "td"> | undefined } = {}
): TagBuilder<Msg, R, "td"> =>
  styled(options.element ?? h.td, TABLE_CELL_CLASSES, { "data-slot": "table-cell" });

/**
 * The `<caption>`, under the table. Without its own `id` it gets a generated one, which names the
 * viewport's stop.
 *
 * @template Msg - The message the caption's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.caption`.
 * @returns The `<caption>` builder.
 */
export const TableCaption = <Msg, R = never>(
  h: Html.H<Msg>,
  options: { readonly element?: TagBuilder<Msg, R, "caption"> | undefined } = {}
): TagBuilder<Msg, R, "caption"> =>
  styled(options.element ?? h.caption, tableCaptionClass, { "data-slot": "table-caption" });

/** Whether a key or value cell clips text that overflows it, `truncate`, or wraps it, `default`. */
export type VerticalTableText = "default" | "truncate";

/** The text weight of a VerticalTable row's key and value. */
export type VerticalTableFontWeight = "normal" | "bold";

/**
 * One key/value row of `VerticalTableBody`'s `data`.
 *
 * @template Msg - The message the row's content sends.
 */
export type VerticalTableItem<Msg> = {
  /** The row's key among its siblings. Set it when the list can be filtered or reordered. Its position when left out. */
  readonly id?: string | number | undefined;
  /** The key cell's content. */
  readonly label: View.Input<Msg>;
  /** The value cell's content. */
  readonly value: View.Input<Msg>;
  /** The row's text weight, as `VerticalTableRow`'s `fontWeight`. */
  readonly fontWeight?: VerticalTableFontWeight | undefined;
  /** Shows a skeleton in place of the value, as `VerticalTableValue`'s `loading`. */
  readonly loading?: boolean | undefined;
  /** Whether both cells clip or wrap their text. `truncate` when left out. */
  readonly text?: VerticalTableText | undefined;
};

/**
 * The facts sheet's frame.
 *
 * @template Msg - The message the sheet's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.div`, and `variant`. `default` draws a bordered box
 *   in the `panel` fill; `non-bordered-compact` drops the border and the fill and tightens the cell
 *   padding.
 * @returns The `<div>` builder.
 */
export const VerticalTableRoot = <Msg, R = never>(
  h: Html.H<Msg>,
  options: {
    readonly element?: TagBuilder<Msg, R, "div"> | undefined;
    readonly variant?: "default" | "non-bordered-compact" | undefined;
  } = {}
): TagBuilder<Msg, R, "div"> =>
  styled(options.element ?? h.div, verticalTableRootClass, {
    "data-slot": "vertical-table-root",
    "data-variant": options.variant ?? "default",
  });

/**
 * The facts sheet's heading in the level-2 type, on the consumer's heading: `h.h2`, or another
 * level such as `h.h3`.
 *
 * @template B - The consumer's heading builder.
 * @param options - `element`, the consumer's heading.
 * @returns The heading's builder.
 */
export const VerticalTableHeader = <
  B extends View.PartTarget<"h1" | "h2" | "h3" | "h4" | "h5" | "h6">,
>(options: {
  readonly element: B;
}): ReturnType<B["attr"]> =>
  styled(options.element, verticalTableHeaderClass, { "data-slot": "vertical-table-header" });

/** The skeleton a loading key or value shows in place of its content. */
const loadingSkeleton = <Msg>(h: Html.H<Msg>) =>
  h.div
    .attrs({ "data-slot": "skeleton", "aria-hidden": "true", "data-skeleton-part": "skeleton" })
    .class(cn(skeletonClass, verticalTableSkeletonClass));

/** `element` with its children replaced by the loading skeleton when `loading`. */
const showingSkeleton = <Msg, B extends View.PartTarget<string>>(
  h: Html.H<Msg>,
  element: B,
  loading: boolean
): ReturnType<B["attr"]> => {
  if (!(element instanceof View.ElementBuilder))
    throw new Error("A part takes an element builder, such as h.td");
  // SAFETY: `forward` returns a copy of the same builder class and tag, the type its `attr` returns.
  return (
    loading
      ? element.forward((node) => ({
          ...View.build(node, []),
          children: [View.build(loadingSkeleton(h), [])],
        }))
      : element
  ) as ReturnType<B["attr"]>;
};

/**
 * A facts sheet's row.
 *
 * @template Msg - The message the row's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.tr`, the row's `fontWeight`, `normal` when left out,
 *   and whether it is `hidden`.
 * @returns The `<tr>` builder.
 */
export const VerticalTableRow = <Msg, R = never>(
  h: Html.H<Msg>,
  options: {
    readonly element?: TagBuilder<Msg, R, "tr"> | undefined;
    readonly fontWeight?: VerticalTableFontWeight | undefined;
    readonly hidden?: boolean | undefined;
  } = {}
): TagBuilder<Msg, R, "tr"> =>
  styled(
    options.element ?? h.tr,
    cn(tableRowClass, verticalTableRowClass, options.hidden === true && "hidden"),
    { "data-slot": "table-row", "data-font-weight": options.fontWeight ?? "normal" }
  );

/**
 * The muted key column, its text at the inline start.
 *
 * @template Msg - The message the key's children send.
 * @template B - The consumer's cell builder.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.td`, or `h.th.attr("scope", "row")` to make the key
 *   the row's header; `text`, `truncate` when left out; and `loading`, which shows a skeleton in
 *   place of the children.
 * @returns The cell's builder.
 */
export const VerticalTableKey = <Msg, B extends View.PartTarget<"td" | "th">>(
  h: Html.H<Msg>,
  options: {
    readonly element: B;
    readonly text?: VerticalTableText | undefined;
    readonly loading?: boolean | undefined;
  }
): ReturnType<B["attr"]> =>
  styled(
    showingSkeleton(h, options.element, options.loading === true),
    cn(verticalTableKeyClass, verticalTableCellText(options.text ?? "truncate")),
    { "data-slot": "table-cell" }
  );

/**
 * The value column.
 *
 * @template Msg - The message the value's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.td`; `text`, `truncate` when left out; and
 *   `loading`, which shows a skeleton in place of the children.
 * @returns The `<td>` builder.
 */
export const VerticalTableValue = <Msg, R = never>(
  h: Html.H<Msg>,
  options: {
    readonly element?: TagBuilder<Msg, R, "td"> | undefined;
    readonly text?: VerticalTableText | undefined;
    readonly loading?: boolean | undefined;
  } = {}
): TagBuilder<Msg, R, "td"> =>
  styled(
    showingSkeleton(h, options.element ?? h.td, options.loading === true),
    cn(TABLE_CELL_CLASSES, verticalTableValueClass, verticalTableCellText(options.text ?? "truncate")),
    { "data-slot": "table-cell" }
  );

/**
 * The facts sheet's box and its table. The rows in `data` come first, then the children chained on
 * the builder, both inside the inner `<tbody>`.
 *
 * @template Msg - The message the sheet's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.div`; `data`, key/value rows; `table`, the
 *   consumer's `h.table` for the inner table, which takes association attributes such as
 *   `aria-labelledby`.
 * @returns The box's `<div>` builder.
 */
export const VerticalTableBody = <Msg, R = never>(
  h: Html.H<Msg>,
  options: {
    readonly element?: TagBuilder<Msg, R, "div"> | undefined;
    readonly data?: ReadonlyArray<VerticalTableItem<Msg>> | undefined;
    readonly table?: TagBuilder<Msg, never, "table"> | undefined;
  } = {}
): TagBuilder<Msg, R, "div"> => {
  const rows = (options.data ?? []).map((item, index) => {
    const text = item.text ?? "truncate";
    return VerticalTableRow(h, { fontWeight: item.fontWeight })
      .key(
        item.id === undefined
          ? `vertical-table-row-label-${String(index)}`
          : `vertical-table-row-id-${String(item.id)}`
      )
      .children(
        VerticalTableKey(h, { element: h.td, text }).children(item.label),
        VerticalTableValue(h, { text, loading: item.loading }).children(item.value)
      );
  });
  return styled(options.element ?? h.div, verticalTableBodyClass, { "data-slot": "vertical-table" }).forward(
    (node) => {
      const box = View.build(node, []);
      const table = TableRoot(h, {
        element: styled(options.table ?? h.table, verticalTableTableClass),
      }).children(
        h.tbody
          .attr("data-slot", "vertical-table-body")
          .class(verticalTableTbodyClass)
          .children(rows, box.children)
      );
      return { ...box, children: [View.build(table, [])] };
    }
  );
};
