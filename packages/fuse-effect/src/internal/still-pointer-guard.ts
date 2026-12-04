import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

/** The pointer events a list option takes for its hover highlight. */
const BOUNDARY_EVENTS = ["pointerenter", "pointerleave"] as const;

/**
 * Holds back the pointer boundary events that a list moving under a still pointer fires on its
 * options: the popup opening under the pointer, or the list scrolling under it. The browser fires
 * them at the position the last `pointermove` reported, or before any, while a real move fires them
 * at a new position before its `pointermove`. Effect UI delivers events from a capture listener on
 * the app's container, so this listens on the document in the capture phase, ahead of it.
 */
const holdStillPointer = (popup: HTMLElement) => {
  const document = popup.ownerDocument;
  let last: { readonly x: number; readonly y: number } | undefined;
  const moved = (event: PointerEvent) => {
    last = { x: event.clientX, y: event.clientY };
  };
  const boundary = (event: Event) => {
    if (!(event instanceof PointerEvent) || !(event.target instanceof Element)) return;
    if (!popup.contains(event.target) || event.target.getAttribute("role") !== "option") return;
    if (last === undefined || (last.x === event.clientX && last.y === event.clientY)) event.stopPropagation();
  };
  document.addEventListener("pointermove", moved, { capture: true });
  for (const type of BOUNDARY_EVENTS) document.addEventListener(type, boundary, { capture: true });
  return () => {
    document.removeEventListener("pointermove", moved, { capture: true });
    for (const type of BOUNDARY_EVENTS) document.removeEventListener(type, boundary, { capture: true });
  };
};

// A part's decoration builder has no element type, so the mount takes any node and guards only an
// HTML element, which a div always is in a browser host.
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
const GuardStillPointer = Mount.make("Fuse.GuardStillPointer", {}, (popup: unknown) =>
  popup instanceof HTMLElement
    ? Effect.acquireRelease(
        Effect.sync(() => holdStillPointer(popup)),
        (remove) => Effect.sync(remove)
      ).pipe(Effect.as(Component.noop))
    : Effect.succeed(Component.noop)
);

/**
 * The guard against a list's options taking the highlight from a pointer that has not moved, as a
 * headless part. The kit's select highlights the option a pointer enters. When the arrow keys
 * scroll the list under a still pointer, the browser fires `pointerenter` on the option that comes
 * under it, and the highlight jumps there from the one the keys reached. Base UI's select ignores
 * those, and so does `root`, on the popup. Its mount sits in a layer of its own, so the kit's parts
 * on the same builder keep their slots.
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
