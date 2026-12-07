import { expect } from "vitest";

import { mountSpan } from "../../fixtures/effect/span";
import { renderSpanOracle } from "../../fixtures/react/span";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/** The truncated span's text, which `mountSpan` and `renderSpanOracle` both draw as a block in a 96px box. */
const TRUNCATED = "A note too long for its box";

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
        // The truncated span, found by its text in each column, so a lost `truncate` class still
        // finds it. Its box is narrower than its text, so only the recipe's ellipsis cuts it.
        const truncated = [...document.querySelectorAll<HTMLElement>('[data-slot="span"]')].filter(
          (element) => element.textContent === TRUNCATED
        );
        expect(truncated, `${sheet}: one truncated span per column`).toHaveLength(2);
        for (const element of truncated) {
          expect(element.scrollWidth, `${sheet}: the span overflows its box`).toBeGreaterThan(
            element.clientWidth
          );
          expect(getComputedStyle(element).textOverflow, `${sheet}: the span recipe's truncate axis`).toBe(
            "ellipsis"
          );
        }
      },
    }),
  ],
};
