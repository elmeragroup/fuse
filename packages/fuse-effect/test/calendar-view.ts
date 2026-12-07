import type * as DateTime from "effect/DateTime";
import type * as Html from "effect/ui/html/Html";

import type { CalendarParts } from "../src/calendar";
import type { RangeCalendarParts } from "../src/range-calendar";

/**
 * The anatomy React Fuse's calendar tests compose: the month buttons around the visible-range
 * heading, then each month's heading and grid with its weekday row and weeks.
 *
 * @param h - The view helper.
 * @param calendar - The calendar's parts.
 * @param unavailable - The days the view draws unavailable through `month.day`, none when left out.
 * @returns The calendar's view.
 */
export const calendarView = <Msg>(
  h: Html.H<Msg>,
  calendar: CalendarParts | RangeCalendarParts,
  unavailable?: (date: DateTime.Utc) => boolean
) =>
  calendar.root(h.div).children(
    calendar
      .header(h.div)
      .children(calendar.previous(h.button), calendar.visibleRangeHeading(h.h2), calendar.next(h.button)),
    calendar.monthList(h.div).children(
      ...calendar.months.map((month) =>
        month
          .root(h.div)
          .key(String(month.title))
          .children(
            month.heading(h.div).children(month.title),
            month.grid(h.table).children(
              month
                .gridHeader(h.thead)
                .children(
                  month
                    .gridHeaderRow(h.tr)
                    .children(
                      ...calendar.weekdays.map((_, index) => calendar.weekday({ element: h.th, index }))
                    )
                ),
              month.gridBody(h.tbody).children(
                ...month.weeks.map((week) =>
                  month.gridRow(h.tr).children(
                    ...week.map((date) =>
                      month.cell({ element: h.td, date }).children(
                        month.day({
                          element: h.button,
                          date,
                          // `false` would override the calendar's own `isDateUnavailable`.
                          unavailable: unavailable?.(date) === true ? true : undefined,
                        })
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
