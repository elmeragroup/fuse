import { expect } from "vitest";

import { mountCards } from "../../fixtures/effect/card";
import { renderCardsOracle } from "../../fixtures/react/card";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * A frame of whole pixels for one side, taller than the cards at either density, so the second
 * column starts on a whole pixel whatever fractional height the first side draws.
 *
 * @param column - The side's column.
 * @returns The frame, in the column.
 */
function frame(column: HTMLElement): HTMLElement {
  const element = document.createElement("div");
  element.setAttribute("data-looks-frame", "");
  element.style.height = "720px";
  column.append(element);
  return element;
}

/**
 * A vertical card with every header part, a large card of stacked sections, and a horizontal card.
 * Each card is first held to the recipe's 1px edge, and each section after the first to its divider,
 * so a sheet that misses the recipes cannot pass.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "card-all",
      draw: (react, effect, theme) => {
        const oracle = renderCardsOracle(theme);
        frame(react).append(oracle.host);
        const fixture = mountCards(frame(effect));
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="card-section-button"]',
      subject: "[data-looks-frame]",
      check: (sheet) => {
        for (const card of document.querySelectorAll('[data-slot="card"]')) {
          expect(getComputedStyle(card).borderTopWidth, `${sheet}: the card recipe's edge`).toBe("1px");
        }
        for (const button of document.querySelectorAll('[data-slot="card-section-button"]')) {
          expect(getComputedStyle(button).borderTopWidth, `${sheet}: the section divider`).toBe("1px");
        }
      },
    }),
  ],
};
