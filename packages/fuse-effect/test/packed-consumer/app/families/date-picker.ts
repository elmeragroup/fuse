import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { DatePicker } from "@elmeragroup/fuse-effect/date-picker";

import type { PageFamily } from "../family";

const day = (iso: string) => DateTime.makeUnsafe(`${iso}T00:00:00Z`);

const Message = UiSchema.TaggedEnum({
  Picked: { date: Schema.NullOr(Schema.DateTimeUtc) },
  RequestedOpen: {},
  RequestedClose: {},
  RequestedMonth: { month: Schema.DateTimeUtc },
});

/** A labeled DatePicker on October 14, 2026, in the page's provider, with the last day it picked. */
const Departure = Html.component({
  name: "PackedDatePicker",
  model: Schema.Struct({
    date: Schema.NullOr(Schema.DateTimeUtc),
    month: Schema.DateTimeUtc,
    open: Schema.Boolean,
  }),
  message: Message,
}).make({
  init: () => ({ date: day("2026-10-14"), month: day("2026-10-01"), open: false }),
  update: {
    Picked: ($, { date }) => $.evolve({ date }),
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
  },
  // The page is as wide as the viewport, and WebKit takes a press at its right edge for its
  // scrollbar's, so the picker keeps its trigger clear of that edge.
  view: (h, model) =>
    h.div.attr("style", "max-width:20rem").children(
      DatePicker(h, {
        label: "Departure",
        props: { value: model.date, open: model.open, month: model.month, today: day("2030-06-15") },
        onEmit: {
          Picked: ({ date }) => Message.Picked({ date }),
          RequestedOpen: () => Message.RequestedOpen(),
          RequestedClose: () => Message.RequestedClose(),
          RequestedMonth: ({ month }) => Message.RequestedMonth({ month }),
        },
        view: (picker) => {
          const [month] = picker.months;
          return picker
            .pickerRoot(h.div)
            .children(
              picker.group(h.div).children(picker.input(h.input), picker.trigger(h.button)),
              picker
                .positioner(h.div)
                .children(
                  picker
                    .popup(h.div)
                    .children(
                      picker
                        .root(h.div)
                        .children(
                          month.heading(h.div).children(month.title),
                          month
                            .grid(h.table)
                            .children(
                              h.tbody(
                                ...month.weeks.map((week) =>
                                  h.tr(
                                    ...week.map((date) =>
                                      month
                                        .cell({ element: h.td, date })
                                        .children(month.day({ element: h.button, date }))
                                    )
                                  )
                                )
                              )
                            )
                        )
                    )
                )
            );
        },
      }),
      h.output
        .attr("aria-label", "Departure value")
        .children(model.date === null ? "" : DateTime.formatIsoDateUtc(model.date))
    ),
});

/** The date picker, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Departure(h, {}) };
