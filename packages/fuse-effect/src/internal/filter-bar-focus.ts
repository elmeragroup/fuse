import { activeElementFrom } from "@elmeragroup/fuse-core/dom/active-element";
import { focusEdge } from "@elmeragroup/fuse-core/dom/data-table-filter/filter-focus";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { elementMount, mountPart } from "./element-mount";

/** The chip strip's chips and the controls focus can land on. */
const CHIP = '[data-slot="data-table-filter-chip"]';
/** A chip's segments, the controls in it that may take focus. */
const SEGMENT = "button, [tabindex]";
const TRIGGER = '[data-slot="data-table-filter-trigger"]';

/**
 * The control that holds focus, with the chips before and after its own, in order. A control
 * outside a chip has none.
 */
type Held = {
  readonly control: Element;
  readonly before: ReadonlyArray<Element>;
  readonly after: ReadonlyArray<Element>;
};

/**
 * Keeps focus in the bar when a removal takes away the control that holds it, as React Fuse's Root
 * does: to the first segment that takes focus of the first chip after the removed one that is
 * still there, which is the chip now in its place, else to the last segment of the last chip before
 * it, else to the Trigger. A removed Clear sends focus to the Trigger.
 *
 * The bar holds a control from its `focusin`, and reads the chips around it again after each
 * change to the bar while the control is there, so a chip the app removes first leaves the record
 * current. It lets the control go when focus moves to another element, or when the control is still
 * in the page once its `focusout` has run. When the control leaves the page, the bar uses its record
 * once, and moves focus only while nothing else holds it.
 *
 * @param row - The bar's row, which holds the Trigger, the chip strip and Clear.
 * @returns A function that stops watching.
 */
const watchFocus = (row: HTMLElement): (() => void) => {
  const view = row.ownerDocument.defaultView;
  if (view === null) return () => undefined;
  let held: Held | null = null;
  const hold = (control: Element): Held => {
    const chips = [...row.querySelectorAll(CHIP)];
    const chip = control.closest(CHIP);
    const index = chip === null ? -1 : chips.indexOf(chip);
    return index === -1
      ? { control, before: [], after: [] }
      : { control, before: chips.slice(0, index), after: chips.slice(index + 1) };
  };
  const remember = (event: FocusEvent): void => {
    const target = event.target;
    if (!isHTMLElement(target)) return;
    // An overlay drawn in the row, a top-layer popover, returns its own focus as it closes. A popover
    // around the bar, such as a Dialog's popup, is no overlay of the row's.
    const layer = target.closest("[popover]");
    if (layer === null || !row.contains(layer)) held = hold(target);
  };
  const release = (event: FocusEvent): void => {
    const control = event.target;
    // Focus moved to another element, in the bar or out of it.
    if (event.relatedTarget !== null) {
      if (held?.control === control) held = null;
      return;
    }
    view.queueMicrotask(() => {
      if (held?.control === control && held.control.isConnected) held = null;
    });
  };
  const restore = (): void => {
    if (held === null) return;
    if (held.control.isConnected) {
      held = hold(held.control);
      return;
    }
    const { before, after } = held;
    held = null;
    const active = activeElementFrom(row);
    if (active !== null && active !== row.ownerDocument.body) return;
    const present = (chip: Element) => row.contains(chip);
    const trigger = row.querySelector(TRIGGER);
    const fallback = isHTMLElement(trigger) ? trigger : null;
    const segments = (chip: Element | undefined) =>
      chip === undefined ? [] : [...chip.querySelectorAll(SEGMENT)].filter(isHTMLElement);
    const next = after.find(present);
    if (next !== undefined) {
      focusEdge(segments(next), "first", fallback);
      return;
    }
    focusEdge(segments(before.findLast(present)), "last", fallback);
  };
  const removals = new view.MutationObserver(restore);
  removals.observe(row, { childList: true, subtree: true });
  row.addEventListener("focusin", remember);
  row.addEventListener("focusout", release);
  return () => {
    removals.disconnect();
    row.removeEventListener("focusin", remember);
    row.removeEventListener("focusout", release);
  };
};

/** The bar row's focus keeper, as a headless part whose `root` is the row. */
export const BarFocusKeeper = mountPart(
  "FuseDataTableFilterBarFocusKeeper",
  elementMount("Fuse.DataTableFilter.KeepBarFocus", watchFocus)
);
