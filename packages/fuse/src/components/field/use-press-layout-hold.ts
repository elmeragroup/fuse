"use client";

import { createContext, use, useCallback, useEffect, useState } from "react";
import type { RefCallback } from "react";

import { PRESS_HOLD, PRESS_HOLD_SIZE } from "@elmeragroup/fuse-core/components/field/press-layout-hold-class";

import { activeElementFrom } from "../../internal/active-element";
import { containsAcrossShadowRoots, isNode } from "../../internal/dom-node";
import { isPressClick, leavesDocument, TAP_CLICK_WAIT_MS } from "../../internal/press-release";

// The hold starts at a pointerdown captured on the document, which runs before the mousedown that
// moves focus out of the field, and so before the blur whose validation can resize the field.

/** A mounted root, and what else counts as inside it, such as a popup it renders elsewhere. */
type Registration = {
  readonly root: HTMLElement;
  readonly alsoOwns: (node: Node) => boolean;
};

/**
 * A press outside a focused field root that holds the root's box. While `down`, only the press's
 * own pointer moves it on. Once `up`, it waits for its click until `timer` runs.
 */
type Hold = {
  readonly pointerId: number;
  readonly pointerType: string;
  /** The press's path, on which its click lands. */
  readonly path: ReadonlyArray<EventTarget>;
  /** The roots the press holds. */
  readonly held: ReadonlyArray<HTMLElement>;
  readonly phase:
    | { readonly _tag: "down" }
    | { readonly _tag: "up"; readonly timer: ReturnType<typeof setTimeout> };
  /** Removes the release listeners, which exist only while the hold does. */
  readonly listening: AbortController;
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
  hold.listening.abort();
  if (hold.phase._tag === "up") {
    clearTimeout(hold.phase.timer);
  }
  hold.held.forEach(unmarkHeld);
}

/** Ends `hold` after `wait`, unless another end comes first. */
function endAfter(watch: PressWatch, hold: Hold, wait: number): void {
  if (hold.phase._tag === "up") {
    clearTimeout(hold.phase.timer);
  }
  const timer = setTimeout(() => {
    if (watch.hold?.listening === hold.listening) endHold(watch);
  }, wait);
  watch.hold = { ...hold, phase: { _tag: "up", timer } };
}

