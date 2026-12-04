import { expect } from "vitest";

import { mountSpan } from "../../fixtures/effect/span";
import { renderSpanOracle } from "../../fixtures/react/span";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Spans at two sizes and a truncated one. Row C stacks the React column above the Effect one, so a
 * column whose content ends at a fractional height would start the Effect column off the pixel grid
 * and draw its text at another subpixel offset. Both columns take a whole-pixel height that holds
 * the content.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "span",
      draw: (react, effect, theme) => {
        for (const side of [react, effect]) side.style.height = "100px";
        const oracle = renderSpanOracle(theme);
        react.append(oracle.host);
        const fixture = mountSpan(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="span"]',
      check: (sheet) => {
        for (const element of document.querySelectorAll('.truncate[data-slot="span"]')) {
          expect(getComputedStyle(element).textOverflow, `${sheet}: the span recipe's truncate axis`).toBe(
            "ellipsis"
          );
        }
      },
    }),
  ],
};
