import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Command, CommandDialog } from "@elmeragroup/fuse-effect/command";

import type { PageFamily } from "../family";

const COMMANDS = [
  { value: "new-customer", label: "New customer" },
  { value: "open-invoices", label: "Open invoices" },
  { value: "meter-reading", label: "Register meter reading" },
];

const PaletteMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Typed: { value: Schema.String },
  Ran: { value: Schema.String },
});

/** A palette in its dialog, opened from a trigger, that writes the last command it ran. */
const Palette = Html.component({
  name: "PackedCommand",
  model: Schema.Struct({ open: Schema.Boolean, query: Schema.String, ran: Schema.String }),
  message: PaletteMessage,
}).make({
  init: () => ({ open: false, query: "", ran: "" }),
  update: {
    Requested: ($, { open }) =>
      $.evolve(open ? { open: () => true, query: () => "" } : { open: () => false }),
    Typed: ($, { value }) => $.evolve({ query: () => value }),
    Ran: ($, { value }) => $.evolve({ ran: () => value, open: () => false }),
  },
  view: (h, model) =>
    h.div.children(
      CommandDialog(h, {
        props: { open: model.open },
        onEmit: {
          RequestedOpen: () => PaletteMessage.Requested({ open: true }),
          RequestedClose: () => PaletteMessage.Requested({ open: false }),
          Settled: () => undefined,
        },
        view: (dialog) =>
          h.div.children(
            dialog.trigger(h.button).children("Open palette"),
            dialog.content(
              {},
              Command(h, {
                props: { value: model.query, items: COMMANDS },
                onEmit: {
                  Updated: ({ value }) => PaletteMessage.Typed({ value }),
                  Picked: ({ value }) => PaletteMessage.Ran({ value }),
                },
                view: (command) =>
                  h.div.children(
                    command.searchInput(),
                    command.emptyMessage(),
                    command
                      .list(h.div)
                      .children(
                        command.items.map((item) =>
                          command
                            .item({ element: h.div.key(item.value), value: item.value })
                            .children(item.label)
                        )
                      )
                  ),
              })
            )
          ),
      }),
      h.output.attr("aria-label", "Ran command").children(model.ran)
    ),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => Palette(h, {}) };
