/**
 * What every chart family's tooltip popup shares in the browser, whichever renderer draws it: the
 * viewport it keeps inside, and the overflow watch that lets a touch scroll it.
 */
import type { PlaceSize } from "../../components/chart/layout/tooltip-place";
import { isElement } from "../dom-node";

/**
 * The viewport's size, which every side test and the popup's place along its side keep inside.
 *
 * @returns The layout viewport's width and height in CSS pixels.
 */
export function viewportSize(): PlaceSize {
  return { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
}

/**
 * Watches whether the popup's content overflows it, and marks the popup with `data-scrolls` while
 * it does. Under touch the popup lets taps and scrubs through to the plot, except while it scrolls,
 * when it takes the finger so a drag scrolls it. Content that grows inside a popup at its height
 * cap, or at a height a consumer set, leaves the popup's size alone, so the observer follows each
 * of the popup's children as well.
 *
 * @param popup - The popup, or null before it mounts.
 * @returns The watch's teardown, or undefined with no popup.
 */
export function watchOverflow(popup: HTMLElement | null): (() => void) | undefined {
  if (popup === null) return undefined;
  const mark = () => popup.toggleAttribute("data-scrolls", popup.scrollHeight > popup.clientHeight);
  const sizes = new ResizeObserver(mark);
  sizes.observe(popup);
  for (const child of popup.children) sizes.observe(child);
  const children = new MutationObserver((records) => {
    for (const { addedNodes, removedNodes } of records) {
      for (const node of removedNodes) if (isElement(node)) sizes.unobserve(node);
      for (const node of addedNodes) if (isElement(node)) sizes.observe(node);
    }
    mark();
  });
  children.observe(popup, { childList: true });
  return () => {
    sizes.disconnect();
    children.disconnect();
  };
}
