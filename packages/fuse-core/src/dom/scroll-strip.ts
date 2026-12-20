/**
 * The watch that keeps an item of a scroll strip in view. A scroll strip is a row of items that
 * scrolls sideways in its own box once they outgrow it, such as a navigation bar. The browser leaves
 * an item it focuses from Tab partly hidden past the strip's edge, and nothing scrolls the active
 * item into view at load. Core's `watchNavigationBar` starts this watch on the bar of React Fuse's
 * `NavigationMenu.List` and of fuse-effect's `NavigationMenu`, and `watchTabList` on a tab list of
 * both renderers.
 */

import { isElement, isNode } from "./dom-node";
import type { TrackedPress } from "./press-release";
import { trackPress } from "./press-release";

/** How a strip marks its active item, such as the link to the current page, and finds its items. */
export type StripActive = {
  /** Finds the strip's active item, or returns `null` when none is active. */
  readonly find: (strip: HTMLElement) => Element | null;
  /** The attributes whose change can move the active item, such as `data-active`. */
  readonly attributes: ReadonlyArray<string>;
  /**
   * The item that holds `node`, which the watch scrolls into view, or `undefined` for a node
   * outside the strip's items. Unset, it is the strip's direct child that holds `node`, so a focus
   * guard or a nested element scrolls its whole item into view.
   */
  readonly item?: ((strip: HTMLElement, node: Node) => Element | undefined) | undefined;
};

/** The mark on a watched strip while it has a sideways scroll range. */
const OVERFLOW_MARK = "data-has-overflow-x";
/** The mark on a watched strip while it has none. */
const FITS_MARK = "data-fits";

/** A computed length in pixels, zero when it is not one, such as `auto`. */
function pixels(length: string): number {
  return Number.parseFloat(length) || 0;
}

/** The strip's border-box width in layout pixels, from its computed style, which keeps fractions. */
function layoutWidth(style: CSSStyleDeclaration): number {
  const width = pixels(style.width);
  if (style.boxSizing === "border-box") {
    return width;
  }
  return (
    width +
    pixels(style.paddingLeft) +
    pixels(style.paddingRight) +
    pixels(style.borderLeftWidth) +
    pixels(style.borderRightWidth)
  );
}

/**
 * Scrolls `strip` the least distance that puts `element` whole inside the strip's box, less its
 * scroll padding, which is the strip's inset. An element wider than that space lines up its own
 * inline-start edge with the space's, the left in left-to-right text and the right in right-to-left
 * text. It changes only the strip's own scroll position, instantly, so a consumer's `scroll-smooth`
 * on the strip does not animate the watch's own scroll. `Element.scrollIntoView` would also scroll
 * the page and every other scrolling ancestor. A strip that fits, or that has no box, such as one
 * under `display: none`, does not move.
 *
 * `getBoundingClientRect` reports painted lengths, which a transform on an ancestor such as
 * `scale(0.75)` scales. `scrollLeft`, `clientWidth` and the scroll padding stay in layout lengths.
 * So it divides the element's painted offset from the strip by the strip's painted width over its
 * layout width, as DateField's row scroll does. A rotated or skewed ancestor is not supported. It
 * reads the computed `scroll-padding-inline` as pixels, so a percentage would misread.
 *
 * @param strip - The scrolling strip.
 * @param element - The element inside it to scroll into view.
 */
function revealInStrip(strip: HTMLElement, element: Element): void {
  const style = getComputedStyle(strip);
  const box = strip.getBoundingClientRect();
  const scale = box.width / layoutWidth(style);
  if (!Number.isFinite(scale) || scale <= 0) {
    return;
  }
  const start = strip.clientLeft + pixels(style.scrollPaddingLeft);
  const end = strip.clientLeft + strip.clientWidth - pixels(style.scrollPaddingRight);
  const rect = element.getBoundingClientRect();
  // How far the element's left and right edges sit past the space's left and right edges.
  const pastLeft = (rect.left - box.left) / scale - start;
  const pastRight = (rect.right - box.left) / scale - end;
  // An element that fits moves the least distance in either direction. One wider than the space
  // lines up its left edge in left-to-right text and its right edge in right-to-left text.
  const delta =
    style.direction === "rtl"
      ? Math.max(Math.min(0, pastLeft), pastRight)
      : Math.min(Math.max(0, pastRight), pastLeft);
  if (delta === 0) {
    return;
  }
  // A larger scrollLeft moves the content left in right-to-left text too, where scrollLeft counts
  // down from 0, so the delta holds in either direction.
  strip.scrollTo({ left: strip.scrollLeft + delta, behavior: "instant" });
}

