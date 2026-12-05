import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { DateRangePicker } from "@elmeragroup/fuse-effect/date-range-picker";

import type { PageFamily } from "../family";

const day = (iso: string) => DateTime.makeUnsafe(`${iso}T00:00:00Z`);

const Range = Schema.Struct({ start: Schema.DateTimeUtc, end: Schema.DateTimeUtc });

const Message = UiSchema.TaggedEnum({
  Picked: { start: Schema.DateTimeUtc, end: Schema.DateTimeUtc },
  Cleared: {},
  RequestedOpen: {},
  RequestedClose: {},
  RequestedMonth: { month: Schema.DateTimeUtc },
});

/** A labeled DateRangePicker on October 5 to 9, 2026, in the page's provider, with the last range it picked. */
const Stay = Html.component({
  name: "PackedDateRangePicker",
  model: Schema.Struct({ range: Schema.NullOr(Range), month: Schema.DateTimeUtc, open: Schema.Boolean }),
  message: Message,
}).make({
  init: () => ({
    range: { start: day("2026-10-05"), end: day("2026-10-09") },
    month: day("2026-10-01"),
    open: false,
  }),
  update: {
    Picked: ($, { start, end }) => $.evolve({ range: { start, end } }),
    Cleared: ($) => $.evolve({ range: null }),
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
  },
  // The page is as wide as the viewport, and WebKit takes a press at its right edge for its
  // scrollbar's, so the picker keeps its trigger clear of that edge.
  view: (h, model) =>
    h.div.attr("style", "max-width:24rem").children(
      DateRangePicker(h, {
        label: "Stay",
        props: { value: model.range, open: model.open, month: model.month, today: day("2030-06-15") },
        onEmit: {
          Picked: ({ start, end }) => Message.Picked({ start, end }),
          Cleared: () => Message.Cleared(),
          RequestedOpen: () => Message.RequestedOpen(),
          RequestedClose: () => Message.RequestedClose(),
          RequestedMonth: ({ month }) => Message.RequestedMonth({ month }),
        },
        view: (picker) => {
          const [month] = picker.months;
          return picker
            .pickerRoot(h.div)
            .children(
              picker
                .group(h.div)
                .children(
                  picker.startInput(h.input),
                  picker.separator(h.span),
                  picker.endInput(h.input),
                  picker.trigger(h.button)
                ),
              picker
                .portal(h.div)
                ?.children(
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
                )
            );
        },
      }),
      h.output
        .attr("aria-label", "Stay value")
        .children(
          model.range === null
            ? ""
            : `${DateTime.formatIsoDateUtc(model.range.start)}..${DateTime.formatIsoDateUtc(model.range.end)}`
        )
    ),
});

/** The date range picker, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Stay(h, {}) };
