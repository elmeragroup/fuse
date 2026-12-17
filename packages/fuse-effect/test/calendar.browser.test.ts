import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { pollFrames } from "../../fuse/test/animation-frames.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Calendar } from "../src/calendar";
import { Field } from "../src/field";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { RangeCalendar } from "../src/range-calendar";
import { calendarView } from "./calendar-view";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's calendar.browser.test.tsx: the day names, Previous and Next,
// the bound names and clamping, unavailable days that take focus but no pick, today's name, the
// selected day's name and gridcell, read-only and disabled calendars, the invalid value, one tab
// stop across months, and the grids' names. Home and End go to the week's edges, the decided
// difference, so the dates they reach are worked out from a printed October 2026, whose week starts
// on Sunday in en-US.

const day = (iso: string): DateTime.Utc => DateTime.makeUnsafe(`${iso}T00:00:00Z`);

const CalendarProps = Schema.Struct({
  value: Schema.NullOr(Schema.String),
  month: Schema.String,
  today: Schema.NullOr(Schema.String),
  min: Schema.NullOr(Schema.String),
  max: Schema.NullOr(Schema.String),
  months: Schema.Finite,
  unavailable: Schema.Array(Schema.String),
  disabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  provider: Schema.NullOr(SupportedLocaleSchema),
  timeZone: Schema.NullOr(Schema.String),
});

type CalendarOptions = typeof CalendarProps.Type;

const DEFAULTS: CalendarOptions = {
  value: "2026-10-14",
  month: "2026-10-01",
  today: "2030-06-15",
  min: null,
  max: null,
  months: 1,
  unavailable: [],
  disabled: false,
  readOnly: false,
  provider: null,
  timeZone: null,
};

const Message = UiSchema.TaggedEnum({
  Picked: { date: Schema.DateTimeUtc },
  RequestedMonth: { month: Schema.DateTimeUtc },
});

/** A Fuse Calendar whose value and month live in the model, with the last pick printed. */
const Fixture = Html.component({
  name: "CalendarFixture",
  props: CalendarProps,
  model: Schema.Struct({
    value: Schema.NullOr(Schema.DateTimeUtc),
    month: Schema.DateTimeUtc,
    picked: Schema.String,
  }),
  message: Message,
}).make({
  init: ({ props }) => ({
    value: props.value === null ? null : day(props.value),
    month: day(props.month),
    picked: "unchanged",
  }),
  update: {
    Picked: ($, { date }) => $.evolve({ value: date, picked: DateTime.formatIsoDateUtc(date) }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
  },
  view: (h, model) => {
    const p = h.props;
    const unavailable = new Set(p.unavailable);
    const calendar = Calendar(h, {
      props: {
        value: model.value,
        month: model.month,
        months: p.months,
        today: p.today === null ? undefined : day(p.today),
        min: p.min === null ? undefined : day(p.min),
        max: p.max === null ? undefined : day(p.max),
        disabled: p.disabled,
        readOnly: p.readOnly,
      },
      isDateUnavailable: (date) => unavailable.has(DateTime.formatIsoDateUtc(date)),
      onEmit: {
        Picked: ({ date }) => Message.Picked({ date }),
        RequestedMonth: ({ month }) => Message.RequestedMonth({ month }),
      },
      view: (parts) => calendarView(h, parts),
    });
    const body = h.div.children(
      h.button.attr("type", "button").children("Before"),
      calendar,
      h.output.attr("aria-label", "Picked").children(model.picked)
    );
    const locale = p.provider ?? "en-US";
    return LocaleProvider(h, {
      props: p.timeZone === null ? { locale } : { locale, timeZone: p.timeZone },
      view: () => body,
    });
  },
});

const mount = (options: Partial<CalendarOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Fixture, { ...DEFAULTS, ...options }, container, { key })
  );

const dayButton = (name: string) => page.getByRole("button", { name, exact: true });
const picked = () => page.getByRole("status", { name: "Picked" });

const focusDay = async (name: string) => {
  dayButton(name).element().focus();
  await expect.element(dayButton(name)).toHaveFocus();
};

afterEach(() => {
  vi.useRealTimers();
});

