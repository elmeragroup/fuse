import { expect } from "vitest";

import { mountToggle, TOGGLE_DEFAULTS } from "../../fixtures/effect/toggle";
import { renderToggleOracle } from "../../fixtures/react/toggle";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * The Toggle unpressed and pressed, in the outline variant. Zero differing pixels proves the
 * renderers match, not that either is styled, so each case first holds both toggles to the recipe:
 * `inline-flex`, and a pressed toggle filled, where a sheet that misses the recipe's classes leaves a
 * browser button.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [false, true].map((pressed) =>
    columnsCase({
      name: `toggle-${pressed ? "pressed" : "unpressed"}`,
      draw: (react, effect, theme) => {
        const options = { ...TOGGLE_DEFAULTS, pressed, variant: "outline" as const };
        const oracle = renderToggleOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountToggle(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="toggle"]',
      check: (sheet) => {
        for (const toggle of document.querySelectorAll('[data-slot="toggle"]')) {
          const style = getComputedStyle(toggle);
          expect(style.display, `${sheet}: the toggle recipe's display`).toBe("inline-flex");
          if (pressed)
            expect(style.backgroundColor, `${sheet}: the pressed fill`).not.toBe("rgba(0, 0, 0, 0)");
        }
      },
    })
  ),
};
