import { pageList } from "@elmeragroup/fuse-core/dom/list-page";

import { elementMount, mountPart } from "./element-mount";

/** The list inside the popup, the listbox that scrolls. */
const LIST = ':scope > [role="listbox"]';

/**
 * Pages the popup's list on PageDown and PageUp while the popup itself has focus, as React Fuse's
 * `Select.Content` does. A key a handler already canceled stays canceled, and a key that moves no
 * list keeps its default.
 */
const pageOnKey = (popup: HTMLElement) => (event: KeyboardEvent) => {
  if (
    (event.key !== "PageDown" && event.key !== "PageUp") ||
    event.target !== popup ||
    event.defaultPrevented
  )
    return;
  const list = popup.querySelector<HTMLElement>(LIST);
  if (list !== null && pageList(list, event.key === "PageDown")) event.preventDefault();
};

const PageListOnKeys = elementMount("Fuse.PageListOnKeys", (popup) => {
  const listener = pageOnKey(popup);
  popup.addEventListener("keydown", listener);
  return () => popup.removeEventListener("keydown", listener);
});

/**
 * PageDown and PageUp on a select's popup as a headless part, as the kit draws its own behavior. The
 * kit focuses the popup while no option is highlighted, as after a press opens it, and leaves the
 * keys to the browser, which scrolls the focused popup, and the popup does not scroll. `root`, on
 * the popup, pages the list inside it with core's `pageList`. Its mount sits in a layer of its
 * own, so the kit's parts on the same builder keep their slots.
 */
export const ListPageKeys = mountPart("FuseListPageKeys", PageListOnKeys);
