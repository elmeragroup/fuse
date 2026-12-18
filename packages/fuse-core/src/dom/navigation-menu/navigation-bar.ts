/**
 * The watch on a navigation menu's bar, which both renderers start on the bar's list: React Fuse's
 * `NavigationMenu.List` and fuse-effect's `NavigationMenu` list in a horizontal menu.
 */

import { watchScrollStrip } from "../scroll-strip";

/**
 * Watches a bar's `list` with `watchScrollStrip` until the returned function is called. The bar's
 * active item holds the link marked `data-active` directly, as Base UI and the kit mark the link to
 * the current page.
 *
 * While the bar has no sideways scroll range, `watchScrollStrip` marks the list `data-fits`, which
 * the list's recipe reads to stop clipping. A scrolling box clips on both axes, so the mark lets an
 * adornment above or below a trigger or link, within the bar's width, show whole while the bar fits.
 *
 * @param list - The bar's list, whose direct children are its items.
 * @returns Stops the watch.
 */
export function watchNavigationBar(list: HTMLElement): () => void {
  return watchScrollStrip(list, {
    find: (strip) => strip.querySelector(":scope > * > [data-active]"),
    attributes: ["data-active"],
  });
}