/** How far the strip scrolls, in layout pixels, which is zero for a strip that fits. */
function scrollRange(strip: HTMLElement): number {
  return strip.scrollWidth - strip.clientWidth;
}

/** The strip's direct child that holds `target`, or `undefined` for a target outside its items. */
function itemHolding(strip: HTMLElement, target: Node): Element | undefined {
  return [...strip.children].find((item) => item.contains(target));
}

/**
 * Watches `strip` until the returned function is called, and scrolls its items into view with
 * `revealInStrip`. It scrolls the item `active.item` resolves, by default the strip's direct child
 * that holds the active or focused element.
 *
 * - It scrolls the active item into view at the start of the watch, and again each time another
 *   item turns active. A change that leaves the same item active leaves the strip alone.
 * - It scrolls the item that takes focus into view, from Tab, the arrow keys or a call to `focus`.
 *   An item a pointer press focuses or makes active scrolls into view after the press's click, or
 *   once the press ends without one, so an item pressed or tapped near the strip's edge stays under
 *   the pointer until the click lands on it.
 * - It scrolls the item it last scrolled into view back into view when the strip or one of its items
 *   resizes, an item leaves or an element inside an item comes or goes, while the user has not
 *   scrolled the strip since. A strip that starts with no box, such as one under `display: none`
 *   until a wider window shows it, then scrolls its active item into view once it shows, and so does
 *   one that starts to overflow after a resize or a font swap. A strip the user scrolled stays where
 *   the user left it until the next item turns active or takes focus. The browser's clamp of the
 *   scroll position when the strip widens or its items shrink or leave is not a scroll of the
 *   user's. WebKit fires the clamp's `scroll` before the resize callback, and Chromium can too.
 * - It marks the strip `data-has-overflow-x` while the strip has a sideways scroll range, and
 *   `data-fits` while it has none, and removes both when it stops. It marks the strip before it
 *   reads the strip's geometry or scrolls it. The tab list's recipe gives an overflowing list
 *   `overflow-x: scroll`, which keeps a classic scrollbar's height out of its tabs' room in WebKit,
 *   and keeps overscroll in a list not marked `data-fits`, so a sideways swipe past an overflowing
 *   or unwatched list's end stays in it. The bar's recipe scrolls only a bar not marked `data-fits`,
 *   so a bar that fits clips nothing it draws past its items' boxes. A list or bar that fits
 *   passes a sideways wheel or swipe to the box that scrolls around it. Chromium holds every scroll
 *   in a box that contains its overscroll, even one with nothing to scroll.
 *
 * Each renderer calls the watch when the strip attaches and calls the result when it detaches.
 *
 * @param strip - The scrolling strip, whose direct children are its items.
 * @param active - How the strip marks its active item.
 * @returns Stops the watch.
 */
