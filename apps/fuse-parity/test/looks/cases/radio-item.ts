import { expect } from "vitest";

import { mountRadioItems } from "../../fixtures/effect/radio-item";
import { renderRadioItemsOracle } from "../../fixtures/react/radio-item";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * A frame of whole pixels for one side, taller than the rows in either orientation and density.
 *
 * @param column - The side's column.
 * @returns The frame, in the column.
 */
function frame(column: HTMLElement): HTMLElement {
  const element = document.createElement("div");
  element.setAttribute("data-looks-frame", "");
  element.style.height = "260px";
  column.append(element);
  return element;
}

/**
 * RadioItem rows, stacked and in a line: a checked row with a description, a price and a
 * SubSection, a disabled row, and a row with its control at the end. Each row is held to the shell's
 * grid and each radio to the recipe's 16px circle, so a sheet that misses the classes cannot pass.
 * Each side draws in a frame of whole pixels, as the CheckboxItem rows do, so `leading-snug`'s
 * fractional row height cannot shift the second column's rounding.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: (["vertical", "horizontal"] as const).map((orientation) =>
    columnsCase({
      name: `radio-item-${orientation}`,
      draw: (react, effect, theme) => {
        const oracle = renderRadioItemsOracle({ orientation }, theme);
        frame(react).append(oracle.host);
        const fixture = mountRadioItems({ orientation }, frame(effect));
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="radio-item"]',
      subject: "[data-looks-frame]",
      check: (sheet) => {
        for (const row of document.querySelectorAll('[data-slot="radio-item"]')) {
          expect(getComputedStyle(row).display, `${sheet}: the selection shell's grid`).toBe("grid");
        }
        for (const radio of document.querySelectorAll('[data-slot="radio-group-item"]')) {
          expect(radio.getBoundingClientRect().height, `${sheet}: the radio recipe's 16px circle`).toBe(16);
        }
      },
    })
  ),
};
