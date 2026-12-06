// The toasts.
// Parity, looks and the other parity suites mount these fixtures from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Toast, ToastProvider } from "@elmeragroup/fuse-effect/toast";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/**
 * The toasts both toast fixtures post, oldest first: a success toast, then an error toast with an
 * action, high priority in both renderers, so the front one is an `alertdialog`.
 */
export const TOAST_STACK = [
  { id: "saved", title: "Changes saved", description: "Your meter readings are stored.", type: "success" },
  {
    id: "failed",
    title: "Sync failed",
    description: "Try again in a minute.",
    type: "error",
    priority: "high",
  },
] as const;

/** The label of the action the front toast draws. */
export const TOAST_ACTION = "Retry";

const ToastPosterMessage = UiSchema.TaggedEnum({ Pressed: {} });

/** A "Post" button inside the provider's view that adds `TOAST_STACK`, oldest first. */
const ToastPoster = Html.component({
  name: "ToastPoster",
  model: Schema.Struct({}),
  message: ToastPosterMessage,
}).make({
  init: () => ({}),
  update: {
    Pressed: ($) =>
      $.send(ToastProvider, { _tag: "RequestedAdd", toast: TOAST_STACK[0] }).send(ToastProvider, {
        _tag: "RequestedAdd",
        toast: TOAST_STACK[1],
      }),
  },
  view: (h) => h.button.attr("type", "button").on("click", ToastPosterMessage.Pressed()).children("Post"),
});

/** Fuse's toasts, kept until closed, with the poster and the built-in toast. */
const ToastFixture = Html.component({
  name: "ToastFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Toast(h, {
      props: { timeout: 0 },
      locale: "en-US",
      view: (toasts) =>
        h.div.children(
          ToastPoster(h, {}),
          toasts.viewport(h.div).children(
            ...toasts.toasts.map((toast) =>
              toasts.toast(toast, {
                action: toast.id === "failed" ? (button) => button.children(TOAST_ACTION) : undefined,
              })
            )
          )
        ),
    }),
});

/**
 * Mounts Fuse's toasts with a "Post" button that adds `TOAST_STACK`.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountToast = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(ToastFixture, {}, container, { key }), parent);
