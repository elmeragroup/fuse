import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { DateField } from "@elmeragroup/fuse-effect/date-field";

import type { PageFamily } from "../family";

const Message = UiSchema.TaggedEnum({ Committed: { date: Schema.NullOr(Schema.DateTimeUtc) } });

/** A labeled DateField on October 14, 2026, in the page's provider, with the last day it committed. */
const Moving = Html.component({
  name: "PackedDateField",
  model: Schema.Struct({ date: Schema.NullOr(Schema.DateTimeUtc) }),
  message: Message,
}).make({
  init: () => ({ date: DateTime.makeUnsafe("2026-10-14T00:00:00Z") }),
  update: { Committed: ($, { date }) => $.evolve({ date }) },
  view: (h, model) =>
    h.div.children(
      DateField(h, {
        label: "Moving day",
        props: { value: model.date, name: "moving" },
        onEmit: { Committed: ({ date }) => Message.Committed({ date }) },
        view: (field) => field.box(h.div).children(field.input(h.input)),
      }),
      h.output
        .attr("aria-label", "Moving day value")
        .children(model.date === null ? "" : DateTime.formatIsoDateUtc(model.date))
    ),
});

/** The date field, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Moving(h, {}) };
