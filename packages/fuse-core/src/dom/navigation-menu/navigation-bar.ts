/**
 * The watch on a navigation menu's bar, which both renderers start on the bar's list: React Fuse's
 * `NavigationMenu.List` and fuse-effect's `NavigationMenu` list in a horizontal menu.
 */

import { watchScrollStrip } from "../scroll-strip";

/** The attribute the watch sets on a bar's list while its items fit. */
const FITS_ATTRIBUTE = "data-fits";

/**
 * Watches a bar's `list` with `watchScrollStrip` until the returned function is called. The bar's
 * active item holds the link marked `data-active` directly, as Base UI and the kit mark the link to
 * the current page.
 *
 * While the bar has no sideways scroll range, the watch marks the list `data-fits`, which the list's
 * recipe reads to stop clipping. A scrolling box clips on both axes, so the mark lets an adornment
 * above or below a trigger or link, within the bar's width, show whole while the bar fits.
 *
 * @param list - The bar's list, whose direct children are its items.
 * @returns Stops the watch.
 */
export function watchNavigationBar(list: HTMLElement): () => void {
  const stop = watchScrollStrip(list, {
    find: (strip) => strip.querySelector(":scope > * > [data-active]"),
    attributes: ["data-active"],
    overflows: (overflowing) => list.toggleAttribute(FITS_ATTRIBUTE, !overflowing),
  });
  return () => {
    stop();
    list.removeAttribute(FITS_ATTRIBUTE);
  };
}
