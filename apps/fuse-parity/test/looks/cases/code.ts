import { expect } from "vitest";

import { mountCode } from "../../fixtures/effect/code";
import { renderCodeOracle } from "../../fixtures/react/code";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * A named snippet and an unnamed line. Row C stacks the React column above the Effect one, so a
 * column whose content ends at a fractional height would start the Effect column off the pixel grid
 * and draw its text at another subpixel offset. Both columns take a whole-pixel height that holds
 * the content.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "code",
      draw: (react, effect, theme) => {
        for (const side of [react, effect]) side.style.height = "140px";
        const oracle = renderCodeOracle(theme);
        react.append(oracle.host);
        const fixture = mountCode(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="code"]',
      check: (sheet) => {
        for (const element of document.querySelectorAll('pre[data-slot="code"]')) {
          expect(getComputedStyle(element).overflowY, `${sheet}: the code block's scroll box`).toBe("auto");
        }
      },
    }),
  ],
};
