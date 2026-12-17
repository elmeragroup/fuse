// Keeps keyboard focus in a tour's popup in view for as long as a step shows. Each renderer starts
// `keepTourFocusInView` when a step shows and stops it on the next step change and on unmount. The
// helper stops itself once the user scrolls the popup.

import { isHTMLElement } from "../dom-node";
import { ownsArrowKeys } from "./tour-keys";

/**
 * The width of the `ring-2` focus ring in `styles/utils.ts` outside a control, in CSS pixels, which
 * the popup keeps inside its box.
 */
const FOCUS_RING = 2;

/** The keys that scroll the popup while focus is in it. Space scrolls it from a focused link. */
const SCROLL_KEYS: ReadonlySet<string> = new Set([
  " ",
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
]);

/** The controls that take Space for themselves, pressing or checking instead of scrolling. */
const SPACE_CONTROLS = "button, summary, [role=button], [role=checkbox], [role=switch], [role=radio]";

/** Whether a keydown scrolls the popup: a scroll key, except Space on a button or a field. */
function scrollsPopup(event: KeyboardEvent): boolean {
  if (!SCROLL_KEYS.has(event.key)) {
    return false;
  }
  return (
    event.key !== " " ||
    !(ownsArrowKeys(event.target) || (isHTMLElement(event.target) && event.target.matches(SPACE_CONTROLS)))
  );
}

/** A box's top and bottom edges on screen, in pixels. */
type Edges = { readonly top: number; readonly bottom: number };

/**
 * The popup's scroll offset that shows a control and its focus ring inside the scrollport, moving
 * the least. A control taller than the scrollport shows its top. The edges are on screen, where an
 * opening transition can still scale the popup by `scale`, and the offset is in the popup's own
 * pixels.
 */
function revealedScrollTop(scrollTop: number, scrollport: Edges, control: Edges, scale: number): number {
  const top = control.top - FOCUS_RING * scale;
  const bottom = control.bottom + FOCUS_RING * scale;
  if (top < scrollport.top || bottom - top > scrollport.bottom - scrollport.top) {
    return Math.floor(scrollTop + (top - scrollport.top) / scale);
  }
  if (bottom > scrollport.bottom) {
    return Math.ceil(scrollTop + (bottom - scrollport.bottom) / scale);
  }
  return scrollTop;
}

/**
 * Keeps the control with `:focus-visible` in `popup`, and its focus ring, inside the popup's
 * scrollport. It scrolls the popup alone, never the page, when focus lands in the popup and each
 * time the popup resizes, as it does when its positioner caps it at the room left while the page
 * scrolls to the step. Only a control with `:focus-visible` counts, so a click that leaves focus on
 * Back scrolls nothing.
 *
 * It runs for the step's whole life, until its caller stops it when the step changes or the popup
 * unmounts. It also stops on a wheel turn, a pointer press or a scroll key in the popup: Arrow Up,
 * Arrow Down, Page Up, Page Down, Home, End, or Space anywhere but on a button or a field, which take
 * Space for themselves. It doesn't see a scroll with none of those, such as a script's, so the next
 * resize can move the popup back to the focused control.
 *
 * @param popup - The tour's popup, the scroll container.
 * @returns A function that stops keeping focus in view.
 */
export function keepTourFocusInView(popup: HTMLElement): () => void {
  // The border box's height without the opening transition's scale, unrounded, from the observer.
  let height = 0;
  const reveal = (): void => {
    const focus = popup.querySelector(":focus-visible");
    if (focus === null || height === 0) {
      return;
    }
    const box = popup.getBoundingClientRect();
    const scale = box.height / height;
    if (scale === 0) {
      return;
    }
    const style = getComputedStyle(popup);
    const scrollport = {
      top: box.top + Number.parseFloat(style.borderTopWidth) * scale,
      bottom: box.bottom - Number.parseFloat(style.borderBottomWidth) * scale,
    };
    const next = revealedScrollTop(popup.scrollTop, scrollport, focus.getBoundingClientRect(), scale);
    if (next !== popup.scrollTop) {
      popup.scrollTop = next;
    }
  };
  const resized = new ResizeObserver((entries) => {
    const size = entries.at(-1)?.borderBoxSize[0];
    if (size !== undefined) {
      height = size.blockSize;
    }
    reveal();
  });
  function stop(): void {
    resized.disconnect();
    popup.removeEventListener("focusin", reveal);
    popup.removeEventListener("wheel", stop);
    popup.removeEventListener("pointerdown", stop);
    popup.removeEventListener("keydown", onKeyDown);
  }
  function onKeyDown(event: KeyboardEvent): void {
    if (scrollsPopup(event)) {
      stop();
    }
  }
  resized.observe(popup, { box: "border-box" });
  popup.addEventListener("focusin", reveal);
  popup.addEventListener("wheel", stop, { passive: true });
  popup.addEventListener("pointerdown", stop);
  popup.addEventListener("keydown", onKeyDown);
  return stop;
}
