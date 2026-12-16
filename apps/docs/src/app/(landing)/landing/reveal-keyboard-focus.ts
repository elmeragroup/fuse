import type { FocusEvent } from "react";

/**
 * Scrolls the element that took keyboard focus wholly into the scrollers around it, inside their
 * scroll padding, so its focus outline shows whole. Chromium does not scroll sideways to a focused
 * element that is already partly in view, as the next stop along a sideways scroller usually is. A
 * press focuses without `:focus-visible`, so no scroller moves under the pointer between press and
 * release.
 *
 * @param event - The focus event, from the element that took focus or from a scroller around it.
 */
export function revealKeyboardFocus(event: FocusEvent<HTMLElement>): void {
  if (event.target.matches(":focus-visible")) {
    event.target.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}
