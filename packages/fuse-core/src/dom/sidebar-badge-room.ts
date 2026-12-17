/**
 * The watch that gives a Sidebar menu row the room its badge takes. A menu button pads its end by
 * the room of the `Sidebar.MenuBadge` beside it, so a long label truncates before the count. The
 * badge is the button's sibling and is positioned absolutely, so no CSS length on the button can
 * read its width. The watch writes the badge's border-box width to `--menu-badge-width` on the menu
 * item, and the item's recipe reserves that width, at most the badge's 3rem cap. Until the watch
 * runs, as in the server's HTML, the recipe reserves `--spacing(12)`, the badge's cap. React
 * Fuse's `Sidebar.MenuBadge` and fuse-effect's `menuBadge` start it on each badge.
 */

/**
 * Watches `badge` while it is in the page and writes its border-box inline size, rounded up to a
 * whole pixel, to `--menu-badge-width` on its parent, when the parent is a `sidebar-menu-item`. The
 * recipe reserves room only for a badge that is the item's direct child. The size is a layout
 * length, so a scaled ancestor does not change it. A badge under `display: none`, such as in the
 * collapsed icon rail, measures 0. The watch writes again whenever the badge resizes, such as when
 * its count grows, and removes the variable when it stops.
 *
 * @param badge - The badge to measure.
 * @returns A function that stops the watch.
 */
export function watchMenuBadgeRoom(badge: HTMLElement): () => void {
  const item = badge.parentElement;
  const Observer = badge.ownerDocument.defaultView?.ResizeObserver;
  if (item?.dataset.slot !== "sidebar-menu-item" || Observer === undefined) {
    return () => undefined;
  }
  const observer = new Observer((entries) => {
    const size = entries.at(-1)?.borderBoxSize[0];
    if (size !== undefined) {
      item.style.setProperty("--menu-badge-width", `${String(Math.ceil(size.inlineSize))}px`);
    }
  });
  observer.observe(badge, { box: "border-box" });
  return () => {
    observer.disconnect();
    item.style.removeProperty("--menu-badge-width");
  };
}
