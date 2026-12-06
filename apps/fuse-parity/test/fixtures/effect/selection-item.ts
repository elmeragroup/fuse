// CheckboxItem rows in a CheckboxItemGroup, drawn on SelectionItem's shell. Parity, looks and the
// other parity suites mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { CheckboxItem, CheckboxItemGroup } from "@elmeragroup/fuse-effect/checkbox";
import { SelectionItem } from "@elmeragroup/fuse-effect/selection-item";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const SelectionItemFixtureProps = Schema.Struct({
  orientation: Schema.Literals(["vertical", "horizontal"]),
});

/** The selection rows fixture's props: the group's orientation. */
export type SelectionItemFixtureOptions = typeof SelectionItemFixtureProps.Type;

/** The plans the rows start with: Fixed price. */
export const SELECTION_VALUE: ReadonlyArray<string> = ["fixed"];

const UpdateMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.Array(Schema.String) } });

/**
 * A CheckboxItemGroup of three rows under the name `plans`, in a form named "Order": "Fixed price"
 * with a description, a price in its Actions and a SubSection; "Variable price", disabled; and
 * "Spot price" with its control at the end. The selection lives in the model.
 */
const SelectionItemFixture = Html.component({
  name: "SelectionItemFixture",
  props: SelectionItemFixtureProps,
  model: Schema.Struct({ value: Schema.Array(Schema.String) }),
  message: UpdateMessage,
}).make({
  init: () => ({ value: SELECTION_VALUE }),
  update: { Updated: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    h.form.attr("aria-label", "Order").children(
      CheckboxItemGroup(h, {
        orientation: h.props.orientation,
        props: { value: model.value, name: "plans" },
        onEmit: { Updated: ({ value }) => UpdateMessage.Updated({ value }) },
        view: (group) =>
          group.root(h.div).children(
            group.list(h.div).children(
              CheckboxItem(h, {
                key: "fixed",
                props: { value: "fixed" },
                children: [
                  SelectionItem.Content(h.div).children(
                    SelectionItem.Title(h.div).children("Fixed price"),
                    SelectionItem.Description(h.p).children("Locked for twelve months.")
                  ),
                  SelectionItem.Actions(h.div).children("€10"),
                ],
                subSections: [SelectionItem.SubSection(h, { children: "Billed monthly." })],
              }),
              CheckboxItem(h, {
                key: "variable",
                props: { value: "variable", disabled: true },
                children: SelectionItem.Content(h.div).children(
                  SelectionItem.Title(h.div).children("Variable price")
                ),
              }),
              CheckboxItem(h, {
                key: "spot",
                props: { value: "spot" },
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
 * Mounts the CheckboxItem rows.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountSelectionItems = (options: SelectionItemFixtureOptions, parent?: Element) =>
  mountEffect(
    (container, key) => BrowserHost.mount(SelectionItemFixture, options, container, { key }),
    parent
  );
