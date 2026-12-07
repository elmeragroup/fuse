import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { RangeCalendar } from "@elmeragroup/fuse-effect/range-calendar";

import type { PageFamily } from "../family";

const day = (iso: string) => DateTime.makeUnsafe(`${iso}T00:00:00Z`);

const Message = UiSchema.TaggedEnum({
  Picked: { start: Schema.DateTimeUtc, end: Schema.DateTimeUtc },
  RequestedMonth: { month: Schema.DateTimeUtc },
});

/** A RangeCalendar on October 2026, in the page's provider, with the last range picked. */
const Stay = Html.component({
  name: "PackedRangeCalendar",
  model: Schema.Struct({
    value: Schema.NullOr(Schema.Struct({ start: Schema.DateTimeUtc, end: Schema.DateTimeUtc })),
    month: Schema.DateTimeUtc,
  }),
  message: Message,
}).make({
  init: () => ({ value: null, month: day("2026-10-01") }),
  update: {
    Picked: ($, { start, end }) => $.evolve({ value: { start, end } }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
  },
  view: (h, model) =>
    h.div.children(
      RangeCalendar(h, {
        props: { value: model.value, month: model.month, today: day("2030-06-15") },
        onEmit: {
          Picked: ({ start, end }) => Message.Picked({ start, end }),
          RequestedMonth: ({ month }) => Message.RequestedMonth({ month }),
        },
        view: (calendar) => {
          const [month] = calendar.months;
          return calendar
            .root(h.div.attr("aria-label", "Stay"))
            .children(
              month
                .grid(h.table)
                .children(
                  month
                    .gridBody(h.tbody)
                    .children(
                      ...month.weeks.map((week) =>
                        month
                          .gridRow(h.tr)
                          .children(
                            ...week.map((date) =>
                              month
                                .cell({ element: h.td, date })
                                .children(month.day({ element: h.button, date }))
                            )
                          )
                      )
                    )
                )
            );
        },
      }),
      h.output
        .attr("aria-label", "Stay range")
        .children(
          model.value === null
            ? ""
            : `${DateTime.formatIsoDateUtc(model.value.start)}..${DateTime.formatIsoDateUtc(model.value.end)}`
        )
    ),
});

/** The range calendar, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Stay(h, {}) };
