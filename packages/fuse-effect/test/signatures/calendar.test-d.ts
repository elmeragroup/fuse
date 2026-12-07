import * as DateTime from "effect/DateTime";
import type * as Html from "effect/ui/html/Html";
import { Calendar as KitCalendar, TimeField as KitTimeField, TimeOfDay } from "effect/ui/kit";
import type { RangeCalendar as KitRangeCalendar } from "effect/ui/kit";

import { Calendar } from "../../src/calendar";
import type { CalendarParts } from "../../src/calendar";
import { RangeCalendar } from "../../src/range-calendar";
import type { RangeCalendarParts } from "../../src/range-calendar";
import { TimeField } from "../../src/time-field";
import type { KitParts, Same } from "./same-signature";

declare const h: Html.H<"picked">;

type Kit = KitParts<typeof KitCalendar>;
type KitMonth = Kit["months"][number];
type Month = CalendarParts["months"][number];
type KitRange = KitParts<typeof KitRangeCalendar>;
type RangeMonth = RangeCalendarParts["months"][number];
type KitRangeMonth = KitRange["months"][number];

// The parts Fuse draws keep the kit's signatures, on the calendar and on each month.
export const calendarPartsKeepTheKitsSignatures: [
  Same<CalendarParts, Kit, "root">,
  Same<CalendarParts, Kit, "previous">,
  Same<CalendarParts, Kit, "next">,
  Same<CalendarParts, Kit, "weekday">,
  Same<CalendarParts, Kit, "weekdays">,
  Same<Month, KitMonth, "heading">,
  Same<Month, KitMonth, "grid">,
  Same<Month, KitMonth, "cell">,
  Same<Month, KitMonth, "day">,
  Same<Month, KitMonth, "weeks">,
  Same<Month, KitMonth, "title">,
] = [true, true, true, true, true, true, true, true, true, true, true];

export const rangeCalendarPartsKeepTheKitsSignatures: [
  Same<RangeCalendarParts, KitRange, "root">,
  Same<RangeCalendarParts, KitRange, "anchor">,
  Same<RangeCalendarParts, KitRange, "weekday">,
  Same<RangeMonth, KitRangeMonth, "grid">,
  Same<RangeMonth, KitRangeMonth, "cell">,
  Same<RangeMonth, KitRangeMonth, "day">,
] = [true, true, true, true, true, true];

type TimeParts = Parameters<Parameters<typeof TimeField<"picked">>[1]["view"]>[0];
type KitTime = KitParts<typeof KitTimeField>;

export const timeFieldPartsKeepTheKitsSignatures: [
  Same<TimeParts, KitTime, "input">,
  Same<TimeParts, KitTime, "pattern">,
] = [true, true];

const day = DateTime.makeUnsafe("2026-10-14T00:00:00Z");
const onEmit = { Picked: () => "picked" as const, RequestedMonth: () => undefined };

// A view the kit accepts compiles against the wrapper too.
const view = (calendar: CalendarParts | Kit) => {
  const [month] = calendar.months;
  return calendar
    .root(h.div)
    .children(
      calendar.previous(h.button),
      month
        .grid(h.table)
        .children(
          h.tbody(
            ...month.weeks.map((week) =>
              h.tr(
                ...week.map((date) =>
                  month
                    .cell({ element: h.td, date })
                    .children(month.day({ element: h.button, date, unavailable: true }))
                )
              )
            )
          )
        )
    );
};
KitCalendar(h, { props: { value: day, month: day, today: day }, onEmit, view });
Calendar(h, { props: { value: day, month: day }, onEmit, view });

// Fuse's locale is one it has strings for.
Calendar(h, {
  // @ts-expect-error -- React Fuse's provider takes Fuse's supported locales.
  props: { value: null, month: day, locale: "de-DE" },
  onEmit,
  view,
});

RangeCalendar(h, {
  props: { value: { start: day, end: day }, month: day },
  onEmit: { Picked: () => "picked" as const, RequestedMonth: () => undefined },
  view: (calendar) => calendar.root(h.div).children(calendar.monthList(h.div)),
});

const time = { Committed: () => "picked" as const };
KitTimeField(h, {
  props: { value: TimeOfDay.make("09:30") },
  onEmit: time,
  view: (field) => field.input(h.input),
});
TimeField(h, {
  props: { value: TimeOfDay.make("09:30") },
  onEmit: time,
  view: (field) => field.input(h.input),
});
TimeField(h, {
  props: { value: null },
  onEmit: time,
  // @ts-expect-error -- the input's sizes are Input's, `sm` and `default`.
  size: "lg",
  view: (field) => field.input(h.input),
});
