// The Combobox. Parity, looks and the other parity suites mount this fixture from here.
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Combobox } from "@elmeragroup/fuse-effect/combobox";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** The combobox fixture's options, in the order it draws them, Cherry disabled. */
export const COMBOBOX_FRUITS = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
  { value: "cherry", label: "Cherry", disabled: true },
  { value: "date", label: "Date" },
] as const;

const ComboboxMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Picked: { value: Schema.NullOr(Schema.String) },
  Typed: { text: Schema.String },
});

/**
 * A Fuse combobox named "Fruit" with Banana selected and its clear button shown: four options, one
 * disabled, and the empty row.
 */
const ComboboxFixture = Html.component({
  name: "ComboboxFixture",
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.NullOr(Schema.String), text: Schema.String }),
  message: ComboboxMessage,
}).make({
  init: () => ({ open: false, value: "banana", text: "Banana" }),
  update: {
    Requested: ($, { open }) => $.evolve({ open }),
    Picked: ($, { value }) => $.evolve({ value }),
    Typed: ($, { text }) => $.evolve({ text }),
  },
  view: (h, model) =>
    Combobox(h, {
      props: { open: model.open, value: model.value, inputValue: model.text, items: COMBOBOX_FRUITS },
      onEmit: {
        RequestedOpen: () => ComboboxMessage.Requested({ open: true }),
        RequestedClose: () => ComboboxMessage.Requested({ open: false }),
        Picked: ({ value }) => ComboboxMessage.Picked({ value: Predicate.isString(value) ? value : null }),
        RequestedInputValue: ({ inputValue }) => ComboboxMessage.Typed({ text: inputValue }),
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      view: (combobox) =>
        // A 240px column, so the popup takes the field box's width inside the viewport.
        h.div
          .attr("style", "width: 240px")
          .children(
            combobox.inputWithButtons(h.input.attr("aria-label", "Fruit"), { showClear: true }),
            combobox.content(
              {},
              combobox.emptyRow(h.div),
              combobox
                .list(h.div)
                .children(...combobox.items.map(({ value }) => combobox.itemRow({ element: h.div, value })))
            )
          ),
    }),
});

/**
 * Mounts a closed Fuse combobox named "Fruit" with Banana selected.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountCombobox = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(ComboboxFixture, {}, container, { key }), parent);
