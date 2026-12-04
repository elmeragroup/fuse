import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { DATE_FIELD_DEFAULTS, mountDateField, mountDatePicker } from "../../fixtures/effect/date-field";
import type { DateFieldFixtureOptions } from "../../fixtures/effect/date-field";
import { renderDateFieldOracle, renderDatePickerOracle } from "../../fixtures/react/date-field";
import { columnsCase, pageCase, settled, shootWithFrame } from "../looks-case";
import type { LooksModule } from "../looks-case";

const STATES: ReadonlyArray<readonly [string, DateFieldFixtureOptions]> = [
  ["default", DATE_FIELD_DEFAULTS],
  ["invalid", { ...DATE_FIELD_DEFAULTS, invalid: true, errorMessage: "Choose another date." }],
  ["sm", { ...DATE_FIELD_DEFAULTS, size: "sm" }],
];

/**
 * Holds each side's box to the recipe before the pixels are compared: zero differing pixels proves
 * the renderers match, not that either is styled. The box takes the field height, at least the
 * 24px target floor, and its border.
 *
 * @param sheet - The sheet the page was built with.
 */
const checkBox = (sheet: string) => {
  const boxes = document.querySelectorAll('[data-slot="field-group"]');
  expect(boxes.length, `${sheet}: one box per side`).toBe(2);
  for (const box of boxes) {
    const style = getComputedStyle(box);
    expect(Number.parseFloat(style.height), `${sheet}: the box's height`).toBeGreaterThanOrEqual(24);
    expect(style.borderTopStyle, `${sheet}: the box's border`).toBe("solid");
  }
};

/**
 * The labeled DateField and DatePicker, closed, and the picker's popup open on its calendar, alone
 * and in the frame with the box it opens from.
 *
 * Recorded difference: the date text. React Fuse draws a span per unit, each with 2px padding,
 * where the kit's one input draws the text as a run, so the glyphs' places in the box differ by
 * the segments' padding and the literals' spacing, and the picker's text starts 2px nearer the
 * box's edge. The box, the label row, the trigger, the error and the description match.
 *
 * Recorded difference: the open popup's four corner pixels in the branded theme, which antialias
 * differently because the kit places its positioner with `left` and `top` and Base UI with a
 * transform. The calendar inside matches.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    ...STATES.map(([state, options]) =>
      columnsCase({
        name: `date-field-${state}`,
        draw: (react, effect, theme) => {
          const oracle = renderDateFieldOracle(options, theme);
          react.append(oracle.host);
          const adapter = mountDateField(options, effect);
          return async () => {
            oracle.unmount();
            await adapter.stop();
          };
        },
        ready: '[data-slot="field-group"]',
        check: checkBox,
      })
    ),
    ...STATES.map(([state, options]) =>
      columnsCase({
        name: `date-picker-${state}`,
        draw: (react, effect, theme) => {
          const oracle = renderDatePickerOracle(options, theme);
          react.append(oracle.host);
          const adapter = mountDatePicker(options, effect);
          return async () => {
            oracle.unmount();
            await adapter.stop();
          };
        },
        ready: '[data-slot="date-picker-trigger"]',
        check: checkBox,
      })
    ),
    pageCase({
      name: "date-picker-open",
      oracle: (theme) => renderDatePickerOracle(DATE_FIELD_DEFAULTS, theme),
      effect: () => mountDatePicker(DATE_FIELD_DEFAULTS),
      shoot: async (name, side) => {
        await userEvent.click(page.getByRole("button", { name: "Calendar Moving date" }));
        await expect.element(page.getByRole("dialog", { name: "Calendar Moving date" })).toBeInTheDocument();
        await settled();
        const days = document.querySelectorAll(
          '[data-slot="date-picker-popup"] [data-slot="calendar-day-button"]'
        );
        expect(days.length, `${side}: the calendar's days in the popup`).toBeGreaterThan(27);
        // The frame holds the box, so the popup's place against the trigger is compared too.
        return shootWithFrame('[data-slot="date-picker-popup"]', name, side);
      },
    }),
  ],
};