describe("Calendar keyboard", () => {
  it.each([
    ["{Home}", "Sunday, October 11, 2026", "October 2026"],
    ["{End}", "Saturday, October 17, 2026", "October 2026"],
    ["{PageUp}", "Monday, September 14, 2026", "September 2026"],
    ["{PageDown}", "Saturday, November 14, 2026", "November 2026"],
    ["{Shift>}{PageUp}{/Shift}", "Tuesday, October 14, 2025", "October 2025"],
    ["{Shift>}{PageDown}{/Shift}", "Thursday, October 14, 2027", "October 2027"],
    ["{ArrowDown}{ArrowDown}{ArrowDown}", "Wednesday, November 4, 2026", "November 2026"],
  ])("moves focus from October 14, 2026 with %s", async (keys, target, grid) => {
    mount();
    await focusDay("Wednesday, October 14, 2026 selected");

    await userEvent.keyboard(keys);

    await expect.element(dayButton(target)).toHaveFocus();
    await expect.element(page.getByRole("grid", { name: grid, exact: true })).toBeVisible();
    await expect.element(picked()).toHaveTextContent("unchanged");
  });

  it("lets an unavailable date take focus but never a pick", async () => {
    mount({ unavailable: ["2026-10-15"] });
    await focusDay("Wednesday, October 14, 2026 selected");

    await userEvent.keyboard("{ArrowRight}");
    await expect.element(dayButton("Thursday, October 15, 2026")).toHaveFocus();
    await expect.element(dayButton("Thursday, October 15, 2026")).toHaveAttribute("data-unavailable", "");
    await expect.element(dayButton("Thursday, October 15, 2026")).toHaveAttribute("aria-disabled", "true");

    await userEvent.keyboard("{Enter}");
    await userEvent.click(dayButton("Thursday, October 15, 2026"), { force: true });
    await expect.element(picked()).toHaveTextContent("unchanged");

    await userEvent.keyboard("{ArrowRight}{Enter}");
    await expect.element(picked()).toHaveTextContent("2026-10-16");
  });

  it("names the first and last available dates, clamps to them, and never focuses beyond", async () => {
    mount({ min: "2026-10-10", max: "2026-10-20" });
    await expect.element(dayButton("Friday, October 9, 2026")).toBeDisabled();
    await expect.element(dayButton("Wednesday, October 21, 2026")).toBeDisabled();
    await focusDay("Wednesday, October 14, 2026 selected");

    await userEvent.keyboard("{PageUp}");
    await expect.element(dayButton("Saturday, October 10, 2026, First available date")).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect.element(dayButton("Saturday, October 10, 2026, First available date")).toHaveFocus();
    await userEvent.keyboard("{PageDown}");
    await expect.element(dayButton("Tuesday, October 20, 2026, Last available date")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(dayButton("Tuesday, October 20, 2026, Last available date")).toHaveFocus();

    await userEvent.click(dayButton("Friday, October 9, 2026"), { force: true });
    await expect.element(picked()).toHaveTextContent("unchanged");
  });
});

describe("Calendar names", () => {
  it("names the month buttons Previous and Next, and pages with them", async () => {
    const { host } = mount();
    await expect.element(dayButton("Previous")).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "October 2026", level: 2 })).toBeVisible();

    await userEvent.click(dayButton("Next"));

    await expect.element(page.getByRole("grid", { name: "November 2026", exact: true })).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "November 2026", level: 2 })).toBeVisible();
    await assertNoAxeViolations(host);
  });

  it("keeps focus on Next when it pages to the last month, where Next stays focusable but inert", async () => {
    mount({ max: "2026-11-20" });
    const next = dayButton("Next");
    next.element().focus();

    await userEvent.keyboard("{Enter}");

    await expect.element(page.getByRole("grid", { name: "November 2026", exact: true })).toBeVisible();
    await expect.element(next).toHaveFocus();
    await expect.element(next).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("grid", { name: "November 2026", exact: true })).toBeVisible();
  });

  it("prefixes today's name with Today and leaves the other days plain", async () => {
    mount({ value: "2030-06-10", month: "2030-06-01" });

    await expect.element(dayButton("Today, Saturday, June 15, 2030")).toBeVisible();
    // The recipe's bold face reads React Fuse's `data-current`, which the kit writes as `data-today`.
    await expect.element(dayButton("Today, Saturday, June 15, 2030")).toHaveAttribute("data-current", "");
    await expect.element(dayButton("Sunday, June 16, 2030")).not.toHaveAttribute("data-current");
    await expect.element(dayButton("Sunday, June 16, 2030")).toBeVisible();
  });

  it("writes the provider locale's names", async () => {
    mount({ provider: "nb-NO" });

    await expect.element(dayButton("Forrige")).toBeVisible();
    await expect.element(dayButton("Neste")).toBeVisible();
    await expect.element(dayButton("onsdag 14. oktober 2026 valgt")).toBeVisible();
  });

  it("labels the weekdays with the locale's short names, in the locale's week order", () => {
    const { host } = mount();
    const labels = [...host.querySelectorAll("th")].map((cell) => cell.textContent);
    expect(labels).toEqual(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
  });
});

