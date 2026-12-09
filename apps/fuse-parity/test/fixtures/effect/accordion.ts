// The Accordion.
// Parity, looks and the other parity suites mount these fixtures from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Accordion } from "@elmeragroup/fuse-effect/accordion";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** The two questions every accordion fixture draws, the first open at the start. */
export const FAQ = [
  { id: "shipping", question: "How long does shipping take?", answer: "Three to five working days." },
  { id: "returns", question: "Can I return an item?", answer: "Within 30 days of delivery." },
] as const;

const AccordionMessage = UiSchema.TaggedEnum({ Toggled: { value: Schema.Array(Schema.String) } });

/** A Fuse accordion whose open items live in the model, with a status line that prints them. */
const AccordionFixture = Html.component({
  name: "AccordionFixture",
  props: Schema.Struct({ value: Schema.Array(Schema.String) }),
  model: Schema.Struct({
    value: Schema.Array(Schema.String),
    reports: Schema.Array(Schema.Array(Schema.String)),
  }),
  message: AccordionMessage,
}).make({
  init: ({ props }) => ({ value: props.value, reports: [] }),
  update: {
    Toggled: ($, { value }) => $.evolve({ value, reports: (reports) => [...reports, value] }),
  },
  view: (h, model) =>
    h.div.children(
      Accordion(h, {
        props: { value: model.value },
        onEmit: { Toggled: ({ value }) => AccordionMessage.Toggled({ value }) },
        view: (accordion) =>
          accordion.root(h.div).children(
            FAQ.map((entry) =>
              accordion.item(h, {
                key: entry.id,
                props: { value: entry.id },
                view: (item) =>
                  item
                    .root(h.div)
                    .children(
                      item.header(h.h3).children(item.trigger(h.button).children(entry.question)),
                      item.panel(h.div.children(item.content(h.div).children(entry.answer)))
                    ),
              })
            )
          ),
      }),
      h.output.attr("aria-label", "Reports").children(JSON.stringify(model.reports))
    ),
});

/**
 * Mounts a Fuse accordion over `FAQ`.
 *
 * @param value - The open items at the start.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the accordion before the test ends.
 */
export const mountAccordion = (value: ReadonlyArray<string>, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(AccordionFixture, { value }, container, { key }), parent);
