import { expect, vi } from "vitest";

import { CALENDAR_DEFAULTS, mountCalendar } from "../../fixtures/effect/calendar";
import type { CalendarFixtureOptions } from "../../fixtures/effect/calendar";
import { renderCalendarOracle } from "../../fixtures/react/calendar";
import { differenceCase, forCases } from "../parity-module";
import type { ParityModule } from "../parity-module";

/** The calendar's parts, as both renderers slot them. */
export const CALENDAR_SLOTS = new Set([
  "calendar",
  "range-calendar",
  "calendar-header",
  "calendar-decrement-month",
  "calendar-increment-month",
  "calendar-visible-range-heading",
  "calendar-months",
  "calendar-month",
  "calendar-month-heading",
  "calendar-day-grid",
  "calendar-day-grid-header",
  "calendar-day-grid-header-row",
  "calendar-day-grid-header-cell",
  "calendar-day-grid-body",
  "calendar-day-grid-row",
  "calendar-day-grid-cell",
  "calendar-day-button",
]);

const STATES: ReadonlyArray<readonly [string, CalendarFixtureOptions]> = [
  ["default", CALENDAR_DEFAULTS],
  ["bounded", { ...CALENDAR_DEFAULTS, min: "2021-10-10", max: "2021-10-20", unavailable: ["2021-10-15"] }],
  ["invalid", { ...CALENDAR_DEFAULTS, unavailable: ["2021-10-14"] }],
  ["disabled", { ...CALENDAR_DEFAULTS, disabled: true }],
  ["two-months", { ...CALENDAR_DEFAULTS, months: 2 }],
];

const NAMES = STATES.map(([state]) => `calendar/${state}`);

/** Why the kit's grid names itself by its heading element. */
export const GRID_NAMED_BY_HEADING =
  "the kit's month heading carries its own id and the grid's aria-labelledby points at it; React Fuse's points at a span inside the heading, and the grid's name is the same month";

/** Why the live region moved. */
export const LIVE_MONTH_HEADING =
  "the kit makes each month heading a polite live region; React Fuse's one live region is the visible-range heading, which stays off until the first page, so here the visible-range heading is a plain heading (decided difference)";

/** Why the kit's disabled grid and heading carry data-disabled. */
export const KIT_DISABLED_STATE =
  "the kit writes the disabled state on its grid and month heading; React Fuse writes it on the root and the days only, and the recipe styles neither";

/** Why React Fuse's month heading has a span the kit's does not. */
export const HEADING_SPAN =
  "React Fuse writes the month name in a span that carries the grid's labelling id; the kit puts the id on the heading itself";

/** The calendar's state attributes, which its recipe selects, wherever a calendar is drawn. */
export const CALENDAR_GATED_DATA = [
  "data-selected",
  "data-in-range",
  "data-selection-start",
  "data-selection-end",
  "data-highlighted",
  "data-invalid",
  "data-current",
  "data-outside-month",
  "data-unavailable",
];

/** The causes of the differences each calendar kind shares, for its case names. */
export const calendarCauses = (
  names: ReadonlyArray<string>,
  disabled: ReadonlyArray<string>,
  twoMonths: ReadonlyArray<string>
) => ({
  ...forCases(
    names.filter((name) => !twoMonths.includes(name)),
    'calendar-day-grid: aria-labelledby="→calendar-month-heading > span" (React) / "→calendar-month-heading" (Effect)',
    GRID_NAMED_BY_HEADING
  ),
  ...forCases(
    names.filter((name) => !twoMonths.includes(name)),
    'calendar-month-heading: aria-live="polite" only in Effect',
    LIVE_MONTH_HEADING
  ),
  ...forCases(names, 'calendar-visible-range-heading: aria-live="off" only in React', LIVE_MONTH_HEADING),
  ...forCases(disabled, 'calendar-day-grid: data-disabled="" only in Effect', KIT_DISABLED_STATE),
  ...forCases(disabled, 'calendar-month-heading: data-disabled="" only in Effect', KIT_DISABLED_STATE),
  ...forCases(
    twoMonths,
    'calendar-day-grid #1: aria-labelledby="→calendar-month-heading #1 > span" (React) / "→calendar-month-heading #1" (Effect)',
    GRID_NAMED_BY_HEADING
  ),
  ...forCases(
    twoMonths,
    'calendar-day-grid #2: aria-labelledby="→calendar-month-heading #2 > span" (React) / "→calendar-month-heading #2" (Effect)',
    GRID_NAMED_BY_HEADING
  ),
  ...forCases(twoMonths, 'calendar-month-heading #1: aria-live="polite" only in Effect', LIVE_MONTH_HEADING),
  ...forCases(twoMonths, 'calendar-month-heading #2: aria-live="polite" only in Effect', LIVE_MONTH_HEADING),
});

/** The Calendar in each of its states. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`Calendar ${state}`, `calendar/${state}`, async (compare) => {
      const { host: oracle } = renderCalendarOracle(options);
      const { host: effect } = mountCalendar(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="calendar-day-button"]')).not.toBeNull();
        expect(oracle.querySelector('[data-slot="calendar-day-button"]')).not.toBeNull();
      });
      return compare.differences(
        compare.describe([oracle], CALENDAR_SLOTS),
        compare.describe([effect], CALENDAR_SLOTS)
      );
    })
  ),
  expected: calendarCauses(NAMES, ["calendar/disabled"], ["calendar/two-months"]),
  recorded: {
    ...forCases(
      NAMES.filter((name) => name !== "calendar/two-months"),
      "calendar-month-heading > span: 1 in React, 0 in Effect",
      HEADING_SPAN
    ),
    "calendar/two-months calendar-month-heading > span: 2 in React, 0 in Effect": HEADING_SPAN,
  },
  idReferences: [],
  gatedData: CALENDAR_GATED_DATA,
};
