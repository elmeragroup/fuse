import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import * as View from "effect/ui/View";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { whileKeyHeld } from "../../fuse/test/key-hold.ts";
import { pointerEntering } from "../../fuse/test/resting-pointer.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { LocaleProvider } from "../src/locale-provider";
import { RangeCalendar } from "../src/range-calendar";
import type { RangeCalendarParts } from "../src/range-calendar";
import { calendarView } from "./calendar-view";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's range-calendar.browser.test.tsx: the anchor on Enter or a
// press, the range following focus and the pointer, Escape dropping the anchor, the completed range
// in order, the names of the range's ends, the multiselectable grids, the read-only calendar, and
// the flags the recipe styles on each cell. The kit's `aria-selected` follows the value, the decided
// difference, so the shown range is read from the cells' `data-in-range`, React Fuse's styling hook.

const day = (iso: string): DateTime.Utc => DateTime.makeUnsafe(`${iso}T00:00:00Z`);

const FixtureProps = Schema.Struct({
  start: Schema.NullOr(Schema.String),
  end: Schema.NullOr(Schema.String),
  unavailable: Schema.Array(Schema.String),
  /** Days the view draws unavailable through `month.day`, which `isDateUnavailable` leaves out. */
  drawnUnavailable: Schema.Array(Schema.String),
  min: Schema.NullOr(Schema.String),
  readOnly: Schema.Boolean,
  /** Two calendars without month headings, each cell with a badge before its day. */
  badged: Schema.Boolean,
});

type FixtureOptions = typeof FixtureProps.Type;

const DEFAULTS: FixtureOptions = {
  start: "2026-10-05",
  end: "2026-10-09",
  unavailable: [],
  drawnUnavailable: [],
  min: null,
  readOnly: false,
  badged: false,
};

const Range = Schema.Struct({ start: Schema.DateTimeUtc, end: Schema.DateTimeUtc });

const Message = UiSchema.TaggedEnum({
  Picked: { start: Schema.DateTimeUtc, end: Schema.DateTimeUtc },
  RequestedMonth: { month: Schema.DateTimeUtc },
  NamedLocale: {},
});

/** One month's grid with no month heading, each cell holding a badge before its day. */
const badgedView = <Msg>(h: Html.H<Msg>, calendar: RangeCalendarParts) => {
  const [month] = calendar.months;
  return calendar
    .root(h.div)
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
                        .children(
                          h.span.attr("aria-hidden", "true").children("•"),
                          month.day({ element: h.button, date })
                        )
                    )
                  )
              )
            )
        )
    );
};

/** A Fuse RangeCalendar whose range and month live in the model, with the last pick printed. */
const Fixture = Html.component({
  name: "RangeCalendarFixture",
  props: FixtureProps,
  model: Schema.Struct({
    value: Schema.NullOr(Range),
    month: Schema.DateTimeUtc,
    picked: Schema.String,
    /** Whether `props.locale` names the provider's locale. */
    namedLocale: Schema.Boolean,
  }),
  message: Message,
}).make({
  init: ({ props }) => ({
    value:
      props.start === null || props.end === null ? null : { start: day(props.start), end: day(props.end) },
    month: day("2026-10-01"),
    picked: "unchanged",
    namedLocale: false,
  }),
  update: {
    Picked: ($, { start, end }) =>
      $.evolve({
        value: { start, end },
        picked: `${DateTime.formatIsoDateUtc(start)}..${DateTime.formatIsoDateUtc(end)}`,
      }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
    NamedLocale: ($) => $.evolve({ namedLocale: true }),
  },
  view: (h, model) => {
    const p = h.props;
    const unavailable = new Set(p.unavailable);
    const drawnUnavailable = new Set(p.drawnUnavailable);
    const calendar = (key: string) =>
      RangeCalendar(h, {
        key,
        props: {
          value: model.value,
          month: model.month,
          today: day("2030-06-15"),
          locale: model.namedLocale ? "en-US" : undefined,
          min: p.min === null ? undefined : day(p.min),
          readOnly: p.readOnly,
        },
        isDateUnavailable: (date) => unavailable.has(DateTime.formatIsoDateUtc(date)),
        onEmit: {
          Picked: ({ start, end }) => Message.Picked({ start, end }),
          RequestedMonth: ({ month }) => Message.RequestedMonth({ month }),
        },
        view: (parts) =>
          p.badged
            ? badgedView(h, parts)
            : calendarView(h, parts, (date) => drawnUnavailable.has(DateTime.formatIsoDateUtc(date))),
      });
    return LocaleProvider(h, {
      props: { locale: "en-US" },
      view: () =>
        h.div.children(
          h.button.attr("type", "button").children("Before"),
          calendar("first"),
          p.badged ? calendar("second") : null,
          h.output.attr("aria-label", "Picked").children(model.picked),
          h.button
            .attr("type", "button")
            .on("click", Message.NamedLocale())
            .children(model.namedLocale ? "Locale named" : "Name the locale")
        ),
    });
  },
});

const mount = (options: Partial<FixtureOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Fixture, { ...DEFAULTS, ...options }, container, { key })
  );

