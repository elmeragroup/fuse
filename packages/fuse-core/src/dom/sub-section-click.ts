import { isElement, isHTMLElementNamed } from "./dom-node";
import { OWN_CLICK_SELECTOR, selectionReaches } from "./own-click";

/**
 * The click router of a selection row whose SubSection is selectable. A click in the row's own band
 * toggles the row's control, unless it lands on an element that keeps its own click, comes from a
 * portal or a nested row, or ends a text selection that reaches into the band. It reads only the
 * event and the row, so every row shares it. A handler that ran first and called
 * `preventDefault()` skips it.
 *
 * @param event - The click.
 * @param row - The row that received the click.
 */
export function selectFromSubSection(event: MouseEvent, row: Element): void {
  if (event.defaultPrevented || !isElement(event.target)) {
    return;
  }
  // A renderer can bubble clicks from portals, and a row nested in a SubSection bubbles its own;
  // only a click in this row's own band toggles it.
  const band = event.target.closest("[data-selection-item-band]");
  if (band?.parentElement !== row) {
    return;
  }
  const ownClick = event.target.closest(OWN_CLICK_SELECTOR);
  if (ownClick && band.contains(ownClick)) {
    return;
  }
  if (selectionReaches(band)) {
    return;
  }
  // The label's control is React Fuse's hidden input, or the Effect UI kit's checkbox button.
  // Clicking it toggles the control. Focusing it moves focus to the visible control, as a click on
  // the label row does, so keyboard navigation continues from the chosen row.
  const label = row.querySelector(":scope > label");
  const control = isHTMLElementNamed(label, "label") ? label.control : null;
  control?.click();
  control?.focus({ preventScroll: true });
}
