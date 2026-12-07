import { expect } from "vitest";

import { mountEmpty } from "../../fixtures/effect/empty";
import { renderEmptyOracle } from "../../fixtures/react/empty";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * An outlined empty state with every part. Row C stacks the React column above the Effect one, so a
 * column whose content ends at a fractional height would start the Effect column off the pixel grid
 * and draw its text at another subpixel offset. Both columns take a whole-pixel height that holds
 * the content.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "empty",
      draw: (react, effect, theme) => {
        for (const side of [react, effect]) side.style.height = "260px";
        const oracle = renderEmptyOracle(theme);
        react.append(oracle.host);
        const fixture = mountEmpty(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="empty"]',
      check: (sheet) => {
        for (const element of document.querySelectorAll('[data-slot="empty-media"]')) {
          expect(getComputedStyle(element).width, `${sheet}: the empty recipe's icon box`).toBe("40px");
        }
      },
    }),
  ],
};