describe("Calendar today", () => {
  // 23:30 UTC on June 15, 2030 is already June 16 in Kiritimati (UTC+14) and still June 15 in
  // Los Angeles (UTC-7).
  it.each([
    ["Pacific/Kiritimati", "Today, Sunday, June 16, 2030"],
    ["America/Los_Angeles", "Today, Saturday, June 15, 2030"],
  ])("reads today in the provider's time zone, %s", async (timeZone, name) => {
    vi.setSystemTime(new Date("2030-06-15T23:30:00Z"));
    mount({ today: null, value: null, month: "2030-06-01", timeZone });

    await expect.element(dayButton(name)).toBeVisible();
  });

  // React Fuse's calendars reread today at the next midnight in the provider's zone. 23:59:30 on
  // June 15, 2030 in Oslo (UTC+2) is 21:59:30 UTC. The test moves no pointer or key, so nothing
  // but the clock can draw the calendar again.
  it("moves today to the next day at midnight in the provider's time zone", async () => {
    // Fake timeouts and Date: the provider's wait for midnight runs out only when the test moves the
    // clock. `pollFrames` leaves the clock where it is.
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(new Date("2030-06-15T21:59:30Z"));
    const { host } = mount({ today: null, value: null, month: "2030-06-01", timeZone: "Europe/Oslo" });
    const today = () =>
      host.querySelector('[data-slot="calendar-day-button"][data-current]')?.getAttribute("aria-label");
    await pollFrames(today, "Today, Saturday, June 15, 2030");

    await vi.advanceTimersByTimeAsync(60_000);

    await pollFrames(today, "Today, Sunday, June 16, 2030");
  });
});

describe("Calendar selection", () => {
  it("picks a pressed day, marks its gridcell selected and names it selected", async () => {
    mount();

    await userEvent.click(dayButton("Friday, October 16, 2026"));

    await expect.element(picked()).toHaveTextContent("2026-10-16");
    await expect.element(dayButton("Friday, October 16, 2026 selected")).toHaveAttribute("data-selected", "");
    await expect
      .element(page.getByRole("gridcell", { name: "Friday, October 16, 2026 selected", selected: true }))
      .toBeVisible();
    await expect.element(dayButton("Wednesday, October 14, 2026")).not.toHaveAttribute("data-selected");
  });

  it("picks with Space", async () => {
    mount();
    await focusDay("Wednesday, October 14, 2026 selected");

    await userEvent.keyboard("{ArrowRight} ");

    await expect.element(picked()).toHaveTextContent("2026-10-15");
  });

  it("marks an unavailable value invalid on its day and its root", async () => {
    const { host } = mount({ unavailable: ["2026-10-14"] });

    const selected = dayButton("Wednesday, October 14, 2026 selected");
    await expect.element(selected).toHaveAttribute("aria-invalid", "true");
    await expect.element(selected).toHaveAttribute("data-invalid", "");
    expect(host.querySelector("[data-slot=calendar]")).toHaveAttribute("data-invalid", "");
  });

  it("picks nothing while read-only, though focus still moves", async () => {
    mount({ readOnly: true });
    await focusDay("Wednesday, October 14, 2026 selected");

    await userEvent.keyboard("{ArrowRight}{Enter}");

    await expect.element(dayButton("Thursday, October 15, 2026")).toHaveFocus();
    await expect.element(picked()).toHaveTextContent("unchanged");
  });

  it("disables every day and both month buttons while disabled", async () => {
    const { host } = mount({ disabled: true });
    await expect.element(dayButton("Previous")).toBeDisabled();
    await expect.element(dayButton("Next")).toBeDisabled();
    const days = [...host.querySelectorAll<HTMLButtonElement>("[data-slot=calendar-day-button]")];
    expect(days.length).toBeGreaterThan(27);
    expect(days.every((button) => button.disabled)).toBe(true);
  });

  it.each([
    { reason: "the calendar is disabled", options: { disabled: true }, date: "2026-10-15" },
    { reason: "the day exceeds the maximum", options: { max: "2026-10-14" }, date: "2026-10-15" },
    { reason: "the day belongs to September", options: {}, date: "2026-09-30" },
  ])("omits data-unavailable on days and cells when $reason", ({ options, date }) => {
    mount({ ...options, unavailable: [date] });
    const grid = page.getByRole("grid", { name: "October 2026", exact: true }).element();
    expect(grid.querySelector("[data-unavailable]")).toBeNull();
  });
});

