import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { AlertDialog } from "@elmeragroup/fuse-effect/alert-dialog";
import { Dialog } from "@elmeragroup/fuse-effect/dialog";

import type { PageFamily } from "../family";

const DialogsMessage = UiSchema.TaggedEnum({
  RequestedTerms: { open: Schema.Boolean },
  RequestedNotice: { open: Schema.Boolean },
  RequestedConfirm: { open: Schema.Boolean },
  Discarded: {},
});

/** Two Dialogs and an AlertDialog, with how many drafts the AlertDialog discarded. */
const Dialogs = Html.component({
  name: "PackedDialogs",
  model: Schema.Struct({
    terms: Schema.Boolean,
    notice: Schema.Boolean,
    confirm: Schema.Boolean,
    discards: Schema.Finite,
  }),
  message: DialogsMessage,
}).make({
  init: () => ({ terms: false, notice: false, confirm: false, discards: 0 }),
  update: {
    RequestedTerms: ($, { open }) => $.evolve({ terms: open }),
    RequestedNotice: ($, { open }) => $.evolve({ notice: open }),
    RequestedConfirm: ($, { open }) => $.evolve({ confirm: open }),
    Discarded: ($) => $.evolve({ discards: (count) => count + 1 }),
  },
  view: (h, model) =>
    h.div.children(
      // A transformed, clipping ancestor: a popup drawn in place would be confined to it.
      h.div
        .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 60px")
        .children(
          Dialog(h, {
            key: "terms",
            props: { open: model.terms },
            onEmit: {
              RequestedOpen: () => DialogsMessage.RequestedTerms({ open: true }),
              RequestedClose: () => DialogsMessage.RequestedTerms({ open: false }),
              Settled: () => undefined,
            },
            view: (dialog) =>
              h.div.children(
                dialog.trigger(h.button).children("Open terms"),
                dialog.content(
                  {},
                  dialog
                    .header(h.div)
                    .children(
                      dialog.title(h.h2).children("Contract terms"),
                      dialog.description(h.p).children("Read before you sign.")
                    )
                )
              ),
          }),
          Dialog(h, {
            key: "notice",
            props: { open: model.notice },
            onEmit: {
              RequestedOpen: () => DialogsMessage.RequestedNotice({ open: true }),
              RequestedClose: () => DialogsMessage.RequestedNotice({ open: false }),
              Settled: () => undefined,
            },
            view: (dialog) =>
              h.div.children(
                dialog.trigger(h.button).children("Open notice"),
                dialog.content(
                  { closeLabel: "Avslutt" },
                  dialog.header(h.div).children(dialog.title(h.h2).children("Notice"))
                )
              ),
          }),
          AlertDialog(h, {
            key: "confirm",
            props: { open: model.confirm },
            onEmit: {
              RequestedOpen: () => DialogsMessage.RequestedConfirm({ open: true }),
              RequestedClose: () => DialogsMessage.RequestedConfirm({ open: false }),
              Settled: () => undefined,
            },
            view: (alert) =>
              h.div.children(
                alert.trigger(h.button).children("Discard draft"),
                alert.content(
                  { title: "Discard draft?", actionLabel: "Discard", onAction: DialogsMessage.Discarded() },
                  "You can't undo this."
                )
              ),
          })
        ),
      h.output.attr("aria-label", "Discards").children(String(model.discards))
    ),
});

/** The part after the accordion. */
export const family: PageFamily = { order: 40, view: (h) => Dialogs(h, {}) };
