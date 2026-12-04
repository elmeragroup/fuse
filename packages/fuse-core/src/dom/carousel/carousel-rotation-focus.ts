/**
 * The reads a carousel's rotation takes from the document: whether keyboard focus is inside the
 * carousel, and whether a mouse or pen is over it. Each renderer's rotation calls them.
 */
import { deepActiveElement, hasFocus } from "../active-element";
import { containsAcrossShadowRoots } from "../dom-node";

/**
 * The element that has keyboard focus in `doc`, followed down through open shadow roots, or `null`.
 * The browser's `:focus-visible` heuristic says whether focus arrived by keyboard: it matches
 * after Tab, an arrow key or a programmatic focus that follows keyboard use, and on a text field
 * however it was focused, and not after a click on a button, which is a control press and stops
 * rotation on its own. The check reads it on the focused element itself, since a shadow host does not
 * match `:focus-visible` for focus inside its shadow root.
 */
export function keyboardFocusedElement(doc: Document): Element | null {
  const active = deepActiveElement(doc);
  return active?.matches(":focus-visible") === true ? active : null;
}

/**
 * Whether a mouse or pen is over `root` now, by the engine's own `:hover`, for hover that began
 * before the Root could listen, such as while a server-rendered page hydrates. It reads `:hover`
 * only where the primary pointer can hover. A touch screen's tap leaves `:hover` on what it
 * tapped, which mobile WebKit keeps until the next tap elsewhere, so where the primary pointer
 * cannot hover, `:hover` does not say a pointer is over the carousel. `(hover: hover)` asks that of
 * the primary pointer; `(any-hover: hover)` would also hold on a tablet with a trackpad attached,
 * where a finger's tap still sets a `:hover` no pointer would ever clear, and `(pointer: fine)`
 * asks about precision, not hover.
 */
export function hoveredNow(root: HTMLElement): boolean {
  const view = root.ownerDocument.defaultView;
  return view !== null && view.matchMedia("(hover: hover)").matches && root.matches(":hover");
}

/**
 * Whether keyboard focus is inside `root` now. It is when the focused element, followed out of any
 * shadow root, is `root` or inside it, and matches `:focus-visible`.
 */
export function keyboardFocusInside(root: HTMLElement): boolean {
  const focused = keyboardFocusedElement(root.ownerDocument);
  return focused !== null && containsAcrossShadowRoots(root, focused);
}

/**
 * Whether `element`, which the Root's focus event recorded, still has keyboard focus. Removing a
 * focused element blurs it without a blur the Root can observe. React suppresses its synthetic blur
 * during the commit that removes it, and Firefox fires none on removal, so the record can outlive
 * the focus. The element must still be in the document and focused in its own root, which covers
 * a shadow root and a same-origin frame, and still match `:focus-visible`.
 */
export function stillKeyboardFocused(element: Element | null): boolean {
  return element !== null && element.isConnected && hasFocus(element) && element.matches(":focus-visible");
}
