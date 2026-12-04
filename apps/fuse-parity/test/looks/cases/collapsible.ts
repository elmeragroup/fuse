import { expect } from "vitest";

import { COLLAPSIBLE_DEFAULTS, mountCollapsible } from "../../fixtures/effect/collapsible";
import { renderCollapsibleOracle } from "../../fixtures/react/collapsible";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * The Collapsible open, its trigger above its panel. Zero differing pixels proves the renderers
 * match, not that either is styled, so the case first holds both panels to the shared height
 * transition: `overflow: hidden`, where a sheet that misses it leaves the panel unclipped.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "collapsible-open",
      draw: (react, effect, theme) => {
        const options = { ...COLLAPSIBLE_DEFAULTS, open: true };
        const oracle = renderCollapsibleOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountCollapsible(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="collapsible-content"]',
      check: (sheet) => {
        for (const panel of document.querySelectorAll('[data-slot="collapsible-content"]'))
          expect(getComputedStyle(panel).overflow, `${sheet}: the panel's clip`).toBe("hidden");
      },
    }),
  ],
};
