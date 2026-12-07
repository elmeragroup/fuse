import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { DATE_RANGE_PICKER_DEFAULTS, mountDateRangePicker } from "../../fixtures/effect/date-range-picker";
import type { DateRangePickerFixtureOptions } from "../../fixtures/effect/date-range-picker";
import { renderDateRangePickerOracle } from "../../fixtures/react/date-range-picker";
import { columnsCase, pageCase, settled, shootWithFrame } from "../looks-case";
import type { LooksModule } from "../looks-case";

const STATES: ReadonlyArray<readonly [string, DateRangePickerFixtureOptions]> = [
  ["default", DATE_RANGE_PICKER_DEFAULTS],
  ["invalid", { ...DATE_RANGE_PICKER_DEFAULTS, invalid: true, errorMessage: "Pick other nights." }],
  ["sm", { ...DATE_RANGE_PICKER_DEFAULTS, size: "sm" }],
];

/**
 * Holds each side's box to the recipe before the pixels are compared: zero differing pixels proves
 * the renderers match, not that either is styled. The box takes the field height, at least the
 * 24px target floor, its border, and both ends with the separator between them.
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
    expect(box.querySelectorAll('[data-slot="date-picker-input"]').length, `${sheet}: both ends`).toBe(2);
    expect(
      box.querySelector('[data-slot="date-range-picker-separator"]'),
      `${sheet}: the separator`
    ).not.toBeNull();
  }
};

/**
 * The labeled DateRangePicker, closed, and its popup open on the range calendar, with the box it
 * opens from.
 *
 * Recorded difference: the date text, as Fuse's DatePicker records it. React Fuse draws a span per
 * unit, each with 2px padding, where the kit's one input per end draws the text as a run, so the
 * glyphs' places in each end differ by the segments' padding and the literals' spacing, and the
 * separator moves with the start's width. The box, the label row, the trigger, the error and the
 * description match.
 *
 * Recorded difference: the open popup's corner pixels in the branded theme, as Fuse's DatePicker
 * records them: the kit places its positioner with `left` and `top`, Base UI with a transform.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    ...STATES.map(([state, options]) =>
      columnsCase({
        name: `date-range-picker-${state}`,
        draw: (react, effect, theme) => {
          const oracle = renderDateRangePickerOracle(options, theme);
          react.append(oracle.host);
          const adapter = mountDateRangePicker(options, effect);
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
      name: "date-range-picker-open",
      oracle: (theme) => renderDateRangePickerOracle(DATE_RANGE_PICKER_DEFAULTS, theme),
      effect: () => mountDateRangePicker(DATE_RANGE_PICKER_DEFAULTS),
      shoot: async (name, side) => {
        await userEvent.click(page.getByRole("button", { name: "Calendar Stay" }));
        await expect.element(page.getByRole("dialog", { name: "Calendar Stay" })).toBeInTheDocument();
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
