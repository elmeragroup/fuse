import { expect } from "vitest";

import { mountSwitch, SWITCH_DEFAULTS } from "../../fixtures/effect/form-controls";
import { renderSwitchOracle } from "../../fixtures/react/form-controls";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * The Switch off and on. Zero differing pixels proves the renderers match, not that either is
 * styled, so each case first holds both tracks to the recipe's 18.4px height: a sheet that misses
 * the recipes' classes leaves both at their content height.
 */
export const looks: LooksModule = {
  order: 10,
  cases: [false, true].map((checked) =>
    columnsCase({
      name: `switch-${checked ? "on" : "off"}`,
      draw: (react, effect, theme) => {
        const oracle = renderSwitchOracle({ ...SWITCH_DEFAULTS, checked }, theme);
        react.append(oracle.host);
        const adapter = mountSwitch({ ...SWITCH_DEFAULTS, checked }, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="switch"]',
      check: (sheet) => {
        for (const track of document.querySelectorAll('[data-slot="switch"]')) {
          const height = Number.parseFloat(getComputedStyle(track).height);
          expect(Math.abs(height - 18.4), `${sheet}: the switch recipe's height`).toBeLessThan(0.05);
        }
      },
    })
  ),
};
