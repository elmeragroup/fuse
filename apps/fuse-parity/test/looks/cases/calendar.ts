import { expect } from "vitest";

import { CALENDAR_DEFAULTS, mountCalendar, mountRangeCalendar } from "../../fixtures/effect/calendar";
import type { CalendarFixtureOptions } from "../../fixtures/effect/calendar";
import { renderCalendarOracle, renderRangeCalendarOracle } from "../../fixtures/react/calendar";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const CALENDAR_STATES: ReadonlyArray<readonly [string, CalendarFixtureOptions]> = [
  ["default", CALENDAR_DEFAULTS],
  ["bounded", { ...CALENDAR_DEFAULTS, min: "2021-10-10", max: "2021-10-20", unavailable: ["2021-10-15"] }],
  ["invalid", { ...CALENDAR_DEFAULTS, unavailable: ["2021-10-14"] }],
];

const RANGE_STATES: ReadonlyArray<readonly [string, CalendarFixtureOptions]> = [
  ["default", { ...CALENDAR_DEFAULTS, start: "2021-10-12", end: "2021-10-20" }],
  [
    "spanning-unavailable",
    { ...CALENDAR_DEFAULTS, start: "2021-10-12", end: "2021-10-20", unavailable: ["2021-10-15"] },
  ],
  ["invalid", { ...CALENDAR_DEFAULTS, start: "2021-10-12", end: "2021-10-20", min: "2021-10-14" }],
];

/**
 * Holds each side's styling before the pixels are compared: zero differing pixels proves the
 * renderers match, not that either is styled. A selected end is the recipe's filled circle, 36px
 * wide, and a range's middle cell paints the band, which only the wrapper's mapping of the kit's
 * attributes onto the recipe's hooks gives the Effect side.
 *
 * @param sheet - The sheet the page was built with.
 * @param range - Whether the case is a range.
 */
const checkStyled = (sheet: string, range: boolean) => {
  const days = document.querySelectorAll('[data-slot="calendar-day-button"][data-selected]');
  expect(days.length, `${sheet}: selected days on both sides`).toBeGreaterThan(1);
  for (const selected of days)
    expect(Number.parseFloat(getComputedStyle(selected).width), `${sheet}: a day's circle`).toBe(36);
  if (!range) return;
  const bands = document.querySelectorAll(
    '[data-slot="calendar-day-grid-cell"][data-in-range]:not([data-selection-start]):not([data-selection-end])'
  );
  expect(bands.length, `${sheet}: middle cells on both sides`).toBeGreaterThan(1);
  for (const cell of bands)
    expect(getComputedStyle(cell).backgroundColor, `${sheet}: the band`).not.toBe("rgba(0, 0, 0, 0)");
};

/** The Calendar and RangeCalendar, one month each, in the states their faces differ in. */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    ...CALENDAR_STATES.map(([state, options]) =>
      columnsCase({
        name: `calendar-${state}`,
        draw: (react, effect, theme) => {
          const oracle = renderCalendarOracle(options, theme);
          react.append(oracle.host);
          const adapter = mountCalendar(options, effect);
          return async () => {
            oracle.unmount();
            await adapter.stop();
          };
        },
        ready: '[data-slot="calendar-day-button"]',
        check: (sheet) => checkStyled(sheet, false),
      })
    ),
    ...RANGE_STATES.map(([state, options]) =>
      columnsCase({
        name: `range-calendar-${state}`,
        draw: (react, effect, theme) => {
          const oracle = renderRangeCalendarOracle(options, theme);
          react.append(oracle.host);
          const adapter = mountRangeCalendar(options, effect);
          return async () => {
            oracle.unmount();
            await adapter.stop();
          };
        },
        ready: '[data-slot="calendar-day-button"]',
        check: (sheet) => checkStyled(sheet, true),
      })
    ),
  ],
};
