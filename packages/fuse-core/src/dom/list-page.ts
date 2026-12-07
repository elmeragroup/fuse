/**
 * Scrolls a select's list by a page, for PageDown and PageUp on its popup. Neither Base UI nor the
 * Effect UI kit pages the list: they focus the popup while no option is highlighted and leave the
 * keys to the browser, which scrolls the focused element, and the popup does not scroll.
 *
 * A page is the list's height less its scroll padding, the scroll arrow at each end, so the row
 * under the down arrow starts the next page clear of the up arrow. A list no taller than its padding
 * pages by its whole height. The list scrolls at once, and the caller keeps the key only if the
 * list moved: measuring the room left first fails at a browser zoom, where rounding makes a list
 * at its end report room and one with a sliver of room report none.
 *
 * @param list - The scrolling list.
 * @param down - Whether to page down, for PageDown, or up, for PageUp.
 * @returns Whether the list moved. A caller cancels the key's default only then, so a list that
 *   cannot scroll that way leaves the key to the browser.
 */
export function pageList(list: HTMLElement, down: boolean): boolean {
  const style = getComputedStyle(list);
  const padding =
    (Number.parseFloat(style.scrollPaddingTop) || 0) + (Number.parseFloat(style.scrollPaddingBottom) || 0);
  const usable = list.clientHeight - padding;
  const page = usable > 0 ? usable : list.clientHeight;
  const before = list.scrollTop;
  list.scrollBy({ top: down ? page : -page, behavior: "instant" });
  return list.scrollTop !== before;
}
