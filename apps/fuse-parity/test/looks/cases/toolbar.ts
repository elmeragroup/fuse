import { expect } from "vitest";

import { mountToolbar, TOOLBAR_DEFAULTS } from "../../fixtures/effect/toolbar";
import { renderToolbarOracle } from "../../fixtures/react/toolbar";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * The Toolbar in each orientation: a group of two ghost Buttons, a separator, a bare button and a
 * link. Zero differing pixels proves the renderers match, not that either is styled, so each case
 * first holds both bars to the recipe: a flex bar with a border, where a sheet that misses the
 * recipe's classes leaves a bare `<div>`.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: (["horizontal", "vertical"] as const).map((orientation) =>
    columnsCase({
      name: `toolbar-${orientation}`,
      draw: (react, effect, theme) => {
        const options = { ...TOOLBAR_DEFAULTS, orientation };
        const oracle = renderToolbarOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountToolbar(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="toolbar-separator"]',
      check: (sheet) => {
        for (const bar of document.querySelectorAll('[data-slot="toolbar"]')) {
          const style = getComputedStyle(bar);
          expect(style.display, `${sheet}: the bar recipe's display`).toBe("flex");
          expect(style.borderTopWidth, `${sheet}: the bar's border`).toBe("1px");
        }
      },
    })
  ),
};
