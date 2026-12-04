import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Combobox } from "@elmeragroup/fuse-effect/combobox";

import type { PageFamily } from "../family";

const FruitMessage = UiSchema.TaggedEnum({
  RequestedFruit: { open: Schema.Boolean },
  PickedFruit: { value: Schema.String },
  TypedFruit: { text: Schema.String },
});

/** A Combobox named "Frukt" under a clipping ancestor, with its last pick beside it. */
const Fruit = Html.component({
  name: "PackedCombobox",
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.NullOr(Schema.String), text: Schema.String }),
  message: FruitMessage,
}).make({
  init: () => ({ open: false, value: null, text: "" }),
  update: {
    RequestedFruit: ($, { open }) => $.evolve({ open }),
    PickedFruit: ($, { value }) => $.evolve({ value }),
    TypedFruit: ($, { text }) => $.evolve({ text }),
  },
  view: (h, model) =>
    h.div.children(
      // A clipping ancestor 40px tall, which a popup outside the top layer could not leave, set in
      // from the viewport's edge so the popup needs no shift to stay inside it.
      h.div.attr("style", "overflow: hidden; width: 240px; height: 40px; margin-inline: 24px").children(
        Combobox(h, {
          props: {
            open: model.open,
            value: model.value,
            inputValue: model.text,
            items: [
              { value: "apple", label: "Eple" },
              { value: "pear", label: "Pære" },
            ],
          },
          onEmit: {
            RequestedOpen: () => FruitMessage.RequestedFruit({ open: true }),
            RequestedClose: () => FruitMessage.RequestedFruit({ open: false }),
            Picked: ({ value }) =>
              Predicate.isString(value) ? FruitMessage.PickedFruit({ value }) : undefined,
            RequestedInputValue: ({ inputValue }) => FruitMessage.TypedFruit({ text: inputValue }),
            Highlighted: () => undefined,
            Settled: () => undefined,
          },
          view: (combobox) =>
            h.div.children(
              combobox.inputWithButtons(h.input.attr("aria-label", "Frukt")),
              combobox.content(
                {},
                combobox.emptyRow(h.div),
                combobox
                  .list(h.div)
                  .children(...combobox.items.map(({ value }) => combobox.itemRow({ element: h.div, value })))
              )
            ),
        })
      ),
      h.output.attr("aria-label", "Fruit pick").children(model.value ?? "")
    ),
});

/** The Combobox, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => Fruit(h, {}) };
