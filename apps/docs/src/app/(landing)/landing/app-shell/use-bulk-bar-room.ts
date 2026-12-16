import { useEffect } from "react";
import type { RefObject } from "react";

import { barClearance } from "../use-focus-below-bar";

/**
 * Scrolls the window up just enough to leave `barClearance` between `control` and the landing's
 * sticky bar, as `useFocusBelowBar` does. `scrollIntoView` counts the strip behind the bar as in
 * view.
 */
function clearLandingBar(control: Element): void {
  // The Dashboard runs only on the landing, so it looks the bar up rather than taking a ref
  // through every layer from the nav. Without the bar nothing moves.
  const bar = document.querySelector("[data-landing] > header");
  if (bar === null) {
    return;
  }
  const covered = bar.getBoundingClientRect().bottom + barClearance() - control.getBoundingClientRect().top;
  if (covered > 0) {
    // Rows sit on half pixels and the window can stop only on whole ones, so round up to keep the
    // whole clearance.
    window.scrollBy({ top: -Math.ceil(covered) });
  }
}

/**
 * Scrolls `control` into its scroller above the bar's room, then clears it of the landing's sticky
 * bar.
 */
function reveal(control: Element): void {
  control.scrollIntoView({ block: "nearest" });
  clearLandingBar(control);
}

/**
 * Keeps a list's keyboard-focused control clear of the bulk toolbar while a row is checked.
 *
 * While the bar shows, the list's scroller takes bottom scroll padding of the room the bar takes,
 * from the bar's top edge to the scroller's bottom edge, so a scroll to a focused control stops
 * above the bar. The hook measures the room rather than computing it, because the bar's offset is
 * in px while its height mixes px with lengths that follow the root font size and the density. It
 * measures the positioner, which the bar's entry transition does not move, and measures it again
 * when the bar or the scroller changes size. It is scroll padding, which only that scroller honors,
 * so the window does not scroll for it.
 *
 * `x` and Space check a row without moving focus, so the bar can open over the focused control and
 * no move of focus scrolls it clear. This does, once the scroller has the room. That scroll can
 * move the control up under the landing's sticky bar, so the window then scrolls it clear. A resize
 * that shortens the scroller moves the bar up over the control again, so after each measure the
 * control moves clear the same way if the room overlaps it.
 *
 * With no row checked there is no room, so a control that shows whole stays where it is when it
 * takes focus. A press checks without `:focus-visible`, so nothing moves under the pointer.
 *
 * @param rows - The element that holds the list's rows and their checkboxes.
 * @param checking - Whether a row is checked, which is when the bar shows.
 */
export function useBulkBarRoom(rows: RefObject<HTMLElement | null>, checking: boolean): void {
  useEffect(() => {
    if (!checking) {
      return;
    }
    const scroller = rows.current?.closest<HTMLElement>("[data-slot=scroll-area-viewport]") ?? null;
    // `BulkToolbar` takes no ref, and each view renders one in its list column, so the hook finds
    // the bar's positioner there.
    const bar =
      scroller?.closest("[data-slot=list-detail-list]")?.querySelector("[data-slot=action-bar-positioner]") ??
      null;
    if (scroller === null || bar === null) {
      return;
    }
    const fit = (): void => {
      // Rows sit on fractions of a pixel and a scroller stops on whole ones, so round up to keep
      // the control above the bar.
      const room = Math.ceil(scroller.getBoundingClientRect().bottom - bar.getBoundingClientRect().top);
      scroller.style.scrollPaddingBottom = `${String(room)}px`;
    };
    const keyboardFocused = (): Element | null => {
      const focused = document.activeElement;
      return focused?.matches(":focus-visible") === true && rows.current?.contains(focused) === true
        ? focused
        : null;
    };
    fit();
    const focused = keyboardFocused();
    if (focused !== null) {
      reveal(focused);
    }
    // After a resize, only a control the room overlaps, counting its scroll margin, moves. One that
    // clears the bar or that the list has scrolled out of view stays where it is. So does one while
    // the bar starts below the window's bottom edge, because `scrollIntoView` would then scroll the
    // window down to it.
    const inRoom = (control: Element): boolean => {
      const shown = control.getBoundingClientRect();
      const margin = Number.parseFloat(getComputedStyle(control).scrollMarginBottom);
      const roomTop = bar.getBoundingClientRect().top;
      return (
        shown.bottom + margin > roomTop &&
        shown.top < scroller.getBoundingClientRect().bottom &&
        roomTop <= window.innerHeight
      );
    };
    const resized = new ResizeObserver(() => {
      fit();
      const control = keyboardFocused();
      if (control !== null && inRoom(control)) {
        reveal(control);
      }
    });
    resized.observe(bar);
    resized.observe(scroller);
    return () => {
      resized.disconnect();
      scroller.style.removeProperty("scroll-padding-bottom");
    };
  }, [rows, checking]);
}
