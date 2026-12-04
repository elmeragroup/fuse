import { expect } from "vitest";

import { mountActionBar, ACTION_BAR_DEFAULTS } from "../../fixtures/effect/action-bar";
import type { ActionBarFixtureOptions } from "../../fixtures/effect/action-bar";
import { renderActionBarOracle } from "../../fixtures/react/action-bar";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const STATES: ReadonlyArray<readonly [string, ActionBarFixtureOptions]> = [["open", ACTION_BAR_DEFAULTS]];

/**
 * The ActionBar over three selected rows. Zero differing pixels proves the renderers match, not that either is styled, so each case
 * first holds both sides to the recipe: the positioner places the bar absolutely, which a sheet that misses the recipe leaves in the flow.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `action-bar-${state}`,
      draw: (react, effect, theme) => {
        const oracle = renderActionBarOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountActionBar(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="action-bar"]',
      check: (sheet) => {
        for (const positioner of document.querySelectorAll('[data-slot="action-bar-positioner"]'))
          expect(getComputedStyle(positioner).position, `${sheet}: the positioner recipe`).toBe("absolute");
      },
    })
  ),
};
