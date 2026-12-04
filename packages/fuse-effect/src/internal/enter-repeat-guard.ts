import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

/** Cancels the default action of an auto-repeated Enter, so a held key cannot press a button. */
const cancelRepeatedEnter = (event: KeyboardEvent): void => {
  if (event.key === "Enter" && event.repeat) event.preventDefault();
};

/**
 * Listens in the capture phase on the element while it is in the page, so a control inside that
 * handles the keydown itself cannot skip the guard.
 */
// A part's decoration builder has no element type, so the mount takes any node and guards only an
// HTML element, which a popup always is in a browser host.
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
const GuardRepeatedEnter = Mount.make("Fuse.AlertDialog.GuardRepeatedEnter", {}, (root: unknown) =>
  root instanceof HTMLElement
    ? Effect.acquireRelease(
        Effect.sync(() => {
          root.addEventListener("keydown", cancelRepeatedEnter, { capture: true });
          return root;
        }),
        (guarded) =>
          Effect.sync(() => {
            guarded.removeEventListener("keydown", cancelRepeatedEnter, { capture: true });
          })
      ).pipe(Effect.as(Component.noop))
    : Effect.succeed(Component.noop)
);

/**
 * The guard against a held Enter as a headless part, as the kit draws its own behavior. The Enter
 * that submits a form often opens a confirmation while the key is still down, and focus moves to
 * one of its buttons. A native button activates on each auto-repeat keydown, so the held key would
 * answer the confirmation. `root` cancels the default of each repeat inside the element it marks,
 * and a fresh press still activates. Its mount sits in a layer of its own, so a consumer's or the
 * kit's `onMount` on the same builder keeps its slot and both run.
 */
export const EnterRepeatGuard = Html.component({
  name: "FuseEnterRepeatGuard",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({ root: p.part((b) => b.onMount(GuardRepeatedEnter())) }),
});
