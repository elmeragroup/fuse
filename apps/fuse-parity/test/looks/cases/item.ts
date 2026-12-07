import { expect } from "vitest";

import { mountItems } from "../../fixtures/effect/item";
import { renderItemsOracle } from "../../fixtures/react/item";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * A frame of whole pixels for one side, taller than the rows at either density, so the second
 * column starts on a whole pixel whatever fractional height the first side draws.
 *
 * @param column - The side's column.
 * @returns The frame, in the column.
 */
function frame(column: HTMLElement): HTMLElement {
  const element = document.createElement("div");
  element.setAttribute("data-looks-frame", "");
  element.style.height = "360px";
  column.append(element);
  return element;
}

/**
 * Item rows in a default and a compact group, with a separator, a link row, and a loose row with a
 * header and a footer. Each row is first held to the recipe's flex row and each separator to its
 * 1px hairline, so a sheet that misses the recipes cannot pass.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: (["default", "compact"] as const).map((group) =>
    columnsCase({
      name: `item-${group}`,
      draw: (react, effect, theme) => {
        const oracle = renderItemsOracle({ group }, theme);
        frame(react).append(oracle.host);
        const fixture = mountItems({ group }, frame(effect));
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="item-footer"]',
      subject: "[data-looks-frame]",
      check: (sheet) => {
        for (const row of document.querySelectorAll('[data-slot="item"]')) {
          expect(getComputedStyle(row).display, `${sheet}: the item recipe's row`).toBe("flex");
        }
        for (const rule of document.querySelectorAll('[data-slot="item-separator"]')) {
          expect(getComputedStyle(rule).height, `${sheet}: the separator's hairline`).toBe("1px");
        }
      },
    })
  ),
};
