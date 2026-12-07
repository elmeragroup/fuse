import { expect } from "vitest";

import { mountToggleGroup, TOGGLE_GROUP_DEFAULTS } from "../../fixtures/effect/toggle-group";
import type { ToggleGroupFixtureOptions } from "../../fixtures/effect/toggle-group";
import { renderToggleGroupOracle } from "../../fixtures/react/toggle-group";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const CASES: ReadonlyArray<readonly [string, ToggleGroupFixtureOptions]> = [
  ["segmented", { ...TOGGLE_GROUP_DEFAULTS, spacing: 0, variant: "outline" }],
  ["vertical", { ...TOGGLE_GROUP_DEFAULTS, orientation: "vertical", variant: "outline" }],
];

/**
 * The ToggleGroup joined into one segmented outline control, and spaced in a column. Zero differing
 * pixels proves the renderers match, not that either is styled, so each case first holds both
 * groups to the recipe: a flex root, and in the segmented group a first item with a square inner
 * corner, where a sheet that misses the recipe's classes leaves round or no corners.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: CASES.map(([name, options]) =>
    columnsCase({
      name: `toggle-group-${name}`,
      draw: (react, effect, theme) => {
        const oracle = renderToggleGroupOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountToggleGroup(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="toggle-group-item"]',
      check: (sheet) => {
        for (const group of document.querySelectorAll('[data-slot="toggle-group"]')) {
          expect(getComputedStyle(group).display, `${sheet}: the group recipe's display`).toBe("flex");
          const first = group.querySelector('[data-slot="toggle-group-item"]');
          if (first === null) throw new Error("expected an item");
          const corners = getComputedStyle(first);
          if (options.spacing === 0) {
            expect(Number.parseFloat(corners.borderTopLeftRadius), `${sheet}: outer corner`).toBeGreaterThan(
              0
            );
            expect(Number.parseFloat(corners.borderTopRightRadius), `${sheet}: inner corner`).toBe(0);
          } else {
            expect(Number.parseFloat(corners.borderTopRightRadius), `${sheet}: free corner`).toBeGreaterThan(
              0
            );
          }
        }
      },
    })
  ),
};
