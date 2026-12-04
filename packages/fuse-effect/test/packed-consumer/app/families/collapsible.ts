import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Collapsible } from "@elmeragroup/fuse-effect/collapsible";

import type { PageFamily } from "../family";

const CollapsibleMessage = UiSchema.TaggedEnum({ ToggledWindow: { open: Schema.Boolean } });

/** A "Delivery window" section whose open state lives in the model. */
const DeliveryWindow = Html.component({
  name: "PackedCollapsible",
  model: Schema.Struct({ open: Schema.Boolean }),
  message: CollapsibleMessage,
}).make({
  init: () => ({ open: false }),
  update: { ToggledWindow: ($, { open }) => $.evolve({ open }) },
  view: (h, model) =>
    Collapsible(h, {
      props: { open: model.open },
      onEmit: { Toggled: ({ open }) => CollapsibleMessage.ToggledWindow({ open }), Settled: () => undefined },
      view: (collapsible) =>
        collapsible
          .root(h.div)
          .children(
            collapsible.trigger(h.button).children("Delivery window"),
            collapsible.panel(h.div)?.children("Weekdays 8 to 16")
          ),
    }),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => DeliveryWindow(h, {}) };
