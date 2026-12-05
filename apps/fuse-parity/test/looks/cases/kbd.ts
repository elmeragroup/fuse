import { expect } from "vitest";

import { mountKbd } from "../../fixtures/effect/kbd";
import { renderKbdOracle } from "../../fixtures/react/kbd";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/** A key cap and a combination. */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "kbd",
      draw: (react, effect, theme) => {
        const oracle = renderKbdOracle(theme);
        react.append(oracle.host);
        const fixture = mountKbd(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="kbd"]',
      check: (sheet) => {
        for (const element of document.querySelectorAll('kbd[data-slot="kbd"]')) {
          expect(getComputedStyle(element).height, `${sheet}: the kbd recipe's 20px cap`).toBe("20px");
        }
      },
    }),
  ],
};
