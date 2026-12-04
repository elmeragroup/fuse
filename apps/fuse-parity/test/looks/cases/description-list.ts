import { expect } from "vitest";

import { mountDescriptionList } from "../../fixtures/effect/description-list";
import { renderDescriptionListOracle } from "../../fixtures/react/description-list";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Rounds both columns up to whole pixels. The case's content is a fractional height, such as a
 * `leading-snug` heading's 24.75px, and the columns stack, so Effect UI's column would start on a
 * fractional pixel and its shot would round one pixel off React Fuse's.
 */
function wholeColumns(): void {
  for (const column of document.querySelectorAll<HTMLElement>("#react-side, #effect-side")) {
    column.style.height = `${String(Math.ceil(column.getBoundingClientRect().height))}px`;
  }
}

/**
 * A heading over three rows, in each layout. Each list is first held to the recipe's grid, so a
 * sheet that misses the recipe cannot pass.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: (["responsive", "inline"] as const).map((layout) =>
    columnsCase({
      name: `description-list-${layout}`,
      draw: (react, effect, theme) => {
        const options = { layout, dividers: true };
        const oracle = renderDescriptionListOracle(options, theme);
        react.append(oracle.host);
        const fixture = mountDescriptionList(options, effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="description-list-details"]',
      check: (sheet) => {
        wholeColumns();
        for (const list of document.querySelectorAll('[data-slot="description-list-content"]')) {
          expect(getComputedStyle(list).display, `${sheet}: the description list recipe`).toBe("grid");
        }
      },
    })
  ),
};
