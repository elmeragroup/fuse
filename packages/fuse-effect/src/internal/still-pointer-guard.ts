import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

/** The pointer events a row or trigger takes for its hover highlight or its hover opening. */
const BOUNDARY_EVENTS = ["pointerenter", "pointerleave"] as const;

/**
 * What takes the highlight or opens on hover: a list's options, a menu's items, and the triggers of
 * a navigation menu, the kit's and the inline one's.
 */
const HOVERED = [
  '[role="option"]',
  '[role="menuitem"]',
  '[role="menuitemcheckbox"]',
  '[role="menuitemradio"]',
  "[data-navigation-menu-trigger]",
  "[data-navigation-inline-trigger]",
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

/** What takes the highlight on a move: a list's options and a menu's items, not a trigger. */
const ROWS = [
  '[role="option"]',
  '[role="menuitem"]',
  '[role="menuitemcheckbox"]',
  '[role="menuitemradio"]',
].join(", ");

/** What the guard knows of one pointer. */
type PointerState = {
  /** Where its last `pointermove` was, or nothing before its first. */
  last: { readonly x: number; readonly y: number } | undefined;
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
 * delivers events from a capture listener on the app's container, so this listens on the document
 * in the capture phase, ahead of it.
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
 * pointer. The guard keeps its state per pointer, so a touch leaves the mouse's alone. A cancel
 * forgets where the pointer was and what it held back.
 */
const holdStillPointer = (root: HTMLElement) => {
  const document = root.ownerDocument;
  const pointers = new Map<number, PointerState>();
  const stateOf = (pointerId: number): PointerState => {
    const known = pointers.get(pointerId);
    if (known !== undefined) return known;
    const state: PointerState = {
      last: undefined,
      held: undefined,
      entered: new WeakSet(),
      lost: new WeakSet(),
    };
    pointers.set(pointerId, state);
    return state;
  };
  const owned = (target: EventTarget | null): Element | null => {
    if (!isElement(target)) return null;
    const hovered = target.closest(HOVERED);
    return hovered !== null && ownerOf(hovered) === root ? hovered : null;
  };
  const moved = (event: PointerEvent) => {
    const state = stateOf(event.pointerId);
    // WebKit sends moves of zero distance from a resting pointer, which Base UI skips too.
    const still =
      (event.movementX === 0 && event.movementY === 0) ||
      (state.last !== undefined && state.last.x === event.clientX && state.last.y === event.clientY);
    state.last = { x: event.clientX, y: event.clientY };
    if (still) return;
    const hovered = owned(event.target);
    if (hovered === null) return;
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
    if (!isPointerEvent(event, document) || !event.isTrusted || !isElement(event.target)) return;
    // A boundary event goes to each element the pointer enters or leaves, so only the row itself counts.
    if (!event.target.matches(HOVERED) || owned(event.target) !== event.target) return;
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
  document.addEventListener("pointermove", moved, { capture: true });
  document.addEventListener("pointercancel", cancelled, { capture: true });
  for (const type of BOUNDARY_EVENTS) document.addEventListener(type, boundary, { capture: true });
  return () => {
    guarded.delete(root);
    highlights.disconnect();
    document.removeEventListener("pointermove", moved, { capture: true });
    document.removeEventListener("pointercancel", cancelled, { capture: true });
    for (const type of BOUNDARY_EVENTS) document.removeEventListener(type, boundary, { capture: true });
  };
};

// A part's decoration builder has no element type, so the mount takes any node and guards only an
// HTML element, which a div always is in a browser host.
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
const GuardStillPointer = Mount.make("Fuse.GuardStillPointer", {}, (root: unknown) =>
  isHTMLElement(root)
    ? Effect.acquireRelease(
        Effect.sync(() => holdStillPointer(root)),
        (remove) => Effect.sync(remove)
      ).pipe(Effect.as(Component.noop))
    : Effect.succeed(Component.noop)
);

/**
 * The guard against rows taking the highlight, and triggers opening, from a pointer that has not
 * moved, as a headless part. The kit's lists and menus highlight the row a pointer enters, and its
 * navigation menu opens the trigger a pointer enters. When a part is drawn, opens or scrolls under
 * a still pointer, the browser fires `pointerenter` on whatever comes under it, and the highlight
 * jumps there from the row the keys or `autoHighlight` chose, or a panel opens. Base UI ignores
 * those, and so does `root`, on the list, popup or navigation root it guards, until the pointer
 * moves over the row or trigger. A guard inside another, a submenu's, owns the rows inside it. Its
 * mount sits in a layer of its own, so the kit's parts on the same builder keep their slots.
 */
export const StillPointerGuard = Html.component({
  name: "FuseStillPointerGuard",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({ root: p.part((b) => b.onMount(GuardStillPointer())) }),
});
import { isElement, isHTMLElement, isPointerEvent } from "@elmeragroup/fuse-core/dom/dom-node";