export function watchScrollStrip(strip: HTMLElement, active: StripActive): () => void {
  const itemOf = active.item ?? itemHolding;
  const view = strip.ownerDocument.defaultView;
  // The active item at the last check, so a change elsewhere in the strip moves nothing.
  let activeItem: Element | null = null;
  // The item the watch last scrolled into view, and the strip's `scrollLeft` and scroll range where
  // the watch last saw the strip rest.
  let shown: Element | undefined;
  let rested = 0;
  let range = 0;
  // Whether the user has not scrolled the strip since the watch last scrolled it.
  let following = true;

  // Marks whether the strip has a sideways scroll range. A mark can turn the strip into a
  // scrolling box or back, as the bar's recipe does, which changes its range, so the watch reads the
  // strip's geometry only after this.
  const mark = (): void => {
    const overflowing = scrollRange(strip) > 0;
    strip.toggleAttribute(OVERFLOW_MARK, overflowing);
    strip.toggleAttribute(FITS_MARK, !overflowing);
  };

  // Records where the strip rests. Reading the layout first applies any clamp a layout change left
  // pending, so the clamp's later `scroll` finds the strip where the watch saw it rest.
  const rest = (): void => {
    mark();
    rested = strip.scrollLeft;
    range = scrollRange(strip);
  };

  // A strip that scrolls only while it overflows, such as a navigation bar, cannot scroll until the
  // watch marks the overflow, so the watch marks it before the scroll.
  const reveal = (item: Element): void => {
    mark();
    revealInStrip(strip, item);
    shown = item;
    rest();
    following = true;
  };

  // The primary press that began in the strip, while it is down or waits for its click, and the
  // item that took focus meanwhile.
  let press: TrackedPress | undefined;
  let pressFocused: Element | undefined;

  const revealActive = (): void => {
    if (press !== undefined) {
      return;
    }
    const found = active.find(strip);
    const item = found === null ? null : (itemOf(strip, found) ?? null);
    if (item !== null && item !== activeItem) {
      reveal(item);
    }
    activeItem = item;
  };

  const revealFocused = (event: FocusEvent): void => {
    const item = isNode(event.target) ? itemOf(strip, event.target) : undefined;
    if (item === undefined) {
      return;
    }
    if (press === undefined) {
      reveal(item);
    } else {
      pressFocused = item;
    }
  };

  // Ends the press and scrolls the item that took focus during it, and then the active item.
  const settle = (): void => {
    press?.stop();
    press = undefined;
    const item = pressFocused;
    pressFocused = undefined;
    if (item?.isConnected === true && strip.contains(item)) {
      reveal(item);
    }
    revealActive();
  };

  // A press focuses its item before the pointer comes up. Scrolling then would move the item from
  // under the pointer, so a press near the strip's edge would release over another element and its
  // click would miss. The watch scrolls the item that took focus, and then the active item, in the
  // task after the press ends, as `trackPress` reads its ends: after its click, or after the event
  // that ends it with no click. A second press before then takes that reveal over. Only a trusted
  // primary press counts: a secondary one, such as a right click, can open a context menu and never
  // come up, and a scripted one moves no focus. The press's listeners capture on the window, ahead
  // of the document's.
  const pressed = (event: PointerEvent): void => {
    if (!event.isTrusted || event.button !== 0 || !event.isPrimary || view === null) {
      return;
    }
    if (press?.yieldsTo(event) === false) {
      return;
    }
    press?.stop();
    press = trackPress(view, event, settle, "next-task");
  };

  // The watch's own scroll fires `scroll` too, after it has recorded where the strip rests. So does
  // the browser's clamp of `scrollLeft` when the strip widens or its items shrink. WebKit fires that
  // `scroll` before the resize callback, and Chromium can too, as in a page that reads layout in a
  // task. A scroll with a range other than the recorded one is such a clamp. The strip then rests
  // where the clamp left it, and the watch keeps following or not as before. Only a scroll that
  // leaves the strip elsewhere in the same range is the user's, such as a wheel or a consumer's
  // `scrollBy`.
  const scrolled = (): void => {
    if (scrollRange(strip) !== range) {
      rest();
    } else if (Math.abs(strip.scrollLeft - rested) > 0.5) {
      following = false;
    }
  };

  const resized = (): void => {
    if (following && shown?.isConnected === true) {
      reveal(shown);
    } else {
      rest();
    }
  };

  rest();
  revealActive();
  // The first report of each observed box comes before anything has changed. It finds the shown
  // item already in view, or a strip with no box that has nothing to scroll.
  const resize = new ResizeObserver(resized);
  // The strip's content box, which shrinks as its container narrows, and each item's border box,
  // which grows as a web font swaps in while the strip keeps its width.
  resize.observe(strip, { box: "content-box" });
  for (const item of strip.children) {
    resize.observe(item, { box: "border-box" });
  }
  // An added item's first resize report scrolls the shown item back into view or records the new
  // range. A removed item sends no report, so the watch does the same after a removal. Neither does
  // an element added to or removed from inside an item, such as a tab in a `display: contents`
  // wrapper, which has no box to report and can change the range of a strip whose width is fixed.
  const mutations = new MutationObserver((records) => {
    let changed = false;
    for (const record of records) {
      if (record.target !== strip) {
        changed ||= [...record.addedNodes, ...record.removedNodes].some(isElement);
        continue;
      }
      for (const node of record.addedNodes) {
        if (isElement(node) && node.parentNode === strip) {
          resize.observe(node, { box: "border-box" });
        }
      }
      for (const node of record.removedNodes) {
        if (isElement(node)) {
          resize.unobserve(node);
          changed = true;
        }
      }
    }
    if (changed) {
      resized();
    }
    revealActive();
  });
  mutations.observe(strip, { subtree: true, childList: true, attributeFilter: [...active.attributes] });
  strip.addEventListener("pointerdown", pressed);
  strip.addEventListener("focusin", revealFocused);
  strip.addEventListener("scroll", scrolled, { passive: true });
  return () => {
    resize.disconnect();
    mutations.disconnect();
    press?.stop();
    strip.removeEventListener("pointerdown", pressed);
    strip.removeEventListener("focusin", revealFocused);
    strip.removeEventListener("scroll", scrolled);
    strip.removeAttribute(OVERFLOW_MARK);
    strip.removeAttribute(FITS_MARK);
  };
}
