import { expect, vi } from "vitest";

import { CALENDAR_DEFAULTS, mountRangeCalendar } from "../../fixtures/effect/calendar";
import type { CalendarFixtureOptions } from "../../fixtures/effect/calendar";
import { renderRangeCalendarOracle } from "../../fixtures/react/calendar";
import { differenceCase, forCases } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { CALENDAR_GATED_DATA, CALENDAR_SLOTS, HEADING_SPAN, calendarCauses } from "./calendar";

const KIT_RANGE_ENDS =
  "the kit's own range-end markers stay on the day beside React Fuse's data-selection-start and data-selection-end, which the wrapper writes from them and the recipe styles";

const STATES: ReadonlyArray<readonly [string, CalendarFixtureOptions]> = [
  ["default", CALENDAR_DEFAULTS],
  ["spanning-unavailable", { ...CALENDAR_DEFAULTS, unavailable: ["2021-10-15"] }],
  ["invalid", { ...CALENDAR_DEFAULTS, min: "2021-10-13" }],
  ["two-months", { ...CALENDAR_DEFAULTS, months: 2, end: "2021-11-03" }],
];

const NAMES = STATES.map(([state]) => `range-calendar/${state}`);

/** The RangeCalendar in each of its states. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`RangeCalendar ${state}`, `range-calendar/${state}`, async (compare) => {
      const { host: oracle } = renderRangeCalendarOracle(options);
      const { host: effect } = mountRangeCalendar(options);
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
  expected: calendarCauses(NAMES, [], ["range-calendar/two-months"]),
  recorded: {
    ...forCases(
      NAMES.filter((name) => name !== "range-calendar/two-months"),
      'calendar-day-button #19: data-range-start="" only in Effect',
      KIT_RANGE_ENDS
    ),
    ...forCases(
      NAMES.filter((name) => name !== "range-calendar/two-months"),
      'calendar-day-button #21: data-range-end="" only in Effect',
      KIT_RANGE_ENDS
    ),
    ...forCases(
      NAMES.filter((name) => name !== "range-calendar/two-months"),
      "calendar-month-heading > span: 1 in React, 0 in Effect",
      HEADING_SPAN
    ),
    'range-calendar/two-months calendar-day-button #19: data-range-start="" only in Effect': KIT_RANGE_ENDS,
    'range-calendar/two-months calendar-day-button #39: data-range-end="" only in Effect': KIT_RANGE_ENDS,
    'range-calendar/two-months calendar-day-button #46: data-range-end="" only in Effect': KIT_RANGE_ENDS,
    "range-calendar/two-months calendar-month-heading > span: 2 in React, 0 in Effect": HEADING_SPAN,
  },
  idReferences: [],
  gatedData: CALENDAR_GATED_DATA,
};
