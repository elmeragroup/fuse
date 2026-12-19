/**
 * The watch that makes a scrolling region a keyboard stop only while it overflows (#1567), as
 * `TableContainer` makes its viewport one. WebKit leaves a scrolling box without a `tabindex` out
 * of the Tab order, and Chromium leaves out one that has `tabindex="-1"` or sits in a focus trap
 * that builds its own order, so a keyboard user cannot scroll text in such a box. React Fuse's
 * `Sheet.Body` and `ListDetail` pane and fuse-effect's take `tabindex="0"` while this watch reports
 * that they scroll.
 */

import { windowShowing } from "./dom-node";

/** The `overflow` values that let a box scroll. */
const SCROLLING_OVERFLOW: ReadonlySet<string> = new Set(["auto", "scroll"]);

/** A box's physical scroll axis: `x` across, `y` down. */
export type ScrollAxis = "x" | "y";

/**
 * Whether `box` scrolls on `axis` now: its content is wider or taller than its box there, and its
 * `overflow` on that axis lets it scroll. A box with no size on the axis does not scroll.
 *
 * @param box - The box that may scroll.
 * @param style - The box's computed style.
 * @param axis - The axis to check.
 * @returns `true` while the box scrolls on `axis`.
 */
export function scrollsOnAxis(box: HTMLElement, style: CSSStyleDeclaration, axis: ScrollAxis): boolean {
  return axis === "x"
    ? box.clientWidth > 0 && box.scrollWidth > box.clientWidth && SCROLLING_OVERFLOW.has(style.overflowX)
    : box.clientHeight > 0 && box.scrollHeight > box.clientHeight && SCROLLING_OVERFLOW.has(style.overflowY);
}

/**
 * Whether `region` scrolls now, on either axis. Overflow is the only condition, as in
 * `TableContainer` and Base UI's `ScrollArea.Viewport`. A control inside the region keeps the stop.
 *
 * @param region - The scrolling box.
 * @param view - The window that measures it.
 * @returns `true` while the region scrolls on either axis.
 */
export function regionScrolls(region: HTMLElement, view: Window): boolean {
  const style = view.getComputedStyle(region);
  return scrollsOnAxis(region, style, "y") || scrollsOnAxis(region, style, "x");
}

/**
 * Whether `region`'s content is taller than its box, whatever its `overflow`. A box that becomes a
 * scroll container only while its content overflows, such as a toast's content, measures with this,
 * since `regionScrolls` reads `visible` as no scrolling.
 *
 * @param region - The box that may overflow.
 * @returns `true` while the content is taller than the box.
 */
export function regionOverflows(region: HTMLElement): boolean {
  return region.clientHeight > 0 && region.scrollHeight > region.clientHeight;
}

/** A running watch: `remeasure` schedules a measure, and `stop` ends the watch. */
export type ScrollStopWatch = {
  readonly remeasure: () => void;
  readonly stop: () => void;
};

/**
 * Watches whether `region` scrolls and calls `onChange` with each new answer, the first one
 * included. Every cause of a measure waits for one shared animation frame. The causes are a
 * ResizeObserver on the region and on each of its child elements, since content that grows inside a
 * box of fixed height resizes no box but its own, a MutationObserver on the text, children, `class`
 * and `style` below the region, and `remeasure`, which a renderer calls when its own render can
 * change a style the observers do not see. An environment without either observer, such as jsdom,
 * gets no stop and no call.
 *
 * @param region - The scrolling box.
 * @param onChange - Receives `true` when the region starts to scroll and `false` when it stops.
 * @param scrolls - Whether the region scrolls now, `regionScrolls` unless given.
 * @returns The running watch.
 */
export function watchScrollStop(
  region: HTMLElement,
  onChange: (scrolls: boolean) => void,
  scrolls: (region: HTMLElement, view: Window) => boolean = regionScrolls
): ScrollStopWatch {
  const owner = region.ownerDocument.defaultView;
  if (owner === null || !("ResizeObserver" in owner) || !("MutationObserver" in owner)) {
    return { remeasure: () => undefined, stop: () => undefined };
  }
  // The frame belongs to the region's document. Its window comes from `windowShowing` each time a
  // frame is requested, measured or canceled, so a document no window shows any more schedules
  // nothing and cancels nothing in another document's window.
  const home = region.ownerDocument;
  let last: boolean | undefined;
  let frame: number | null = null;
  const schedule = (): void => {
    if (frame !== null) return;
    frame = windowShowing(home)?.requestAnimationFrame(measure) ?? null;
  };
  const sized = new Set<Element>();
  const sizes = new owner.ResizeObserver(schedule);
  /** Moves the size watch to the region's current child elements. */
  const watchChildren = (): void => {
    const children = new Set(region.children);
    for (const child of sized) {
      if (!children.has(child)) {
        sizes.unobserve(child);
        sized.delete(child);
      }
    }
    for (const child of children) {
      if (!sized.has(child)) {
        sizes.observe(child);
        sized.add(child);
      }
    }
  };
  function measure(): void {
    frame = null;
    const view = windowShowing(home);
    if (view === null) return;
    watchChildren();
    const next = scrolls(region, view);
    if (next === last) return;
    last = next;
    onChange(next);
  }
  sizes.observe(region);
  watchChildren();
  const content = new owner.MutationObserver(schedule);
  content.observe(region, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["class", "style"],
  });
  schedule();
  return {
    remeasure: schedule,
    stop: () => {
      sizes.disconnect();
      content.disconnect();
      if (frame !== null) windowShowing(home)?.cancelAnimationFrame(frame);
      frame = null;
    },
  };
}
