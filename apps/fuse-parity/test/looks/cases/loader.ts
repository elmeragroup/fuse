import { expect } from "vitest";

import { mountLoader } from "../../fixtures/effect/loader";
import { renderLoaderOracle } from "../../fixtures/react/loader";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Loaders named by their aria-label, by `label`, and by the default label. The spinner turns
 * forever, and row C waits for every animation to finish, so the case stops it on both sides at its
 * first frame.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "loader",
      draw: (react, effect, theme) => {
        const still = document.createElement("style");
        still.textContent = '[data-slot="loader"] svg { animation: none; }';
        document.head.append(still);
        const oracle = renderLoaderOracle(theme);
        react.append(oracle.host);
        const fixture = mountLoader(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
          still.remove();
        };
      },
      ready: '[data-slot="loader"]',
      check: (sheet) => {
        for (const element of document.querySelectorAll('[data-slot="loader"]')) {
          expect(getComputedStyle(element).display, `${sheet}: the loader recipe's centered region`).toBe(
            "flex"
          );
        }
      },
    }),
  ],
};
