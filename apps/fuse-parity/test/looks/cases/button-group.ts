import { expect } from "vitest";

import { mountButtonGroup, BUTTON_GROUP_DEFAULTS } from "../../fixtures/effect/button-group";
import type { ButtonGroupFixtureOptions } from "../../fixtures/effect/button-group";
import { renderButtonGroupOracle } from "../../fixtures/react/button-group";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const STATES: ReadonlyArray<readonly [string, ButtonGroupFixtureOptions]> = [
  ["horizontal", BUTTON_GROUP_DEFAULTS],
  ["vertical", { orientation: "vertical" }],
];

/**
 * The ButtonGroup along each axis. Zero differing pixels proves the renderers match, not that either is styled, so each case
 * first holds both sides to the recipe: the group lays its segments out as a `flex` row or column, where a sheet that misses the recipe leaves them as block boxes.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `button-group-${state}`,
      draw: (react, effect, theme) => {
        const oracle = renderButtonGroupOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountButtonGroup(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="button-group"]',
      check: (sheet) => {
        for (const group of document.querySelectorAll('[data-slot="button-group"]'))
          expect(getComputedStyle(group).display, `${sheet}: the group recipe`).toBe("flex");
      },
    })
  ),
};
