const FROM_LEFT = "--table-visible-from-left";
const FROM_RIGHT = "--table-visible-from-right";
const SCROLLING_OVERFLOW: ReadonlySet<string> = new Set(["auto", "scroll"]);

/**
 * Publishes the width the viewport shows of its table at scroll origin, only while the viewport
 * scrolls sideways, since a rounded client width can wrap text that fits. The width runs from the
 * table's left edge in an LTR viewport and from its right edge in an RTL one, and it leaves the
 * table's inset from that edge free on the far side too. DataTable's empty message reads it through
 * physical padding, so its own text direction does not move it. The viewport watches
 * style changes in its subtree, so its parent holds the width.
 *
 * @param viewport - The box that scrolls the table.
 * @param table - The viewport's table, or `null` while it has none.
 * @param view - The window that measures the viewport.
 * @returns Whether the viewport scrolls sideways.
 */
export function measureTableViewport(
  viewport: HTMLElement,
  table: HTMLElement | null,
  view: Window
): boolean {
  const width = viewport.clientWidth;
  const style = view.getComputedStyle(viewport);
  const scrolls = width > 0 && viewport.scrollWidth > width && SCROLLING_OVERFLOW.has(style.overflowX);
  const container = viewport.parentElement;
  if (container === null) return scrolls;
  const rtl = style.direction === "rtl";
  const visible = scrolls ? width - 2 * Math.max(0, originInset(viewport, table, rtl)) : 0;
  const value = visible > 0 ? `${String(visible)}px` : "";
  publish(container, FROM_LEFT, rtl ? "" : value);
  publish(container, FROM_RIGHT, rtl ? value : "");
  return scrolls;
}

/**
 * The gap between the viewport's start edge and the table's at scroll origin, in layout pixels. A
 * transformed ancestor scales the boxes, and `scrollLeft`, 0 at origin in either direction, adds
 * back how far the user has scrolled.
 */
function originInset(viewport: HTMLElement, table: HTMLElement | null, rtl: boolean): number {
  if (table === null) return 0;
  const box = viewport.getBoundingClientRect();
  const tableBox = table.getBoundingClientRect();
  const scale = box.width > 0 ? box.width / viewport.offsetWidth : 1;
  const left = (tableBox.left - box.left) / scale - viewport.clientLeft + viewport.scrollLeft;
  return rtl ? viewport.clientWidth - left - tableBox.width / scale : left;
}

/** Writes a property on the container when its value changes. */
function publish(container: HTMLElement, name: string, value: string): void {
  if (container.style.getPropertyValue(name) !== value) container.style.setProperty(name, value);
}
