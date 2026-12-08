import { activeElementFrom } from "@elmeragroup/fuse-core/dom/active-element";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { elementMount, mountPart } from "./element-mount";

/** The chip strip's chips and the controls focus can land on. */
const CHIP = '[data-slot="data-table-filter-chip"]';
const REMOVE = '[data-slot="data-table-filter-remove"]';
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
 * does: to the first chip after the removed one that is still there, which is the chip now in its
 * place, else the last chip before it, else the Trigger. A removed Clear sends focus to the
 * Trigger.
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
    if (isHTMLElement(event.target)) held = hold(event.target);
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
    const chip = after.find(present) ?? before.findLast(present);
    const target = chip?.querySelector(REMOVE) ?? row.querySelector(TRIGGER);
    if (isHTMLElement(target)) target.focus();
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

/**
 * Scrolls a control that keyboard focus reaches in the chip strip into view, as React Fuse's
 * `DataTableFilter.Chips` does, since `focus()` scrolls only a control that does not show in full.
 * The strip's scroll padding then keeps the control's focus ring clear of the faded ends. A focus
 * that a pointer press brings scrolls nothing, so the pressed control stays under the pointer.
 *
 * A press marks the strip from its pointerdown or mousedown until the first focus in the strip or
 * the next task. A mouse press brings its focus in the same task as its pointerdown, and a touch
 * tap's mousedown comes just before its focus, after the finger lifts.
 *
 * @param strip - The chip strip.
 * @returns A function that stops watching.
 */
export const revealKeyboardFocus = (strip: HTMLElement): (() => void) => {
  const view = strip.ownerDocument.defaultView;
  if (view === null) return () => undefined;
  // The latest press's mark. Each press's one-shot timeout drops only its own mark, so it needs no
  // clearing, and a later press keeps its mark.
  let pressed: object | null = null;
  const press = (): void => {
    const mark = {};
    pressed = mark;
    view.setTimeout(() => {
      if (pressed === mark) pressed = null;
    }, 0);
  };
  const reveal = (event: FocusEvent): void => {
    if (pressed !== null) {
      pressed = null;
      return;
    }
    if (isHTMLElement(event.target)) event.target.scrollIntoView({ block: "nearest", inline: "nearest" });
  };
  strip.addEventListener("pointerdown", press, true);
  strip.addEventListener("mousedown", press, true);
  strip.addEventListener("focusin", reveal);
  return () => {
    strip.removeEventListener("pointerdown", press, true);
    strip.removeEventListener("mousedown", press, true);
    strip.removeEventListener("focusin", reveal);
  };
};
