import { watchScrollEdges } from "@elmeragroup/fuse-core/dom/scroll-edges";

import { elementMount, mountPart } from "./element-mount";

/**
 * Whether the kit shows the scroll arrow for `direction` in the popup around `list`. The kit marks
 * an arrow it shows `data-visible`. An arrow drawn with `keepMounted` stays in the page without the
 * mark while the list cannot scroll its way. A consumer may compose an arrow beside the list.
 */
const drawsArrow = (list: HTMLElement, direction: "up" | "down"): boolean =>
  (list.closest('[role="presentation"]') ?? list).querySelector(
    `[data-select-scroll-arrow="${direction}"][data-visible]`
  ) !== null;

/**
 * Watches a select's list with core's `watchScrollEdges` while the list is in the page, so the kit
 * decides the scroll arrows again when the options or the list's box change without a scroll.
 */
const WatchScrollEdges = elementMount("Fuse.Select.WatchScrollEdges", (list) =>
  watchScrollEdges(list, (watched) => ({
    up: drawsArrow(watched, "up"),
    down: drawsArrow(watched, "down"),
  }))
);

/**
 * The watch on a select's list as a headless part, as the kit draws its own behavior. The kit
 * decides its scroll arrows when the popup opens and when the list fires `scroll`, so options that
 * load or go while the popup is open leave an arrow missing or over a row. `root`, on the list,
 * adds the watch in a layer of its own, so the kit's parts on the same builder keep their slots.
 */
export const ScrollEdges = mountPart("FuseSelectScrollEdges", WatchScrollEdges);
