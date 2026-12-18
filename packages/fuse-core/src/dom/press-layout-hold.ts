/**
 * A field root's press layout hold, the DOM half every renderer shares (#1344): one capturing
 * pointerdown listener per document finds the focused roots a press outside them would blur, holds
 * their block size through the attribute and custom property `press-layout-hold-class.ts` names,
 * and lets go once the press's click has run. React Fuse's `usePressLayoutHold` and fuse-effect's
 * Field mount register a root here.
 */
import { PRESS_HOLD, PRESS_HOLD_SIZE } from "../components/field/press-layout-hold-class";
import { activeElementFrom } from "./active-element";
import { containsAcrossShadowRoots, isNode } from "./dom-node";
import type { TrackedPress } from "./press-release";
import { trackPress } from "./press-release";

// The hold starts at a pointerdown captured on the document, which runs before the mousedown that
// moves focus out of the field, and so before the blur whose validation can resize the field.

/** A mounted root, and what else counts as inside it, such as a popup it renders elsewhere. */
export type Registration = {
  readonly root: HTMLElement;
  readonly alsoOwns: (node: Node) => boolean;
};

/** A press outside a focused field root that holds the root's box until `press` ends. */
type Hold = {
  /** The roots the press holds. */
  readonly held: ReadonlyArray<HTMLElement>;
  readonly press: TrackedPress;
};

/** A document's press detection, with one pointerdown listener that every mounted root shares. */
type PressWatch = {
  readonly registrations: Set<Registration>;
  hold: Hold | null;
  readonly listening: AbortController;
};

const watches = new WeakMap<Document, PressWatch>();

/**
 * Whether `registration`'s root owns `node`: inside the root, across shadow roots, or in what the
 * root counts as its own.
 */
function owns(registration: Registration, node: Node): boolean {
  return containsAcrossShadowRoots(registration.root, node) || registration.alsoOwns(node);
}

/**
 * Marks `root` held at its used block size, which the rule in `press-layout-hold-class.ts` applies,
 * and returns whether it did. A root without a box of its own, such as one with `display:
 * contents`, has no size to hold. A root that already scrolls or clips its block axis keeps that
 * overflow.
 */
function markHeld(root: HTMLElement, view: Window): boolean {
  const style = view.getComputedStyle(root);
  if (!style.blockSize.endsWith("px")) {
    return false;
  }
  root.style.setProperty(PRESS_HOLD_SIZE, style.blockSize);
  root.setAttribute(PRESS_HOLD, style.overflowY === "visible" ? "clip" : "size");
  return true;
}

/** Removes exactly what `markHeld` wrote, so the root's own style stays as it stands. */
function unmarkHeld(root: HTMLElement): void {
  root.removeAttribute(PRESS_HOLD);
  root.style.removeProperty(PRESS_HOLD_SIZE);
}

/** Ends `watch`'s hold, if any, and removes what it wrote. */
function endHold(watch: PressWatch): void {
  const { hold } = watch;
  if (hold === null) {
    return;
  }
  watch.hold = null;
  hold.press.stop();
  hold.held.forEach(unmarkHeld);
}

/**
 * Ends `watch`'s hold when the page hides or the window loses focus while `press` lasts, which
 * `trackPress` does not watch for.
 */
function listenForPageEnds(watch: PressWatch, document: Document, view: Window, press: TrackedPress): void {
  const end = () => endHold(watch);
  const { signal } = press;
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.visibilityState === "hidden") end();
    },
    { signal }
  );
  view.addEventListener("pagehide", end, { signal });
  view.addEventListener("blur", end, { signal });
}

/** Starts a hold for a press outside every focused root in `watch`, or ends the current one. */
function onPointerDown(watch: PressWatch, document: Document, event: PointerEvent): void {
  // A synthetic press moves no focus, so no blur can resize a root.
  if (!event.isTrusted) {
    return;
  }
  if (watch.hold?.press.yieldsTo(event) === false) {
    return;
  }
  endHold(watch);
  const view = document.defaultView;
  const [target] = event.composedPath();
  if (event.button !== 0 || !event.isPrimary || view === null || target === undefined || !isNode(target)) {
    return;
  }
  // With nothing focused, no root can lose focus to the press.
  if (document.activeElement === null || document.activeElement === document.body) {
    return;
  }
  const held = [...watch.registrations].flatMap((registration) => {
    if (owns(registration, target)) {
      return [];
    }
    const focused = activeElementFrom(registration.root);
    return focused !== null && owns(registration, focused) && markHeld(registration.root, view)
      ? [registration.root]
      : [];
  });
  if (held.length === 0) {
    return;
  }
  // The press's listeners capture on the document. The press ends in the task after its click, so
  // the click's own handlers and the form submission it starts still see the held box, and at once
  // when it ends with no click.
  const press = trackPress(
    document,
    event,
    () => {
      if (watch.hold?.press === press) endHold(watch);
    },
    "at-once"
  );
  watch.hold = { held, press };
  listenForPageEnds(watch, document, view, press);
}

/**
 * Ends what `registration` left once the commit that detached it is over: its root's part of the
 * hold, unless the root registered again, and the document's press detection once no root is left.
 * A ref that changes identity detaches and attaches its element again in one commit, which keeps
 * the hold.
 */
function settleDetach(watch: PressWatch, document: Document, registration: Registration): void {
  const { root } = registration;
  if ([...watch.registrations].some((other) => other.root === root)) {
    return;
  }
  const { hold: current } = watch;
  if (current?.held.includes(root) === true) {
    unmarkHeld(root);
    const rest = current.held.filter((other) => other !== root);
    watch.hold = { ...current, held: rest };
    if (rest.length === 0) endHold(watch);
  }
  if (watch.registrations.size === 0 && watches.get(document) === watch) {
    endHold(watch);
    watch.listening.abort();
    watches.delete(document);
  }
}

/**
 * Registers `registration`'s root with its document's press detection, until the returned call:
 * the root holds its block size through a press outside it that would blur a control inside it,
 * until that press's click has run, so a message the blur shows or changes cannot move the pressed
 * control before the release. Each renderer calls it when the root attaches and calls the result
 * when it detaches. The root's recipe takes `pressLayoutHoldClass`.
 */
export function watchPresses(registration: Registration): () => void {
  const document = registration.root.ownerDocument;
  let watch = watches.get(document);
  if (watch === undefined) {
    const created: PressWatch = { registrations: new Set(), hold: null, listening: new AbortController() };
    document.addEventListener("pointerdown", (event) => onPointerDown(created, document, event), {
      capture: true,
      signal: created.listening.signal,
    });
    watches.set(document, created);
    watch = created;
  }
  const registered = watch;
  registered.registrations.add(registration);
  return () => {
    registered.registrations.delete(registration);
    queueMicrotask(() => settleDetach(registered, document, registration));
  };
}
