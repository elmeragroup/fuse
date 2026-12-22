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
 * The control whose overlay is open: the Trigger, or a chip's Value or Operator. The filter's state
 * opens one at a time. An expanded control the consumer draws elsewhere in the bar does not match.
 */
const OPENER = `${TRIGGER}[aria-expanded="true"], ${CHIP} [aria-expanded="true"]`;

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
 * current. While focus is in one of the bar's overlays, it holds the control whose overlay is open,
 * whether a press or the app opened it. It lets the control go when focus moves to another element,
 * or when the control is still in the page once focus has gone nowhere. When the control leaves the
 * page, the bar uses its record once, and moves focus only while nothing else holds it.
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
  // The add menu and the value popover stand beside the toolbar, in the box around all three.
  const box = row.closest('[role="toolbar"]')?.parentElement ?? row;
  // An overlay of the bar's, a top-layer popover, returns its own focus as it closes. A popover
  // around the bar, such as a Dialog's popup, is no overlay of the bar's.
  const inOverlay = (element: Element): boolean => {
    const layer = element.closest("[popover]");
    return layer !== null && box.contains(layer);
  };
  const remember = (event: FocusEvent): void => {
    const target = event.target;
    if (!isHTMLElement(target)) return;
    const control = inOverlay(target) ? row.querySelector(OPENER) : target;
    held = control === null ? null : hold(control);
  };
  const release = (event: FocusEvent): void => {
    // Focus moved to another element, whose `focusin` holds again in the bar or its overlays.
    if (event.relatedTarget !== null) {
      held = null;
      return;
    }
    const left = held;
    view.queueMicrotask(() => {
      if (held === left && left?.control.isConnected === true) held = null;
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
  box.addEventListener("focusin", remember);
  box.addEventListener("focusout", release);
  return () => {
    removals.disconnect();
    box.removeEventListener("focusin", remember);
    box.removeEventListener("focusout", release);
  };
};

/** The bar row's focus keeper, as a headless part whose `root` is the row. */
export const BarFocusKeeper = mountPart(
  "FuseDataTableFilterBarFocusKeeper",
  elementMount("Fuse.DataTableFilter.KeepBarFocus", watchFocus)
);
