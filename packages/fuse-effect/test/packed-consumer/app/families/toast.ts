import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Command from "effect/ui/Command";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import {
  requestToast,
  Toast,
  Toaster,
  ToasterRelay,
  ToastProvider,
  withToast,
} from "@elmeragroup/fuse-effect/toast";

import type { PageFamily } from "../family";

const NoticePosterMessage = UiSchema.TaggedEnum({ Pressed: {}, PressedExport: {}, PressedDropLink: {} });

/** The export's link to the meters, which stays up until the page's "Drop link" button drops it. */
class ExportLink extends Context.Service<ExportLink, Deferred.Deferred<void>>()("packed/ExportLink") {
  static readonly layer = Layer.effect(ExportLink, Deferred.make<void>());
}

/**
 * An export that waits for the link to drop, then fails as offline, with its toasts posted through
 * the page's `Toaster`: a loading toast while it waits, then the error toast in its place.
 */
class ExportReadings extends Command.Service<ExportReadings>()("packed/ExportReadings", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const toaster = yield* Toaster;
      const link = yield* ExportLink;
      return () =>
        Deferred.await(link).pipe(
          Effect.andThen(Effect.fail("offline")),
          withToast({
            loading: { title: "Eksporterer" },
            success: { title: "Eksportert" },
            error: (reason) => ({ title: "Eksport feilet", description: reason }),
          }),
          Effect.provideService(Toaster, toaster),
          Effect.ignore
        );
    })
  );
}

/** Drops the export's link, so a running export fails. */
class DropExportLink extends Command.Service<DropExportLink>()("packed/DropExportLink", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const link = yield* ExportLink;
      return () => Deferred.succeed(link, undefined).pipe(Effect.asVoid);
    })
  );
}

/** Buttons inside the toast provider's view: one posts a toast to it, one runs the export. */
const NoticePoster = Html.component({
  name: "NoticePoster",
  model: Schema.Struct({}),
  message: NoticePosterMessage,
}).make({
  init: () => ({}),
  update: {
    Pressed: ($) =>
      $.send(ToastProvider, requestToast({ id: "reading", title: "Reading saved", type: "success" })),
    PressedExport: ($) => $.run(ExportReadings.make()),
    PressedDropLink: ($) => $.run(DropExportLink.make()),
  },
  view: (h) =>
    h.div.children(
      h.button.attr("type", "button").on("click", NoticePosterMessage.Pressed()).children("Post notice"),
      h.button
        .attr("type", "button")
        .on("click", NoticePosterMessage.PressedExport())
        .children("Export readings"),
      h.button.attr("type", "button").on("click", NoticePosterMessage.PressedDropLink()).children("Drop link")
    ),
});

const ToastsMessage = UiSchema.TaggedEnum({ UndidNotice: { id: Schema.String } });

/** A Toast viewport with the buttons that post to it, and the last toast its action undid. */
const Toasts = Html.component({
  name: "PackedToast",
  model: Schema.Struct({ undone: Schema.String }),
  message: ToastsMessage,
}).make({
  init: () => ({ undone: "" }),
  update: {
    UndidNotice: ($, { id }) => $.evolve({ undone: () => id }),
  },
  view: (h, model) =>
    h.div.children(
      // A transformed, clipping ancestor for the toasts, whose viewport sits in the top layer at the
      // viewport's corner.
      h.div
        .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 30px")
        .children(
          Toast(h, {
            key: "notices",
            props: { timeout: 0 },
            view: (toasts) =>
              h.div.children(
                ToasterRelay(h, {}),
                NoticePoster(h, {}),
                toasts.viewport(h.div).children(
                  ...toasts.toasts.map((toast) =>
                    toasts.toast(toast, {
                      action: (button) =>
                        button
                          .on("click", () => ToastsMessage.UndidNotice({ id: toast.id }))
                          .children("Angre"),
                    })
                  )
                )
              ),
          })
        ),
      h.output.attr("aria-label", "Undone notice").children(model.undone)
    ),
});

/** The toasts with the toaster and the export's services. */
const ProvidedToasts = Component.provide(
  Toasts,
  Layer.provideMerge(
    Layer.mergeAll(ExportReadings.layer, DropExportLink.layer),
    Layer.mergeAll(Toaster.layer, ExportLink.layer)
  )
);

/** The part after the navigation. */
export const family: PageFamily = { order: 90, view: (h) => ProvidedToasts(h, {}) };
