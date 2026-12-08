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
 * - No weighted layout: React Fuse's DataTable hands its table a minimum width for weighted
 *   columns. This package's DataTable has no column sizing yet, so its tables take none.
 */
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as View from "effect/ui/View";

import { skeletonClass } from "@elmeragroup/fuse-core/components/skeleton/skeleton-class";
import { TABLE_CELL_CLASSES } from "@elmeragroup/fuse-core/components/table/table-cell-classes";
import {
  tableBodyClass,
  tableCaptionClass,
  tableContainerClass,
  tableFocusIndicatorClass,
  tableFooterClass,
  tableHeadClass,
  tableHeaderClass,
  tableRootClass,
  tableRowClass,
  tableViewportClass,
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
import { isHTMLElement, windowShowing } from "@elmeragroup/fuse-core/dom/dom-node";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

/** The `overflow-x` values that let a box scroll. `visible` and `clip` never do. */
const SCROLLING_OVERFLOW: ReadonlySet<string> = new Set(["auto", "scroll"]);

let captionIds = 0;

/** The attributes the viewport's mount writes: the stop's, and `tabindex` for a table with its own. */
const STOP_ATTRIBUTES = ["tabindex", "role", "aria-labelledby", "aria-label"] as const;

/** The table's own attributes the viewport's stop reads. */
const NAME_ATTRIBUTES = ["tabindex", "aria-label", "aria-labelledby"] as const;

/** Whether the table overflows a viewport that scrolls, and its caption. */
type Measure = { readonly scrolls: boolean; readonly caption: HTMLTableCaptionElement | null };

/**
 * Writes the viewport's stop attributes from the last measure and the table's own name, and removes
 * the ones it does not write. A caption that names the stop gets a generated id when it has none. A
 * table with its own `tabindex` handles its own focus, and gets `tabindex="-1"` and nothing else.
 *
 * @param viewport - The `table-viewport` element.
 * @param measure - The last measure.
 * @param table - The table, whose own `tabindex`, `aria-label` and `aria-labelledby` it reads.
 */
const writeStop = (viewport: HTMLElement, measure: Measure, table: HTMLTableElement | null): void => {
  const handlesFocus = table?.hasAttribute("tabindex") === true;
  const label = table?.getAttribute("aria-label") ?? null;
  const ownLabelledBy = table?.getAttribute("aria-labelledby") ?? null;
  const stop = !handlesFocus && measure.scrolls;
  const { caption } = measure;
  const byCaption = stop && ownLabelledBy === null && label === null && caption !== null;
  if (byCaption && caption.id === "") caption.id = `fuse-table-caption-${String(++captionIds)}`;
  const labelledBy = ownLabelledBy ?? (byCaption ? caption.id : null);
  const wanted = {
    tabindex: handlesFocus ? "-1" : stop ? "0" : null,
    role: stop ? "group" : null,
    "aria-labelledby": stop ? labelledBy : null,
    "aria-label": stop ? label : null,
  } satisfies Record<(typeof STOP_ATTRIBUTES)[number], string | null>;
  for (const name of STOP_ATTRIBUTES) {
    const value = wanted[name];
    if (value === null) viewport.removeAttribute(name);
    else if (viewport.getAttribute(name) !== value) viewport.setAttribute(name, value);
  }
};

/** The viewport's table, its direct child. */
const tableIn = (viewport: HTMLElement): HTMLTableElement | null =>
  viewport.querySelector<HTMLTableElement>(":scope > table");

/**
 * Keeps the viewport's stop: measures whether the table overflows the viewport, and finds its
 * caption, on the next animation frame after a resize or a content change, and writes the stop
 * from the last measure, and again at once when the table's own name or `tabindex` changes. A
 * table that replaces the viewport's child, such as one a `forward` hook gives a new key, takes
 * over the watch at once with its own caption, name and `tabindex`, and the next frame measures it.
 * The stop keeps the old overflow until then, so a focused viewport keeps its focus.
 *
 * @param viewport - The `table-viewport` element.
 * @returns A function that stops watching.
 */
const watchStop = (viewport: HTMLElement): (() => void) => {
  let table = tableIn(viewport);
  let last: Measure = { scrolls: false, caption: null };
  const write = (): void => writeStop(viewport, last, table);
  write();
  const view = viewport.ownerDocument.defaultView;
  // Without either observer, as in jsdom, the table gets no stop, as in React Fuse.
  if (table === null || view === null || !("ResizeObserver" in view) || !("MutationObserver" in view))
    return () => undefined;
  /** The frame a measure waits for, with the document whose window scheduled it. */
  let frame: { readonly id: number; readonly document: Document } | null = null;
  const measure = (): void => {
    frame = null;
    const scrolls =
      viewport.scrollWidth > viewport.clientWidth &&
      SCROLLING_OVERFLOW.has(view.getComputedStyle(viewport).overflowX);
    last = { scrolls, caption: table?.caption ?? null };
    write();
  };
  const schedule = (): void => {
    frame ??= { id: view.requestAnimationFrame(measure), document: view.document };
  };
  const sizes = new view.ResizeObserver(schedule);
  // The table's own name and `tabindex` may come from the consumer's `forward`, which runs after
  // `TableRoot` builds the viewport, so the mount reads them from the mounted table.
  const names = new view.MutationObserver(write);
  const watchTable = (watched: HTMLTableElement): void => {
    sizes.observe(watched);
    names.observe(watched, { attributes: true, attributeFilter: [...NAME_ATTRIBUTES] });
  };
  sizes.observe(viewport);
  watchTable(table);
  /** Moves the watch to the table now in the viewport, with its caption, and writes the stop. */
  const retarget = (next: HTMLTableElement | null): void => {
    if (table !== null) sizes.unobserve(table);
    names.disconnect();
    table = next;
    last = { scrolls: last.scrolls, caption: next?.caption ?? null };
    if (next !== null) watchTable(next);
    write();
  };
  // `id` is for the caption's, which names the stop.
  const content = new view.MutationObserver(() => {
    const next = tableIn(viewport);
    if (next !== table) retarget(next);
    schedule();
  });
  content.observe(viewport, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["class", "style", "id"],
  });
  schedule();
  return () => {
    sizes.disconnect();
    content.disconnect();
    names.disconnect();
    // Through the window that scheduled the frame, which no longer shows the viewport's document
    // once the consumer moves the table into another document.
    if (frame !== null) windowShowing(frame.document)?.cancelAnimationFrame(frame.id);
  };
};

