import { expect } from "vitest";

import { mountHeading } from "../../fixtures/effect/heading";
import { renderHeadingOracle } from "../../fixtures/react/heading";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Headings at levels 1 to 4, with the size, weight, uppercase and color axes. Row C stacks the
 * React column above the Effect one, so a column whose content ends at a fractional height would
 * start the Effect column off the pixel grid and draw its text at another subpixel offset. Both
 * columns take a whole-pixel height that holds the content.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "heading",
      draw: (react, effect, theme) => {
        for (const side of [react, effect]) side.style.height = "140px";
        const oracle = renderHeadingOracle(theme);
        react.append(oracle.host);
        const fixture = mountHeading(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="heading"]',
      check: (sheet) => {
        for (const element of document.querySelectorAll('h4[data-slot="heading"]')) {
          expect(
            getComputedStyle(element).textTransform,
            `${sheet}: the heading recipe's uppercase axis`
          ).toBe("uppercase");
        }
      },
    }),
  ],
};
