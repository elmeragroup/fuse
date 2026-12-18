/**
 * The watch on a tab list, which both renderers start on the list: React Fuse's `Tabs.List` and
 * fuse-effect's tabs `list`.
 */

import { isElement } from "../dom-node";
import { watchScrollStrip } from "../scroll-strip";

/** The attribute the watch sets on a list while it has a sideways scroll range. */
const OVERFLOW_ATTRIBUTE = "data-has-overflow-x";

/**
 * The tab that holds `node` in `list`, or `undefined` for a node outside its tabs. A tab of a list
 * nested in one of its panels belongs to that list.
 */
function tabHolding(list: HTMLElement, node: Node): Element | undefined {
  const element = isElement(node) ? node : node.parentElement;
  const tab = element?.closest('[role="tab"]');
  return tab?.closest('[role="tablist"]') === list ? tab : undefined;
}

/**
 * Watches a tab `list` with `watchScrollStrip` until the returned function is called. The list's
 * active item is the selected tab, which Base UI and the kit mark `aria-selected="true"`. The watch
 * scrolls the tab itself into view, so tabs inside a wrapper element scroll one by one. A vertical
 * list does not scroll sideways, so the watch moves nothing in it.
 *
 * While the list has a sideways scroll range, the watch marks it `data-has-overflow-x`, which the
 * list's recipe reads to keep a classic scrollbar's height out of its tabs' room.
 *
 * @param list - The tab list.
 * @returns Stops the watch.
 */
export function watchTabList(list: HTMLElement): () => void {
  const stop = watchScrollStrip(list, {
    find: (strip) => strip.querySelector('[role="tab"][aria-selected="true"]'),
    attributes: ["aria-selected"],
    item: tabHolding,
    overflows: (overflowing) => list.toggleAttribute(OVERFLOW_ATTRIBUTE, overflowing),
  });
  return () => {
    stop();
    list.removeAttribute(OVERFLOW_ATTRIBUTE);
  };
}
