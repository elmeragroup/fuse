// The Arrow keys a tour's popup takes to move between steps, which both renderers share.

import { isHTMLElement } from "../dom-node";

/**
 * Whether `target` keeps the Arrow keys for itself: any `input`, a `textarea`, a `select`, a
 * `role="textbox"` element or editable content, where the keys move a caret or a value. It is wider
 * than core's `dom/text-entry.ts` `isTextEntry`, which leaves out `select` and the input types that
 * take no typed text, `range` and `radio` among them. It checks the node against its own realm's
 * `HTMLElement`, through `isHTMLElement`.
 *
 * @param target - The keydown's target.
 * @returns Whether the target keeps the Arrow keys.
 */
export function ownsArrowKeys(target: EventTarget | null): boolean {
  return (
    isHTMLElement(target) &&
    (target.isContentEditable || target.matches("input, textarea, select, [role=textbox]"))
  );
}
