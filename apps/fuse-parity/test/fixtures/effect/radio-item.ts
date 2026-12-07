// RadioItem rows in a RadioItemGroup, drawn on SelectionItem's shell. Parity and looks mount this
// fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { RadioItemGroup } from "@elmeragroup/fuse-effect/radio-group";
import { SelectionItem } from "@elmeragroup/fuse-effect/selection-item";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const RadioItemFixtureProps = Schema.Struct({
  orientation: Schema.Literals(["vertical", "horizontal"]),
});

/** The radio rows fixture's props: the group's orientation. */
export type RadioItemFixtureOptions = typeof RadioItemFixtureProps.Type;

/** The plan the rows start with: Fixed price. */
export const RADIO_ITEM_VALUE = "fixed";

const PickMessage = UiSchema.TaggedEnum({ Picked: { value: Schema.String } });

/**
 * A RadioItemGroup of three rows under the name `plan`, in a form named "Order": "Fixed price" with
 * a description, a price in its Actions and a SubSection; "Variable price", disabled; and "Spot
 * price" with its control at the end. The pick lives in the model.
 */
const RadioItemFixture = Html.component({
  name: "RadioItemFixture",
  props: RadioItemFixtureProps,
  model: Schema.Struct({ value: Schema.String }),
  message: PickMessage,
}).make({
  init: () => ({ value: RADIO_ITEM_VALUE }),
  update: { Picked: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    h.form.attr("aria-label", "Order").children(
      RadioItemGroup(h, {
        orientation: h.props.orientation,
        props: {
          value: model.value,
          items: [{ value: "fixed" }, { value: "variable", disabled: true }, { value: "spot" }],
          name: "plan",
        },
        onEmit: { Picked: ({ value }) => PickMessage.Picked({ value }) },
        view: (group) =>
          group.root(h.div).children(
            group.list(h.div).children(
              group.radioItem({
                key: "fixed",
                value: "fixed",
                children: [
                  SelectionItem.Content(h.div).children(
                    SelectionItem.Title(h.div).children("Fixed price"),
                    SelectionItem.Description(h.p).children("Locked for twelve months.")
                  ),
                  SelectionItem.Actions(h.div).children("€10"),
                ],
                subSections: [SelectionItem.SubSection(h, { children: "Billed monthly." })],
              }),
              group.radioItem({
                key: "variable",
                value: "variable",
                children: SelectionItem.Content(h.div).children(
                  SelectionItem.Title(h.div).children("Variable price")
                ),
              }),
              group.radioItem({
                key: "spot",
                value: "spot",
                controlPosition: "end",
                children: SelectionItem.Content(h.div).children(
                  SelectionItem.Title(h.div).children("Spot price")
                ),
              })
            )
          ),
      })
    ),
});

/**
 * Mounts the RadioItem rows.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountRadioItems = (options: RadioItemFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(RadioItemFixture, options, container, { key }), parent);