/** Listens for the ends of `watch`'s new hold, until the hold ends. */
function listenForEnds(watch: PressWatch, document: Document, view: Window, signal: AbortSignal): void {
  const capture = { capture: true, signal };
  const end = () => endHold(watch);
  const current = (event: PointerEvent): Hold | null =>
    watch.hold?.pointerId === event.pointerId ? watch.hold : null;

  document.addEventListener(
    "pointerup",
    (event) => {
      const hold = current(event);
      // A mouse release sends its click in the same task as the pointerup. A touch sends its
      // compat mousedown, mouseup and click after the pointerup, later still in a browser that
      // waits out a double-tap, and iPad Safari defers an Apple Pencil tap's the same way, so a
      // touch or pen release waits for its click.
      if (hold?.phase._tag === "down") {
        endAfter(watch, hold, event.pointerType === "mouse" ? 0 : TAP_CLICK_WAIT_MS);
      }
    },
    capture
  );
  document.addEventListener(
    "pointercancel",
    (event) => {
      if (current(event) !== null) end();
    },
    capture
  );
  // A release in another document, such as an iframe the pointer moved into, never reaches this
  // one. The next move this document sees with the primary button up ends the hold then.
  document.addEventListener(
    "pointermove",
    (event) => {
      if (current(event)?.phase._tag === "down" && (event.buttons & 1) === 0) end();
    },
    capture
  );
  // A pointer that leaves the document while pressed may release there and stay there. Only a
  // pressed pointer counts, since a touch leaves the document right after its pointerup.
  document.addEventListener(
    "pointerout",
    (event) => {
      if (current(event)?.phase._tag === "down" && leavesDocument(event)) end();
    },
    capture
  );
  // The click ends the hold on the next task, so its own handlers and the form submission it
  // starts still see the held box.
  document.addEventListener(
    "click",
    (event) => {
      const hold = watch.hold;
      if (hold?.phase._tag === "up" && isPressClick(hold, event)) endAfter(watch, hold, 0);
    },
    capture
  );
  // A native drag of the pressed node never clicks, and Safari can start one without a
  // pointercancel.
  document.addEventListener("dragstart", end, capture);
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
  const pressed = watch.hold;
  if (pressed?.phase._tag === "down" && pressed.pointerId !== event.pointerId) {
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
  const listening = new AbortController();
  watch.hold = {
    pointerId: event.pointerId,
    pointerType: event.pointerType,
    path: event.composedPath(),
    held,
    phase: { _tag: "down" },
    listening,
  };
  listenForEnds(watch, document, view, listening.signal);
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

/** Registers `registration`'s root with its document's press detection, until the returned call. */
function watchPresses(registration: Registration): () => void {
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

const NOTHING_ELSE = (): boolean => false;

/**
 * The ref of a field root that holds its block size through a press outside it that would blur a
 * control inside it, until that press's click has run, so a message the blur shows or changes
 * cannot move the pressed control before the release. The root registers while it is attached.
 * Package-private. The root's recipe takes `pressLayoutHoldClass`.
 *
 * @param alsoOwns - Whether a node outside the root counts as inside it, such as a node in a
 *   popup the root portals elsewhere. A press there starts no hold, and focus there counts as
 *   focus in the root. Pass a stable function.
 * @returns The callback ref to merge onto the root element.
 */
export function usePressLayoutHold(
  alsoOwns: (node: Node) => boolean = NOTHING_ELSE
): RefCallback<HTMLElement> {
  return useCallback(
    (root: HTMLElement | null) => (root === null ? undefined : watchPresses({ root, alsoOwns })),
    [alsoOwns]
  );
}

/** Adds what else a held root owns until the returned call. */
type AddPressHoldOwner = (owns: (node: Node) => boolean) => () => void;

/** The nearest `Field.Root`'s `AddPressHoldOwner`, for a part inside it that portals a popup. */
export const PressHoldOwnerContext = createContext<AddPressHoldOwner | null>(null);

/** A press layout hold that the parts inside its root extend through `PressHoldOwnerContext`. */
export type ExtensiblePressLayoutHold = {
  /** The callback ref to merge onto the root element. */
  readonly ref: RefCallback<HTMLElement>;
  /** The value to provide through `PressHoldOwnerContext`. */
  readonly addOwner: AddPressHoldOwner;
};

/**
 * `usePressLayoutHold` for a root whose parts may render a popup elsewhere, such as a date
 * picker's calendar inside a `Field.Root`. Package-private.
 *
 * @returns The root's ref and the value its parts register their popups through.
 */
export function useExtensiblePressLayoutHold(): ExtensiblePressLayoutHold {
  const [owners] = useState(() => new Set<(node: Node) => boolean>());
  const alsoOwns = useCallback((node: Node) => [...owners].some((owns) => owns(node)), [owners]);
  const ref = usePressLayoutHold(alsoOwns);
  const addOwner = useCallback<AddPressHoldOwner>(
    (owns) => {
      owners.add(owns);
      return () => {
        owners.delete(owns);
      };
    },
    [owners]
  );
  return { ref, addOwner };
}

/**
 * Makes the nearest `Field.Root`'s press layout hold count `owns` as inside the root while the
 * calling part is mounted: a press there starts no hold, and focus there counts as focus in the
 * root. Outside a `Field.Root` it does nothing. Package-private.
 *
 * @param owns - Whether a node belongs to the part, such as a node in its portaled popup. Pass a
 *   stable function.
 */
export function usePressHoldOwner(owns: (node: Node) => boolean): void {
  const addOwner = use(PressHoldOwnerContext);
  useEffect(() => addOwner?.(owns), [addOwner, owns]);
}
