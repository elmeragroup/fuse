import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

/** Cancels the default action of an auto-repeated Enter, so a held key cannot press a button. */
const cancelRepeatedEnter = (event: KeyboardEvent): void => {
  if (event.key === "Enter" && event.repeat) event.preventDefault();
};

/**
 * Listens in the capture phase on the element while it is in the page, so a control inside that
 * handles the keydown itself cannot skip the guard. ConfirmButton puts it on its button as the
 * element's own mount, since it returns the button's builder rather than a component.
 */
// A part's decoration builder has no element type, so the mount takes any node and guards only an
// HTML element, which a popup or a button always is in a browser host. A stream mount holds its own
// scope, so an element outside a component, such as ConfirmButton's, takes it without a Scope.
export const GuardRepeatedEnter = Mount.makeStream(
  "Fuse.AlertDialog.GuardRepeatedEnter",
  {},
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (root: unknown) =>
    isHTMLElement(root)
      ? Stream.callback<never>(() =>
          Effect.acquireRelease(
            Effect.sync(() => root.addEventListener("keydown", cancelRepeatedEnter, { capture: true })),
            () =>
              Effect.sync(() => root.removeEventListener("keydown", cancelRepeatedEnter, { capture: true }))
          )
        )
      : Stream.empty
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
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";
