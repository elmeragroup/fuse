import { elementMount, mountPart } from "./element-mount";

/** The pointer events a row, day or trigger takes for its hover highlight or its hover opening. */
const BOUNDARY_EVENTS = ["pointerenter", "pointerleave"] as const;

/** The combobox kit watches pointer movement on its list in either layout. */
const LIST = '[role="listbox"], [role="grid"]';

/** What takes the highlight on a move: a list's options and a menu's items, not a trigger. */
const ROWS = [
  '[role="option"]',
  '[role="gridcell"][data-combobox-item]',
  '[role="menuitem"]',
  '[role="menuitemcheckbox"]',
  '[role="menuitemradio"]',
].join(", ");

/**
 * What takes the highlight or opens on hover: the rows, the triggers of a navigation menu, the
 * kit's and the inline one's, and a range calendar's days, which take the end of a range in progress.
 */
const HOVERED = [
  ROWS,
  "[data-navigation-menu-trigger]",
  "[data-navigation-inline-trigger]",
  '[data-slot="calendar-day-button"]',
].join(", ");

/** The elements a guard is mounted on, so a guard inside another one, a submenu's, owns its rows. */
const guarded = new WeakSet<Element>();

/** The guarded element nearest `target`, itself included. */
const ownerOf = (target: Element): Element | null => {
  let node: Element | null = target;
  while (node !== null && !guarded.has(node)) node = node.parentElement;
  return node;
};

/** A row's key: its id, which a virtual list keeps on the node it draws again, or the node itself. */
const keyOf = (element: Element): string | Element => (element.id === "" ? element : element.id);

/** What the guard knows of one pointer. */
type PointerState = {
  /** Where its last `pointermove` was, or nothing before its first. */
  last: { readonly x: number; readonly y: number } | undefined;
  /** Where the pointer just crossed into a list, before the move that may follow. */
  entry: { readonly x: number; readonly y: number } | undefined;
  /** The row or trigger whose `pointerenter` it held back, by key. */
  held: string | Element | undefined;
  /** The rows and triggers whose `pointerenter` reached the app. */
  readonly entered: WeakSet<Element>;
  /** The entered rows that lost the highlight since the app last heard their `pointerenter`. */
  readonly lost: WeakSet<Element>;
};

/**
 * Holds back the pointer boundary events that a still pointer fires on the rows and triggers of a
 * part drawn or moved under it: a popup opening under the pointer, a list scrolling under it, or a
 * page drawn under it. The browser fires them at the position the last `pointermove` reported, or
 * before any, while a real move fires them at a new position before its `pointermove`. Effect UI
 * delivers events from a capture listener on the app's container, so this listens in the capture
 * phase ahead of it, on the guarded part's own tree, its document or the shadow root it sits in.
 * A boundary event does not leave a shadow root. A move inside a closed shadow root reaches the
 * document with a path that stops at the host, so the tree's own listener finds the row. The
 * document's listener hears every move, so the guard knows where the pointer was when it enters the
 * part's tree from outside it.
 *
 * Base UI highlights an option or a menu item on `mousemove`, and a navigation menu's trigger it
 * rests on opens on the first move, so a move inside the row or trigger a still pointer rests on
 * acts on it. The first move over one whose `pointerenter` was held back sends that event again,
 * so the kit's hover handler hears it then. The first move over an entered row after it lost the
 * highlight, to the keys for example, sends it again too, so the row takes the highlight back. A
 * held row is known by its id, since a virtual list draws a new node for an option that scrolls
 * back into its window.
 *
 * A `pointerleave` from a row or trigger whose `pointerenter` the app heard always goes through, so
 * the kit's hover state and its hover delay end when a layout shift moves the trigger away from the
 * pointer. The guard keeps its state per pointer. It leaves a touch alone and keeps nothing of it,
 * as the kit's hover handlers skip a touch, which enters and leaves with each tap. A cancel forgets
 * where the pointer was and what it held back.
 */
