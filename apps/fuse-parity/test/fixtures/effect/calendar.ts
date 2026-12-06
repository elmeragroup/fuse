// The Calendar and RangeCalendar, laid out as React Fuse's tests compose their parts: the month
// buttons around the visible-range heading, then each month's heading and grid. Parity and looks
// mount these fixtures from here.
import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Calendar } from "@elmeragroup/fuse-effect/calendar";
import type { CalendarParts } from "@elmeragroup/fuse-effect/calendar";
import { RangeCalendar } from "@elmeragroup/fuse-effect/range-calendar";
import type { RangeCalendarParts } from "@elmeragroup/fuse-effect/range-calendar";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** The day an ISO date names, as the kit's midnight-UTC `DateTime`. */
export const calendarDay = (iso: string): DateTime.Utc => DateTime.makeUnsafe(`${iso}T00:00:00Z`);

const CalendarFixtureProps = Schema.Struct({
  /** The selected day, or a range's start. */
  start: Schema.NullOr(Schema.String),
  /** A range's end; a Calendar reads `start` alone. */
  end: Schema.NullOr(Schema.String),
  months: Schema.Finite,
  min: Schema.NullOr(Schema.String),
  max: Schema.NullOr(Schema.String),
  unavailable: Schema.Array(Schema.String),
  disabled: Schema.Boolean,
});

/** The calendar fixtures' props. */
export type CalendarFixtureOptions = typeof CalendarFixtureProps.Type;

/**
 * October 2021 with the 14th selected, or the 12th to the 16th for a range, in one month, enabled,
 * with no bounds and no unavailable day. Today, June 15, 2030, is outside every month a case shows,
 * as the clock React Fuse reads is.
 */
export const CALENDAR_DEFAULTS: CalendarFixtureOptions = {
  start: "2021-10-14",
  end: "2021-10-16",
  months: 1,
  min: null,
  max: null,
  unavailable: [],
  disabled: false,
};

const Message = UiSchema.TaggedEnum({ RequestedMonth: { month: Schema.DateTimeUtc } });

const draw = <Msg>(h: Html.H<Msg>, calendar: CalendarParts | RangeCalendarParts) =>
  calendar.root(h.div).children(
    calendar
      .header(h.div)
      .children(calendar.previous(h.button), calendar.visibleRangeHeading(h.h2), calendar.next(h.button)),
    calendar.monthList(h.div).children(
      ...calendar.months.map((month) =>
        month
          .root(h.div)
          .key(month.title)
          .children(
            month.heading(h.div).children(month.title),
            month
              .grid(h.table)
              .children(
                month
                  .gridHeader(h.thead)
                  .children(
                    month
                      .gridHeaderRow(h.tr)
                      .children(
                        ...calendar.weekdays.map((_, index) => calendar.weekday({ element: h.th, index }))
                      )
                  ),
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
          )
      )
    )
  );

const fixture = (range: boolean) =>
  Html.component({
    name: range ? "RangeCalendarFixture" : "CalendarFixture",
    props: CalendarFixtureProps,
    model: Schema.Struct({ month: Schema.DateTimeUtc }),
    message: Message,
  }).make({
    init: ({ props }) => ({ month: calendarDay(`${(props.start ?? "2021-10-01").slice(0, 7)}-01`) }),
    update: { RequestedMonth: ($, { month }) => $.evolve({ month }) },
    view: (h, model) => {
      const p = h.props;
      const unavailable = new Set(p.unavailable);
      const shared = {
        month: model.month,
        months: p.months,
        today: calendarDay("2030-06-15"),
        locale: "en-US" as const,
        min: p.min === null ? undefined : calendarDay(p.min),
        max: p.max === null ? undefined : calendarDay(p.max),
        disabled: p.disabled,
      };
      const isDateUnavailable = (date: DateTime.Utc) => unavailable.has(DateTime.formatIsoDateUtc(date));
      const onEmit = {
        Picked: () => undefined,
        RequestedMonth: ({ month }: { readonly month: DateTime.Utc }) => Message.RequestedMonth({ month }),
      };
      return range
        ? RangeCalendar(h, {
            props: {
              ...shared,
              value:
                p.start === null || p.end === null
                  ? null
                  : { start: calendarDay(p.start), end: calendarDay(p.end) },
            },
            isDateUnavailable,
            onEmit,
            view: (parts) => draw(h, parts),
          })
        : Calendar(h, {
            props: { ...shared, value: p.start === null ? null : calendarDay(p.start) },
            isDateUnavailable,
            onEmit,
            view: (parts) => draw(h, parts),
          });
    },
  });

const CalendarFixture = fixture(false);
const RangeCalendarFixture = fixture(true);

/**
 * Mounts a Fuse Calendar.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountCalendar = (options: CalendarFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(CalendarFixture, options, container, { key }), parent);

/**
 * Mounts a Fuse RangeCalendar.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountRangeCalendar = (options: CalendarFixtureOptions, parent?: Element) =>
  mountEffect(
    (container, key) => BrowserHost.mount(RangeCalendarFixture, options, container, { key }),
    parent
  );
