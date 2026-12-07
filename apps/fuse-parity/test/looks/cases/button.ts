import { expect } from "vitest";

import { mountPendingButton } from "../../fixtures/effect/button";
import { renderPendingButtonOracle } from "../../fixtures/react/button";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Stops the pending spinner on both sides, so the glyph holds still at its start and `settled` has
 * no endless animation to wait for.
 *
 * @returns What removes the rule.
 */
export const stillSpinner = (): (() => void) => {
  const still = document.createElement("style");
  still.textContent = '[data-slot="button-pending-indicator"] svg { animation: none !important; }';
  document.head.append(still);
  return () => still.remove();
};

/**
 * A pending Button, its spinner at the leading edge. Each button is first held to the recipe's
 * disabled face, so a sheet that misses the recipe cannot pass.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "button-pending",
      draw: (react, effect, theme) => {
        const moving = stillSpinner();
        const oracle = renderPendingButtonOracle(theme);
        react.append(oracle.host);
        const fixture = mountPendingButton(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
          moving();
        };
      },
      ready: '[data-slot="button-pending-indicator"] svg',
      subject: '[data-slot="button"]',
      check: (sheet) => {
        for (const button of document.querySelectorAll('[data-slot="button"]')) {
          expect(getComputedStyle(button).opacity, `${sheet}: the pending button's disabled face`).toBe(
            "0.5"
          );
        }
      },
    }),
  ],
};
