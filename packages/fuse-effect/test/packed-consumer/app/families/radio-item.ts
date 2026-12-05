import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { RadioItemGroup } from "@elmeragroup/fuse-effect/radio-group";
import { SelectionItem } from "@elmeragroup/fuse-effect/selection-item";

import type { PageFamily } from "../family";

const PLANS = ["Packed monthly", "Packed yearly"] as const;

const PlanMessage = UiSchema.TaggedEnum({ PickedPlan: { value: Schema.String } });

/** A RadioItemGroup named "Billing" of two rows, "Packed monthly" and "Packed yearly". */
const Billing = Html.component({
  name: "PackedRadioItem",
  model: Schema.Struct({ plan: Schema.NullOr(Schema.String) }),
  message: PlanMessage,
}).make({
  init: () => ({ plan: null }),
  update: { PickedPlan: ($, { value }) => $.evolve({ plan: value }) },
  view: (h, model) =>
    RadioItemGroup(h, {
      props: { value: model.plan, items: PLANS.map((value) => ({ value })) },
      onEmit: { Picked: ({ value }) => PlanMessage.PickedPlan({ value }) },
      view: (group) =>
        group.root(h.div.attr("aria-label", "Billing")).children(
          group.list(h.div).children(
            PLANS.map((title) =>
              group.radioItem({
                key: title,
                value: title,
                children: SelectionItem.Title(h.div).children(title),
              })
            )
          )
        ),
    }),
});

/** The radio item rows, after the families before them. */
export const family: PageFamily = { order: 1000, view: (h) => Billing(h, {}) };
