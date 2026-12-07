import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { CheckboxItem, CheckboxItemGroup } from "@elmeragroup/fuse-effect/checkbox";
import { SelectionItem } from "@elmeragroup/fuse-effect/selection-item";

import type { PageFamily } from "../family";

const RowsMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.Array(Schema.String) } });

/** A CheckboxItemGroup of two rows, "Packed fixed" and "Packed spot". */
const Rows = Html.component({
  name: "PackedSelectionItem",
  model: Schema.Struct({ value: Schema.Array(Schema.String) }),
  message: RowsMessage,
}).make({
  init: () => ({ value: [] }),
  update: { Updated: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    CheckboxItemGroup(h, {
      props: { value: model.value },
      onEmit: { Updated: ({ value }) => RowsMessage.Updated({ value }) },
      view: (group) =>
        group.root(h.div).children(
          group.list(h.div).children(
            ["Packed fixed", "Packed spot"].map((title) =>
              CheckboxItem(h, {
                key: title,
                props: { value: title },
                children: SelectionItem.Title(h.div).children(title),
              })
            )
          )
        ),
    }),
});

/** The part after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Rows(h, {}) };