const holdStillPointer = (root: HTMLElement) => {
  const document = root.ownerDocument;
  const rootNode = root.getRootNode();
  const tree = isFocusRoot(rootNode) ? rootNode : document;
  const pointers = new Map<number, PointerState>();
  const stateOf = (pointerId: number): PointerState => {
    const known = pointers.get(pointerId);
    if (known !== undefined) return known;
    const state: PointerState = {
      last: undefined,
      entry: undefined,
      held: undefined,
      entered: new WeakSet<Element>(),
      lost: new WeakSet<Element>(),
    };
    pointers.set(pointerId, state);
    return state;
  };
  // The moves still to act on, each judged once where it is first heard: a move in a shadow root
  // reaches the document's listener first and the tree's after it.
  const moving = new WeakMap<Event, boolean>();
  const moved = (event: Event) => {
    if (!isPointerEvent(event, document) || event.pointerType === "touch") return;
    const state = stateOf(event.pointerId);
    let pending = moving.get(event);
    if (pending === undefined) {
      // WebKit sends moves of zero distance from a resting pointer, which Base UI skips too.
      const still =
        (event.movementX === 0 && event.movementY === 0) ||
        (state.last !== undefined && state.last.x === event.clientX && state.last.y === event.clientY);
      state.last = { x: event.clientX, y: event.clientY };
      pending = !still;
      moving.set(event, pending);
    }
    if (!pending) return;
    // The path seen from where the listener sits names the row, unless a closed shadow root keeps it
    // from the document; the tree's listener then names it.
    const hovered = event
      .composedPath()
      .find((target): target is Element => isElement(target) && target.matches(HOVERED));
    if (hovered === undefined || ownerOf(hovered) !== root) return;
    moving.set(event, false);
    // Effect UI 4.2.1's combobox watches moves relative to the list's pointerover. A move
    // straight onto a row sends both events at the same point. Give only the list the previous
    // position before the real move reaches it, so that first move counts too.
    const entry = state.entry;
    state.entry = undefined;
    if (
      entry?.x === event.clientX &&
      entry.y === event.clientY &&
      hovered.hasAttribute("data-combobox-item")
    ) {
      hovered.closest(LIST)?.dispatchEvent(
        new PointerEvent("pointerover", {
          pointerId: event.pointerId,
          pointerType: event.pointerType,
          isPrimary: event.isPrimary,
          clientX: event.clientX - event.movementX,
          clientY: event.clientY - event.movementY,
        })
      );
    }
    const wasHeld = state.held !== undefined && keyOf(hovered) === state.held;
    const lostHighlight =
      state.lost.has(hovered) && hovered.matches(ROWS) && !hovered.hasAttribute("data-highlighted");
    if (!wasHeld && !lostHighlight) return;
    if (wasHeld) state.held = undefined;
    state.lost.delete(hovered);
    state.entered.add(hovered);
    hovered.dispatchEvent(
      new PointerEvent("pointerenter", {
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        isPrimary: event.isPrimary,
        clientX: event.clientX,
        clientY: event.clientY,
      })
    );
  };
  const boundary = (event: Event) => {
    if (!isPointerEvent(event, document) || !event.isTrusted || event.pointerType === "touch") return;
    if (!isElement(event.target)) return;
    if (event.target.matches(LIST) && ownerOf(event.target) === root) {
      stateOf(event.pointerId).entry =
        event.type === "pointerenter" ? { x: event.clientX, y: event.clientY } : undefined;
      return;
    }
    // A boundary event reaches each element the pointer enters or leaves. Only the row itself counts.
    if (!event.target.matches(HOVERED) || ownerOf(event.target) !== root) return;
    const state = stateOf(event.pointerId);
    const key = keyOf(event.target);
    if (event.type === "pointerleave") {
      if (state.held === key) state.held = undefined;
      // The app heard this row's enter, so it hears the leave that ends it.
      if (state.entered.delete(event.target)) {
        state.lost.delete(event.target);
        return;
      }
    } else state.held = undefined;
    if (state.last === undefined || (state.last.x === event.clientX && state.last.y === event.clientY)) {
      event.stopPropagation();
      if (event.type === "pointerenter") state.held = key;
    } else if (event.type === "pointerenter") state.entered.add(event.target);
  };
  // The browser sends `pointerout` and `pointerleave` after a cancel, so the rows whose enter the
  // app heard stay known and their leaves go through. The rest of the pointer is forgotten.
  const cancelled = (event: PointerEvent) => {
    const state = pointers.get(event.pointerId);
    if (state === undefined) return;
    state.last = undefined;
    state.entry = undefined;
    state.held = undefined;
  };
  // A row loses the highlight when the kit takes its `data-highlighted` away.
  const highlights = new MutationObserver((records) => {
    for (const record of records) {
      const row = record.target;
      if (!isElement(row) || record.oldValue === null || row.hasAttribute("data-highlighted")) continue;
      for (const state of pointers.values()) if (state.entered.has(row)) state.lost.add(row);
    }
  });
  highlights.observe(root, {
    subtree: true,
    attributes: true,
    attributeFilter: ["data-highlighted"],
    attributeOldValue: true,
  });
  guarded.add(root);
  const moves = tree === document ? [document] : [document, tree];
  for (const target of moves) target.addEventListener("pointermove", moved, { capture: true });
  document.addEventListener("pointercancel", cancelled, { capture: true });
  for (const type of BOUNDARY_EVENTS) tree.addEventListener(type, boundary, { capture: true });
  return () => {
    guarded.delete(root);
    highlights.disconnect();
    for (const target of moves) target.removeEventListener("pointermove", moved, { capture: true });
    document.removeEventListener("pointercancel", cancelled, { capture: true });
    for (const type of BOUNDARY_EVENTS) tree.removeEventListener(type, boundary, { capture: true });
  };
};

const GuardStillPointer = elementMount("Fuse.GuardStillPointer", holdStillPointer);

/**
 * The guard against rows taking the highlight, and triggers opening, from a pointer that has not
 * moved, as a headless part. The kit's lists and menus highlight the row a pointer enters, and its
 * navigation menu opens the trigger a pointer enters. Its range calendar moves the end of a range in
 * progress to the day a pointer enters. When a part is drawn, opens or scrolls under a still
 * pointer, the browser fires `pointerenter` on whatever comes under it. The highlight or the range's
 * end then jumps there from the row or day the keys or `autoHighlight` chose, or a panel opens.
 * Base UI ignores those, and so does `root`, on the list, popup, calendar or navigation root it
 * guards, until the pointer moves over the row, day or trigger. A guard inside another, a submenu's,
 * owns the rows inside it. Its mount sits in a layer of its own, so the kit's parts on the same
 * builder keep their slots.
 */
export const StillPointerGuard = mountPart("FuseStillPointerGuard", GuardStillPointer);
import { isElement, isFocusRoot, isPointerEvent } from "@elmeragroup/fuse-core/dom/dom-node";
