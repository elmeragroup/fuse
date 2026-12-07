import { expect } from "vitest";

import { mountText } from "../../fixtures/effect/text";
import { renderTextOracle } from "../../fixtures/react/text";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Paragraphs and a span, with the size, color and weight axes. Row C stacks the React column above
 * the Effect one, so a column whose content ends at a fractional height would start the Effect
 * column off the pixel grid and draw its text at another subpixel offset. Both columns take a
 * whole-pixel height that holds the content.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "text",
      draw: (react, effect, theme) => {
        for (const side of [react, effect]) side.style.height = "140px";
        const oracle = renderTextOracle(theme);
        react.append(oracle.host);
        const fixture = mountText(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="text"]',
      check: (sheet) => {
        for (const element of document.querySelectorAll('span[data-slot="text"]')) {
          expect(getComputedStyle(element).fontWeight, `${sheet}: the text recipe's capped bold weight`).toBe(
            "500"
          );
        }
      },
    }),
  ],
};