const dayButton = (name: string) => page.getByRole("button", { name, exact: true });
const picked = () => page.getByRole("status", { name: "Picked" });

/** Put keyboard focus on one day without a pointer over the grid, which would move the preview. */
const focusDay = async (name: string) => {
  await userEvent.hover(dayButton("Before"));
  dayButton(name).element().focus();
  await expect.element(dayButton(name)).toHaveFocus();
};

/** The day numbers whose cell carries a data attribute, the recipe's styling hook, in document order. */
const daysWith = (attribute: string): string[] =>
  [...document.querySelectorAll(`[data-slot=calendar-day-grid-cell][${attribute}]`)].map(
    (cell) => cell.textContent
  );

describe("RangeCalendar selection", () => {
  it("keeps the first pressed day when the props name the provider's locale", async () => {
    mount();
    await userEvent.click(dayButton("Monday, October 12, 2026"));
    expect(daysWith("data-in-range")).toEqual(["12"]);

    await userEvent.click(page.getByRole("button", { name: "Name the locale" }));
    await expect.element(page.getByRole("button", { name: "Locale named" })).toBeInTheDocument();
    await userEvent.click(page.getByRole("button", { name: /^Thursday, October 15, 2026/u }));

    await expect.element(picked()).toHaveTextContent("2026-10-12..2026-10-15");
  });

  it("anchors on Enter, follows focus, drops the anchor on Escape and completes in order", async () => {
    const { host } = mount();
    expect(daysWith("data-in-range")).toEqual(["5", "6", "7", "8", "9"]);
    await focusDay("Monday, October 12, 2026");

    await userEvent.keyboard("{Enter}");
    expect(daysWith("data-in-range")).toEqual(["12"]);
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(dayButton("Tuesday, October 13, 2026 selected")).toHaveFocus();
    expect(daysWith("data-in-range")).toEqual(["12", "13"]);
    expect(daysWith("data-highlighted")).toEqual(["12", "13"]);
    expect(host.querySelector("[data-slot=range-calendar]")).toHaveAttribute("data-selecting", "");
    await expect.element(picked()).toHaveTextContent("unchanged");

    await userEvent.keyboard("{Escape}");
    await expect.poll(() => daysWith("data-in-range")).toEqual(["5", "6", "7", "8", "9"]);
    expect(daysWith("data-highlighted")).toEqual([]);

    await userEvent.keyboard("{Enter}{ArrowRight}{ArrowRight}{Enter}");
    await expect.element(picked()).toHaveTextContent("2026-10-13..2026-10-15");
    expect(daysWith("data-in-range")).toEqual(["13", "14", "15"]);
    expect(daysWith("data-selection-start")).toEqual(["13"]);
    expect(daysWith("data-selection-end")).toEqual(["15"]);
  });

  it("anchors on a press, previews to the hovered day, and completes earlier day first", async () => {
    mount();
    await userEvent.click(dayButton("Thursday, October 22, 2026"));
    await expect.element(picked()).toHaveTextContent("unchanged");

    await userEvent.hover(dayButton("Monday, October 19, 2026"));
    await expect.poll(() => daysWith("data-highlighted")).toEqual(["19", "20", "21", "22"]);
    expect(daysWith("data-selection-start")).toEqual(["19"]);
    expect(daysWith("data-selection-end")).toEqual(["22"]);
    // The value's days leave the band while a range is in progress.
    expect(daysWith("data-selected")).toEqual(["19", "20", "21", "22"]);

    await userEvent.click(dayButton("Monday, October 19, 2026 selected"));
    await expect.element(picked()).toHaveTextContent("2026-10-19..2026-10-22");
    expect(daysWith("data-highlighted")).toEqual([]);
    expect(daysWith("data-in-range")).toHaveLength(4);
  });

  it("previews to the day Page Down moved to, not to the day drawn under a resting pointer", async () => {
    mount();
    // The third Tuesday of the grid, where November shows the 17th.
    await userEvent.click(dayButton("Tuesday, October 13, 2026"));
    const entering = pointerEntering("Tuesday, November 17, 2026");
    await userEvent.keyboard("{PageDown}");
    await expect.element(dayButton("Friday, November 13, 2026 selected")).toHaveFocus();
    await entering;

    // A message the app hears after the enter, so once it is drawn, a preview the enter sent is too.
    page.getByRole("button", { name: "Name the locale" }).element().focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("button", { name: "Locale named" })).toBeInTheDocument();
    expect(daysWith("data-selection-end")).toEqual(["13"]);
  });

  it("anchors once while Enter is held, so a repeat neither completes nor drops the range", async () => {
    const { host } = mount();
    await focusDay("Monday, October 12, 2026");

    await whileKeyHeld("Enter", async (repeat) => {
      await expect.poll(() => daysWith("data-in-range")).toEqual(["12"]);
      for (let press = 0; press < 3; press += 1) await repeat();
    });

    expect(daysWith("data-in-range")).toEqual(["12"]);
    expect(host.querySelector("[data-slot=range-calendar]")).toHaveAttribute("data-selecting", "");
    await expect.element(picked()).toHaveTextContent("unchanged");
  });

  it("anchors nothing while read-only", async () => {
    mount({ readOnly: true });
    await userEvent.click(dayButton("Thursday, October 22, 2026"));
    await userEvent.hover(dayButton("Monday, October 26, 2026"));

    expect(daysWith("data-in-range")).toEqual(["5", "6", "7", "8", "9"]);
    await expect.element(picked()).toHaveTextContent("unchanged");
  });
});

