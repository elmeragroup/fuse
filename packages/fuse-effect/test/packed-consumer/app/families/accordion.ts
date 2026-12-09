import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Accordion } from "@elmeragroup/fuse-effect/accordion";

import type { PageFamily } from "../family";

const AccordionMessage = UiSchema.TaggedEnum({ ToggledFaq: { value: Schema.Array(Schema.String) } });

/** An Accordion of one question. */
const Faq = Html.component({
  name: "PackedAccordion",
  model: Schema.Struct({ faq: Schema.Array(Schema.String) }),
  message: AccordionMessage,
}).make({
  init: () => ({ faq: [] }),
  update: {
    ToggledFaq: ($, { value }) => $.evolve({ faq: value }),
  },
  view: (h, model) =>
    Accordion(h, {
      props: { value: model.faq },
      onEmit: { Toggled: ({ value }) => AccordionMessage.ToggledFaq({ value }) },
      view: (accordion) =>
        accordion.root(h.div).children(
          accordion.item(h, {
            key: "shipping",
            props: { value: "shipping" },
            view: (item) =>
              item
                .root(h.div)
                .children(
                  item.header(h.h3).children(item.trigger(h.button).children("How long does shipping take?")),
                  item.panel(h.div)?.children(item.content(h.div).children("Three to five working days."))
                ),
          })
        ),
    }),
});

/** The part after the artwork. */
export const family: PageFamily = { order: 30, view: (h) => Faq(h, {}) };
