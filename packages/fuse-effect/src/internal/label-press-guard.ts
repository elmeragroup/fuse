/**
 * The elements with an activation behavior of their own, or interactive content a label leaves
 * alone. A click inside one of them is that element's, not the label's.
 */
const OWN_ACTIVATION = "a[href], area[href], button, input, select, textarea, label, summary";

/** Whether `event` is a click that `label` would take as its own activation. */
const activatesLabel = (event: MouseEvent, label: HTMLLabelElement) => {
  const target = event.target;
  return isElement(target) && target.closest(OWN_ACTIVATION) === label;
};

/**
 * Cancels a click inside `root` that no element of its own takes, so the label around it does not
 * press its control.
 */
const keepFromLabel = (root: HTMLElement) => (event: MouseEvent) => {
  const target = event.target;
  if (!isElement(target)) return;
  const owner = target.closest(OWN_ACTIVATION);
  if (owner === null || !root.contains(owner)) event.preventDefault();
};

/**
 * Cancels the click a press makes when it starts on one side of `root`'s edge and ends on the
 * other. The browser sends that click to the press's and the release's common ancestor, outside
 * `root`, so `keepFromLabel` never sees it. A select's press on its trigger, released on the option
 * its popup opened under the pointer, makes one.
 *
 * It tracks one pointer gesture, from its press to its click, and forgets it on the click, on a
 * canceled pointer and on a drag, so a later click from the keyboard, which has no gesture, keeps
 * its default. It cancels only a click that would activate `label`: a link or a button the click
 * lands on keeps it. A press made before `root` was drawn, such as the one that opened its popup,
 * counts as outside.
 */
const keepCrossingPressFromLabel = (root: HTMLElement, label: HTMLLabelElement) => {
  let pressed: EventTarget | null = null;
  let released: EventTarget | null = null;
  let tracking = false;
  const inside = (target: EventTarget | null) => isNode(target) && root.contains(target);
  const forget = () => {
    pressed = null;
    released = null;
    tracking = false;
  };
  return {
    down: (event: MouseEvent) => {
      pressed = event.target;
      released = null;
      tracking = false;
    },
    up: (event: MouseEvent) => {
      released = event.target;
      tracking = true;
    },
    forget,
    click: (event: MouseEvent) => {
      const crossed = tracking && inside(pressed) !== inside(released);
      forget();
      // A click from the keyboard or from script has no press, whatever came before it.
      if (!crossed || event.detail === 0 || inside(event.target)) return;
      if (activatesLabel(event, label)) event.preventDefault();
    },
  };
};

/**
 * Guards the label `root` sits in against the clicks a press inside `root` makes, and returns what
 * removes the guard. A root outside any label gets no listener at all.
 *
 * @param root - The element whose presses the label must not take, such as an overlay's positioner.
 * @returns The function that removes the listeners, or `undefined` when `root` is in no label.
 */
export const guardLabelPress = (root: HTMLElement): (() => void) | undefined => {
  const label = root.closest("label");
  if (label === null) return undefined;
  const document = root.ownerDocument;
  const own = keepFromLabel(root);
  const crossing = keepCrossingPressFromLabel(root, label);
  const listeners = [
    ["mousedown", crossing.down],
    ["mouseup", crossing.up],
    ["click", crossing.click],
    ["pointercancel", crossing.forget],
    ["dragstart", crossing.forget],
  ] as const;
  root.addEventListener("click", own, { capture: true });
  for (const [type, listener] of listeners) document.addEventListener(type, listener, { capture: true });
  return () => {
    root.removeEventListener("click", own, { capture: true });
    for (const [type, listener] of listeners) document.removeEventListener(type, listener, { capture: true });
  };
};
import { isElement, isNode } from "@elmeragroup/fuse-core/dom/dom-node";