describe("RangeCalendar names", () => {
  it("names the range ends with the whole range, and a one-day range with its date", async () => {
    mount();
    for (const name of [
      "Selected Range: Monday, October 5 to Friday, October 9, 2026, Monday, October 5, 2026 selected",
      "Tuesday, October 6, 2026 selected",
      "Selected Range: Monday, October 5 to Friday, October 9, 2026, Friday, October 9, 2026 selected",
    ])
      await expect.element(dayButton(name)).toBeVisible();

    await userEvent.click(dayButton("Tuesday, October 20, 2026"));
    await userEvent.click(dayButton("Tuesday, October 20, 2026 selected"));
    await expect
      .element(dayButton("Selected Date: Tuesday, October 20, 2026, Tuesday, October 20, 2026 selected"))
      .toBeVisible();
  });

  it("describes the tab-stop day with the prompt for the next press", async () => {
    mount();
    await focusDay("Monday, October 12, 2026");
    await expect
      .element(dayButton("Monday, October 12, 2026"))
      .toHaveAccessibleDescription("Click to start selecting date range");

    await userEvent.keyboard("{Enter}");
    await expect
      .element(dayButton("Monday, October 12, 2026 selected"))
      .toHaveAccessibleDescription("Click to finish selecting date range");
  });

  it("marks every grid multiselectable and passes axe", async () => {
    const { host } = mount();
    await expect
      .element(page.getByRole("grid", { name: "October 2026" }))
      .toHaveAttribute("aria-multiselectable", "true");
    await assertNoAxeViolations(host);
  });
});