/**
 * The viewport's tab stop. The mount measures the overflow and writes the stop's attributes from
 * the measure and from the mounted table's own name and `tabindex`, so a renamed table's stop
 * follows it. It is the one writer of those attributes, and it keeps its state on the viewport
 * that holds it, so two tables in one view need no `key`. It sends nothing: the stream holds the
 * watch open until the viewport goes, as the kit's own direction tracking does.
 */
const WatchScrollStop = Mount.makeStream(
  "Fuse.Table.WatchScrollStop",
  {},
  // The viewport is the wrapper's own element, so the mount takes any node and watches only an
  // HTML element, which the viewport always is in a browser host.
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a mount on an unannotated builder gets no node type, so it narrows the host node itself
  (viewport: unknown) =>
    Stream.callback<never>(() =>
      isHTMLElement(viewport)
        ? Effect.acquireRelease(
            Effect.sync(() => watchStop(viewport)),
            (stop) => Effect.sync(stop)
          )
        : Effect.void
    )
);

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
  styled(options.element ?? h.table, tableRootClass, { "data-slot": "table" }).forward((node) =>
    h.div
      .attr("data-slot", "table-container")
      .class(tableContainerClass)
      .children(
        h.div
          .attr("data-slot", "table-viewport")
          .class(tableViewportClass)
          .onMount(WatchScrollStop())
          .children(node),
        // While the viewport has focus it isolates, so a framed body, a sticky cell or a table's own
        // z-index stacks inside it, and this later sibling paints the outline above them.
        h.span
          .attrs({ "aria-hidden": "true", "data-slot": "table-focus-indicator" })
          .class(tableFocusIndicatorClass)
      )
  );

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
