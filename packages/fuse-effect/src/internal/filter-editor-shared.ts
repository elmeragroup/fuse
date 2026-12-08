/**
 * What DataTableFilter's editor modules share: where an editor stands, its first control's marks,
 * Enter kept from a form, and a known range as the intents carry it.
 */
import { isHTMLElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";

import { isComposingKey } from "./composing-key";
import { listenerMount } from "./element-mount";
import type { PopoverParts } from "./filter-overlay-frame";

/**
 * Where an editor stands: in the add menu in place of its field list, or in a chip's value
 * popover, with the popover's parts.
 */
export type EditorPlace =
  | { readonly place: "menu" }
  | { readonly place: "popover"; readonly popover: PopoverParts };

/**
 * An editor's first control, which takes focus as the editor mounts, through `FocusOnMount`, and as
 * the value popover opens, through the kit's `autofocus`, where it would otherwise take the
 * header's operator.
 */
export const FIRST = { "data-dtf-initial-focus": "", autofocus: "" } as const;

/** A known range as the intents carry it. */
export const rangeOf = (
  range: readonly [number, number] | undefined
): readonly [number, number] | undefined => (range === undefined ? undefined : [range[0], range[1]]);

/**
 * Cancels an Enter in an input, so it submits no form around the filter, as React Fuse keeps the key
 * from the form. Its listener runs as the key bubbles, after the kit's menu has picked a highlighted
 * row with it, so it cancels only an Enter nothing handled. An input method's Enter, which confirms
 * its text, keeps its default.
 *
 * @param event - The keydown, as it bubbles to the element that holds the input.
 */
export const keepEnterFromForm = (event: KeyboardEvent): void => {
  if (event.key === "Enter" && !isComposingKey(event) && isHTMLElementNamed(event.target, "input")) {
    event.preventDefault();
  }
};

/** Keeps Enter in the inputs inside an element, a menu's search, from submitting a form. */
export const KeepEnterFromForm = listenerMount("Fuse.DataTableFilter.KeepEnterFromForm", (scope) => {
  scope.addEventListener("keydown", keepEnterFromForm);
  return () => {
    scope.removeEventListener("keydown", keepEnterFromForm);
  };
});