describe("RangeCalendar validity", () => {
  it("marks a value with an end out of bounds invalid, on its days and its root", async () => {
    const { host } = mount({ min: "2026-10-07" });

    expect(host.querySelector("[data-slot=range-calendar]")).toHaveAttribute("data-invalid", "");
    expect(daysWith("data-invalid")).toEqual(["7", "8", "9"]);
    await expect
      .element(dayButton("Wednesday, October 7, 2026 selected, First available date"))
      .toHaveAttribute("aria-invalid", "true");
  });

  it("breaks the band at an unavailable day inside a valid range", () => {
    mount({ unavailable: ["2026-10-07"] });

    expect(daysWith("data-in-range")).toEqual(["5", "6", "8", "9"]);
  });

  // Oracle: the case above, where `isDateUnavailable` marks the same day.
  it("marks a cell the view draws unavailable as it marks one isDateUnavailable names", async () => {
    const cellStates = () =>
      ["data-in-range", "data-selected", "aria-selected", "aria-disabled"].map((name) => daysWith(name));
    const oracle = mount({ unavailable: ["2026-10-07"] });
    const expected = cellStates();
    await oracle.stop();

    mount({ drawnUnavailable: ["2026-10-07"] });

    expect(cellStates()).toEqual(expected);
  });

  it("keeps a day drawn unavailable out of the range when it is the tab stop", async () => {
    mount({ drawnUnavailable: ["2026-10-07"] });
    await focusDay("Wednesday, October 7, 2026");
    await expect.element(dayButton("Wednesday, October 7, 2026")).toHaveAttribute("tabindex", "0");

    expect(daysWith("aria-selected")).toEqual(["5", "6", "8", "9"]);
    const cell = dayButton("Wednesday, October 7, 2026").element().closest("td");
    expect(cell?.getAttribute("aria-disabled")).toBe("true");
  });
});

describe("RangeCalendar markup", () => {
  // Oracle: React Fuse's range calendar, whose cell carries the selection of the day it holds
  // whatever else the consumer draws in it, and whose prompt each calendar names on its own.
  it("marks a cell by its day when the consumer draws a badge before the day", async () => {
    mount({ badged: true });
    const cells = [...document.querySelectorAll("[data-slot=calendar-day-grid-cell]")];
    await expect.poll(() => cells.length).toBeGreaterThan(0);

    const selected = cells
      .filter((cell) => cell.getAttribute("aria-selected") === "true")
      .map((cell) => cell.querySelector("button")?.textContent);
    const banded = [...new Set(daysWith("data-in-range"))];

    expect(selected).toEqual(["5", "6", "7", "8", "9", "5", "6", "7", "8", "9"]);
    expect(banded).toEqual(["•5", "•6", "•7", "•8", "•9"]);
  });

  it("marks a cell by the day it holds when the view builds another copy of that day after it", async () => {
    const start = day("2026-10-05");
    const App = Html.component({
      name: "SpareDayCopy",
      model: Schema.Struct({}),
      message: Schema.Never,
    }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) =>
        RangeCalendar(h, {
          props: {
            value: { start, end: day("2026-10-09") },
            month: day("2026-10-01"),
            today: day("2030-06-15"),
          },
          view: (parts) => {
            const [month] = parts.months;
            const drawn = View.build(month.day({ element: h.button, date: start }), []);
            // A copy built later and never placed, such as a preview the view keeps aside.
            View.build(month.day({ element: h.button, date: start, unavailable: true }), []);
            return parts
              .root(h.div)
              .children(
                month
                  .grid(h.table)
                  .children(
                    h.tbody.children(
                      h.tr.children(month.cell({ element: h.td, date: start }).children(drawn))
                    )
                  )
              );
          },
        }),
    });
    mountEffect((container, key) => BrowserHost.mount(App, {}, container, { key }));
    const cell = () => document.querySelector("[data-slot=calendar-day-grid-cell]");
    await expect.poll(() => cell()?.querySelector("button")?.getAttribute("tabindex")).toBe("0");

    expect({
      selected: cell()?.getAttribute("aria-selected"),
      start: cell()?.hasAttribute("data-selection-start"),
    }).toEqual({ selected: "true", start: true });
  });

  it("gives each calendar's prompt its own id without a month heading", async () => {
    mount({ badged: true, start: null, end: null });
    await expect
      .poll(() => document.querySelectorAll("[data-slot=range-calendar] > span[hidden]").length)
      .toBe(2);

    const ids = [...document.querySelectorAll("[data-slot=range-calendar] > span[hidden]")].map(
      (prompt) => prompt.id
    );

    expect(new Set(ids).size).toBe(2);
    for (const id of ids) {
      const described = document.querySelectorAll(`[aria-describedby~="${id}"]`);
      expect(described.length).toBe(1);
    }
  });
});
