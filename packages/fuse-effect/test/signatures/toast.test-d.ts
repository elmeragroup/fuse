import type * as Effect from "effect/Effect";
import type * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { requestToast, requestToastUpdate, Toast, ToastProvider, withToast } from "../../src/toast";
import type { Toaster } from "../../src/toast";
import type { Exactly } from "./same-signature";

// A component that sends to the kit's `ToastProvider` compiles inside Fuse's `Toast` view, which
// draws that provider, and not outside it, as inside and outside the kit's own provider.
const SenderMessage = UiSchema.TaggedEnum({ Pressed: {} });
const Sender = Html.component({ name: "Sender", model: Schema.Struct({}), message: SenderMessage }).make({
  init: () => ({}),
  update: {
    Pressed: ($) =>
      $.send(ToastProvider, requestToast({ id: "saved", title: "Saved", type: "success" })).send(
        ToastProvider,
        requestToastUpdate("saved", { description: "Stored." })
      ),
  },
  view: (hs) => hs.button.on("click", SenderMessage.Pressed()),
});
const Inside = Html.component({ name: "Inside", model: Schema.Struct({}), message: Schema.Never }).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (hi) => Toast(hi, { view: (toast) => hi.div.children(Sender(hi, {}), toast.viewport(hi.div)) }),
});
const Outside = Html.component({ name: "Outside", model: Schema.Struct({}), message: Schema.Never }).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (ho) => ho.div.children(Sender(ho, {})),
});
declare const container: HTMLElement;
BrowserHost.mount(Inside, {}, container) satisfies Layer.Layer<never>;
// The sender needs a ToastProvider above it, so the app's layer requires one.
// @ts-expect-error -- the layer's missing context is the error this case expects.
// @effect-diagnostics-next-line missingLayerContext:off -- the case expects this layer's missing context.
BrowserHost.mount(Outside, {}, container) satisfies Layer.Layer<never>;

// Fuse's helpers take React Fuse's statuses, where the kit's `type` takes any string.
// @ts-expect-error -- "sync" is not a toast status.
requestToast({ id: "synced", type: "sync" });

// `withToast` keeps the effect's value and error and adds the Toaster to its requirements, called
// with the effect and piped, where the state functions read the value and the error.
declare const saving: Effect.Effect<number, "offline" | "full", "Store">;
type Saved = Effect.Effect<number, "offline" | "full", "Store" | Toaster>;
const savingWithToast = withToast(saving, {
  success: (count) => `${count.toFixed(0)} saved`,
  error: (reason) => (reason === "offline" ? "Offline" : "Failed"),
});
const pipedWithToast = saving.pipe(
  withToast({
    success: (count) => `${count.toFixed(0)} saved`,
    error: (reason) => (reason === "offline" ? "Offline" : "Failed"),
  })
);
export const withToastKeepsTypes: [
  Exactly<typeof savingWithToast, Saved>,
  Exactly<typeof pipedWithToast, Saved>,
] = [true, true];
