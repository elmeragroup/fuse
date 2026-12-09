/**
 * What a DataTable column's resize handle reads from the page: the layout direction, the sized
 * table's `<col>` elements and its header cells' widths. React Fuse's `DataTable.ResizeHandle` and
 * Effect Fuse's resize handle read them, and core's `components/data-table/column-resize.ts` does
 * the arithmetic.
 */
import { FROZEN } from "../../components/data-table/column-resize";
import type { ColumnWidths } from "../../components/data-table/column-resize";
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
 * The rendered width in px of each visible leaf column of a sized table, from the header cells
 * marked with `data-column-id`. The widths keep their fractions, so together they are as wide as
 * the table.
 *
 * @param table - The table.
 * @returns The widths by column id.
 */
export function measureColumns(table: HTMLTableElement): ColumnWidths {
  const widths = new Map<string, number>();
  for (const cell of table.querySelectorAll(":scope > thead > tr > th[data-column-id]")) {
    if (isHTMLElement(cell) && cell.dataset.columnId !== undefined) {
      widths.set(cell.dataset.columnId, borderBoxWidth(cell));
    }
  }
  return widths;
}
