/**
 * What a DataTable column's resize handle reads from the page and writes to it: the layout direction
 * and root font size a drag reads the pointer by, the sized table's `<col>` elements, its header
 * cells' widths and a drag's preview widths. React Fuse's `DataTable.ResizeHandle` and Effect Fuse's
 * resize handle read them, and core's `components/data-table/column-resize.ts` does the arithmetic.
 *
 * The layout writes px widths at a 16px root as rem; see `pxToRem`. So a width the page measures
 * reaches the arithmetic divided by the root font size over 16px, in px at a 16px root, and a
 * preview width goes back to the page in rem.
 */
import { FROZEN, PREVIEW_WIDTH } from "../../components/data-table/column-resize";
import type { ColumnWidths, DragAxis } from "../../components/data-table/column-resize";
import { pxToRem, ROOT_FONT_PX } from "../../theme/css-values";
import { isHTMLElement, windowOf } from "../dom-node";

/**
 * Which way a larger clientX moves the handle.
 *
 * @param element - The handle.
 * @returns `1` when a larger clientX widens the column, and `-1` in a right-to-left layout.
 */
export function directionOf(element: Element): 1 | -1 {
  return windowOf(element).getComputedStyle(element).direction === "rtl" ? -1 : 1;
}

/**
 * How many px one px at a 16px root spans in the element's document: its root font size over 16px,
 * `2` at a 32px root. A root font size the page cannot read counts as 16px.
 *
 * @param element - An element in the document.
 * @returns The scale.
 */
function rootScaleOf(element: Element): number {
  const root = element.ownerDocument.documentElement;
  const size = Number.parseFloat(windowOf(element).getComputedStyle(root).fontSize);
  return Number.isFinite(size) && size > 0 ? size / ROOT_FONT_PX : 1;
}

/**
 * How a drag from a press on the handle reads the pointer: the handle's direction, and its root font
 * size over 16px.
 *
 * @param handle - The handle.
 * @returns The drag's axis.
 */
export function dragAxisOf(handle: Element): DragAxis {
  return { direction: directionOf(handle), scale: rootScaleOf(handle) };
}

/**
 * A width the page measured in screen px, in px at a 16px root, rounded to a 64th of a px. The
 * rounding drops the float noise that dividing by a scale such as 1.25 adds, so a width saves as
 * `64.375` at any root where it renders 64.375px at a 16px root.
 */
function atRootScale(width: number, scale: number): number {
  return Math.round((width / scale) * 64) / 64;
}

/** The table's own viewport: the nearest one around it, through any element a consumer wraps it in. */
const viewportOf = (table: HTMLTableElement): Element | null =>
  // oxlint-disable-next-line fuse/no-data-slot-selector -- React Fuse's `TableContainer` and Effect Fuse's `TableRoot` draw the viewport themselves and pass it no consumer props, so its `data-slot` is always `table-viewport`, the name the weighted classes in `table-classes.ts` select too
  table.closest("[data-slot=table-viewport]");

/**
 * Lays a weighted table out as a pixel table for a resize drag: marks the table and its own viewport
 * with `FROZEN`. A nested table's drag marks only its own viewport.
 *
 * @param table - The table.
 * @returns A function that removes both marks from the elements it marked, so a viewport whose
 * table a render replaces during the drag loses its mark too.
 */
export function freezeTable(table: HTMLTableElement): () => void {
  const viewport = viewportOf(table);
  table.setAttribute(FROZEN, "");
  viewport?.setAttribute(FROZEN, "");
  return () => {
    table.removeAttribute(FROZEN);
    viewport?.removeAttribute(FROZEN);
  };
}

/**
 * The `<col>` elements of a sized table, by column id. Column ids may hold any character, so the
 * lookup reads the attribute in script instead of building a selector from the id.
 *
 * @param table - The table, or `null` outside one.
 * @returns The columns by id.
 */
export function colsOf(table: HTMLTableElement | null): ReadonlyMap<string, HTMLElement> {
  const cols = new Map<string, HTMLElement>();
  for (const col of table?.querySelectorAll(":scope > colgroup > col") ?? []) {
    if (isHTMLElement(col) && col.dataset.columnId !== undefined) {
      cols.set(col.dataset.columnId, col);
    }
  }
  return cols;
}

/**
 * The border-box width of a header cell in px with its fraction, as the layout sets it. Unlike
 * `getBoundingClientRect`, it ignores a transform on an ancestor, such as `scale()`.
 */
function borderBoxWidth(cell: HTMLElement): number {
  const style = windowOf(cell).getComputedStyle(cell);
  const width = Number.parseFloat(style.width);
  if (style.boxSizing === "border-box") {
    return width;
  }
  return [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth].reduce(
    (sum, length) => sum + Number.parseFloat(length),
    width
  );
}

/**
 * The rendered width of each visible leaf column of a sized table in px at a 16px root, from the
 * header cells marked with `data-column-id`, rounded to a 64th of a px. The widths keep their
 * fractions, so at a 16px root together they are as wide as the table.
 *
 * @param table - The table.
 * @returns The widths by column id.
 */
export function measureColumns(table: HTMLTableElement): ColumnWidths {
  const widths = new Map<string, number>();
  const scale = rootScaleOf(table);
  for (const cell of table.querySelectorAll(":scope > thead > tr > th[data-column-id]")) {
    if (isHTMLElement(cell) && cell.dataset.columnId !== undefined) {
      widths.set(cell.dataset.columnId, atRootScale(borderBoxWidth(cell), scale));
    }
  }
  return widths;
}

/**
 * The width a `ResizeObserver` reports for a weighted column's header cell, in px at a 16px root and
 * rounded to a 64th of a px, as `measureColumns` measures it. The border box ignores a transform on
 * an ancestor, as `measureColumns` does.
 *
 * @param entry - The observer's entry for the cell.
 * @returns The width, or `undefined` for an entry without a border box.
 */
export function observedColumnWidth(entry: ResizeObserverEntry | undefined): number | undefined {
  const width = entry?.borderBoxSize[0]?.inlineSize;
  return entry === undefined || width === undefined
    ? undefined
    : atRootScale(width, rootScaleOf(entry.target));
}

/**
 * Writes a drag's preview width on a column's `<col>`, in rem, as the layout writes its width.
 *
 * @param col - The column's `<col>`, or `undefined` for a column the table does not show.
 * @param width - The width in px at a 16px root.
 */
export function writePreviewWidth(col: HTMLElement | undefined, width: number): void {
  col?.style.setProperty(PREVIEW_WIDTH, pxToRem(width));
}
