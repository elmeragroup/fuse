// The Dialog, the AlertDialog and a Dialog whose trigger is a Fuse Button.
// Parity, looks and the other parity suites mount these fixtures from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { AlertDialog } from "@elmeragroup/fuse-effect/alert-dialog";
import { Button } from "@elmeragroup/fuse-effect/button";
import { Dialog } from "@elmeragroup/fuse-effect/dialog";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const DialogMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean } });

const DialogFixtureProps = Schema.Struct({
  open: Schema.Boolean,
  locale: Schema.Literals(["nb-NO", "sv-SE", "en-US", "fi-FI"]),
  closeLabel: Schema.NullOr(Schema.String),
  popupClass: Schema.NullOr(Schema.String),
  /** Whether Decline sits in the dialog's footer, which draws its own close button after it. */
  footer: Schema.optional(Schema.Boolean),
});

/**
 * A button behind the dialog, then a Fuse dialog with a title, a description and a Decline close,
 * in a footer with its close button when `footer` is set.
 */
const DialogFixture = Html.component({
  name: "DialogFixture",
  props: DialogFixtureProps,
  model: Schema.Struct({ open: Schema.Boolean }),
  message: DialogMessage,
}).make({
  init: ({ props }) => ({ open: props.open }),
  update: { Requested: ($, { open }) => $.evolve({ open }) },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("Behind"),
      Dialog(h, {
        props: { open: model.open },
        locale: h.props.locale,
        onEmit: {
          RequestedOpen: () => DialogMessage.Requested({ open: true }),
          RequestedClose: () => DialogMessage.Requested({ open: false }),
          Settled: () => undefined,
        },
        view: (dialog) =>
          h.div.children(
            dialog.trigger(h.button).children("Open terms"),
            dialog.content(
              {
                class: h.props.popupClass ?? undefined,
                closeLabel: h.props.closeLabel ?? undefined,
              },
              dialog
                .header(h.div)
                .children(
                  dialog.title(h.h2).children("Contract terms"),
                  dialog.description(h.p).children("Read before you sign.")
                ),
              h.props.footer === true
                ? dialog
                    .footer(h.div, { showCloseButton: true })
                    .children(dialog.close(h.button).children("Decline"))
                : dialog.close(h.button).children("Decline")
            )
          ),
      })
    ),
});

/** The dialog fixture's props. */
export type DialogFixtureOptions = typeof DialogFixtureProps.Type;

/**
 * Mounts a Fuse dialog with a trigger named "Open terms" after a "Behind" button.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountDialog = (options: DialogFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(DialogFixture, options, container, { key }), parent);

const AlertDialogMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean }, Acted: {} });

const AlertDialogFixtureProps = Schema.Struct({
  variant: Schema.Literals(["destructive", "neutral"]),
  locale: Schema.Literals(["nb-NO", "sv-SE", "en-US", "fi-FI"]),
  /** Whether the action runs, so the action is pending and Cancel is held. */
  performing: Schema.Boolean,
});

/** A button behind the dialog, then a Fuse alert dialog that asks to delete an order. */
const AlertDialogFixture = Html.component({
  name: "AlertDialogFixture",
  props: AlertDialogFixtureProps,
  model: Schema.Struct({ open: Schema.Boolean }),
  message: AlertDialogMessage,
}).make({
  init: () => ({ open: false }),
  update: {
    Requested: ($, { open }) => $.evolve({ open }),
    Acted: ($) => $.model,
  },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("Behind"),
      AlertDialog(h, {
        props: { open: model.open },
        locale: h.props.locale,
        isPerformingAction: h.props.performing,
        onEmit: {
          RequestedOpen: () => AlertDialogMessage.Requested({ open: true }),
          RequestedClose: () => AlertDialogMessage.Requested({ open: false }),
          Settled: () => undefined,
        },
        view: (alert) =>
          h.div.children(
            alert.trigger(h.button).children("Delete order"),
            alert.content(
              {
                title: "Delete this order?",
                actionLabel: "Delete",
                variant: h.props.variant,
                onAction: AlertDialogMessage.Acted(),
              },
              "This permanently removes the order."
            )
          ),
      })
    ),
});

/** The alert dialog fixture's props. */
export type AlertDialogFixtureOptions = typeof AlertDialogFixtureProps.Type;

/**
 * Mounts a closed Fuse alert dialog with a trigger named "Delete order" after a "Behind" button.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountAlertDialog = (options: AlertDialogFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(AlertDialogFixture, options, container, { key }), parent);

/** A closed Fuse dialog whose trigger is a Fuse outline Button named "Edit profile". */
const TriggerButtonFixture = Html.component({
  name: "TriggerButtonFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Dialog(h, {
      props: { open: false },
      onEmit: { RequestedOpen: () => undefined, RequestedClose: () => undefined, Settled: () => undefined },
      view: (dialog) =>
        h.div.children(
          Button(h, { element: dialog.trigger(h.button), variant: "outline" }).children("Edit profile"),
          dialog.content({}, dialog.title(h.h2).children("Edit profile"))
        ),
    }),
});

/**
 * Mounts a closed Fuse dialog whose trigger is a Fuse Button.
 *
 * @returns The container and `stop`.
 */
export const mountTriggerButton = () =>
  mountEffect((container, key) => BrowserHost.mount(TriggerButtonFixture, {}, container, { key }));