describe("Calendar across months", () => {
  it("shows three months, names each grid by its month, and keeps one tab stop across them", () => {
    const { host } = mount({ months: 3 });
    const grids = [...host.querySelectorAll("[role=grid]")].map((grid) => {
      const heading = grid.getAttribute("aria-labelledby") ?? "";
      return document.getElementById(heading)?.textContent;
    });
    expect(grids).toEqual(["October 2026", "November 2026", "December 2026"]);
    expect(host.querySelectorAll("[data-slot=calendar-day-button][tabindex='0']")).toHaveLength(1);
    expect(host.querySelector("[data-slot=calendar-visible-range-heading]")?.textContent).toBe(
      "October\u00a0–\u00a0December\u00a02026"
    );
  });

  it("moves focus into the next grid without paging", async () => {
    mount({ months: 2, value: "2026-10-31" });
    await focusDay("Saturday, October 31, 2026 selected");

    await userEvent.keyboard("{ArrowRight}");

    await expect.element(dayButton("Sunday, November 1, 2026")).toHaveFocus();
    await expect.element(page.getByRole("grid", { name: "October 2026", exact: true })).toBeVisible();
  });
});

const FieldMessage = UiSchema.TaggedEnum({ Ignored: {} });

/** Both calendars as members of one invalid, described Field, as the kit composes a group. */
const InField = Html.component({
  name: "CalendarFieldFixture",
  model: Schema.Struct({}),
  message: FieldMessage,
}).make({
  init: () => ({}),
  update: { Ignored: ($) => $.model },
  view: (h) =>
    Field(h, {
      props: { invalid: true, described: true },
      view: (field) =>
        field.root(h.div).children(
          field.legend(h.div).children("Delivery"),
          Calendar(h, {
            key: "single",
            props: {
              value: day("2026-10-14"),
              month: day("2026-10-01"),
              today: day("2030-06-15"),
              locale: "en-US",
            },
            onEmit: { Picked: () => undefined, RequestedMonth: () => undefined },
            view: (calendar) =>
              calendar
                .root(field.group(h.div))
                .children(
                  ...calendar.months.map((month) =>
                    month
                      .grid(h.table)
                      .children(
                        h.tbody(
                          ...month.weeks.map((week) =>
                            h.tr(
                              ...week.map((date) =>
                                month
                                  .cell({ element: h.td, date })
                                  .children(month.day({ element: field.member(h.button), date }))
                              )
                            )
                          )
                        )
                      )
                  )
                ),
          }),
          RangeCalendar(h, {
            key: "range",
            props: { value: null, month: day("2026-11-01"), today: day("2030-06-15"), locale: "en-US" },
            onEmit: { Picked: () => undefined, RequestedMonth: () => undefined },
            view: (calendar) =>
              calendar
                .root(h.div)
                .children(
                  ...calendar.months.map((month) =>
                    month
                      .grid(h.table)
                      .children(
                        h.tbody(
                          ...month.weeks.map((week) =>
                            h.tr(
                              ...week.map((date) =>
                                month
                                  .cell({ element: h.td, date })
                                  .children(month.day({ element: field.member(h.button), date }))
                              )
                            )
                          )
                        )
                      )
                  )
                ),
          }),
          field.description(h.p).children("Pick a weekday."),
          field.error(h.div)?.children("Pick a day.")
        ),
    }),
});

describe("Calendar in a Field", () => {
  it("keeps the Field's invalid state and description on its days, beside the range prompt", async () => {
    mountEffect((container, key) => BrowserHost.mount(InField, {}, container, { key }));

    const single = dayButton("Wednesday, October 14, 2026 selected");
    await expect.element(single).toHaveAttribute("aria-invalid", "true");
    await expect.element(single).toHaveAccessibleDescription(/Pick a weekday\./u);

    const first = dayButton("Sunday, November 1, 2026");
    await expect.element(first).toHaveAttribute("aria-invalid", "true");
    await expect
      .element(first)
      .toHaveAccessibleDescription(/Pick a weekday\..*Click to start selecting date range/u);
  });
});
