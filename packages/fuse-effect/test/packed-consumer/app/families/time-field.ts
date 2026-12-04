import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import { TimeOfDay } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";

import { TimeField } from "@elmeragroup/fuse-effect/time-field";

import type { PageFamily } from "../family";

const Message = UiSchema.TaggedEnum({ Committed: { time: Schema.NullOr(TimeOfDay) } });

/** A TimeField holding 14:30, in the page's provider, with the last time it committed. */
const Meeting = Html.component({
  name: "PackedTimeField",
  model: Schema.Struct({ time: Schema.NullOr(TimeOfDay) }),
  message: Message,
}).make({
  init: () => ({ time: TimeOfDay.make("14:30") }),
  update: { Committed: ($, { time }) => $.evolve({ time }) },
  view: (h, model) =>
    h.div.children(
      TimeField(h, {
        props: { value: model.time, name: "start" },
        onEmit: { Committed: ({ time }) => Message.Committed({ time }) },
        view: (field) => field.input(h.input).attr("aria-label", "Meeting start"),
      }),
      h.output.attr("aria-label", "Meeting time").children(model.time ?? "")
    ),
});

/** The time field, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Meeting(h, {}) };
