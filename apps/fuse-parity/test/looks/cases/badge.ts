import { expect } from "vitest";

import { mountBadges } from "../../fixtures/effect/badge";
import { renderBadgesOracle } from "../../fixtures/react/badge";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * A row of badges across the variant families and the sizes. Each badge is first held to the
 * recipe's inline-flex box and 1px border, so a sheet that misses the recipe cannot pass.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "badge-variants",
      draw: (react, effect, theme) => {
        const oracle = renderBadgesOracle(theme);
        react.append(oracle.host);
        const fixture = mountBadges(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="badge"]',
      check: (sheet) => {
        for (const badge of document.querySelectorAll('[data-slot="badge"]')) {
          const style = getComputedStyle(badge);
          expect(style.display, `${sheet}: the badge recipe's box`).toBe("inline-flex");
          expect(style.borderTopWidth, `${sheet}: the badge recipe's border`).toBe("1px");
        }
      },
    }),
  ],
};
