import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Calendar } from "@elmeragroup/fuse-effect/calendar";
import "@elmeragroup/fuse-effect/temporal-polyfill";

import type { PageFamily } from "../family";

// Read Temporal at module load, before the app mounts. The calendar check expects this selected day.
const bookedDay = new Temporal.PlainDateTime(2026, 10, 14).toPlainDate();
const day = (iso: string) => DateTime.makeUnsafe(`${iso}T00:00:00Z`);

const Message = UiSchema.TaggedEnum({
  Picked: { date: Schema.DateTimeUtc },
  RequestedMonth: { month: Schema.DateTimeUtc },
});

/** A Calendar on October 2026 with the 14th picked, in the page's provider, with the last pick. */
const Booking = Html.component({
  name: "PackedCalendar",
  model: Schema.Struct({ value: Schema.DateTimeUtc, month: Schema.DateTimeUtc }),
  message: Message,
}).make({
  init: () => ({ value: day(bookedDay.toString()), month: day("2026-10-01") }),
  update: {
    Picked: ($, { date }) => $.evolve({ value: date }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
  },
  view: (h, model) =>
    h.div.children(
      Calendar(h, {
        props: { value: model.value, month: model.month, today: day("2030-06-15") },
        onEmit: {
          Picked: ({ date }) => Message.Picked({ date }),
          RequestedMonth: ({ month }) => Message.RequestedMonth({ month }),
        },
        view: (calendar) => {
          const [month] = calendar.months;
          return calendar
            .root(h.div.attr("aria-label", "Booking"))
            .children(
              calendar
                .header(h.div)
                .children(
                  calendar.previous(h.button),
                  calendar.visibleRangeHeading(h.h2),
                  calendar.next(h.button)
                ),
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
      h.output.attr("aria-label", "Booked day").children(DateTime.formatIsoDateUtc(model.value))
    ),
});

/** The calendar, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Booking(h, {}) };
