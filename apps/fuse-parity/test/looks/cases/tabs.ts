import { expect } from "vitest";

import { mountTabs, TABS_DEFAULTS } from "../../fixtures/effect/tabs";
import { renderTabsOracle } from "../../fixtures/react/tabs";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * The Tabs in each list variant, the first tab active above its panel. Zero differing pixels proves
 * the renderers match, not that either is styled, so each case first holds both to the recipe: the
 * list has its track padding, and the active tab of a default list is filled, where a sheet that misses
 * the recipe's classes leaves browser buttons.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: (["default", "line"] as const).map((variant) =>
    columnsCase({
      name: `tabs-${variant}`,
      draw: (react, effect, theme) => {
        const options = { ...TABS_DEFAULTS, variant };
        const oracle = renderTabsOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountTabs(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="tabs-content"]',
      check: (sheet) => {
        for (const list of document.querySelectorAll('[data-slot="tabs-list"]'))
          expect(getComputedStyle(list).paddingTop, `${sheet}: the list's track padding`).not.toBe("0px");
        if (variant === "default")
          for (const tab of document.querySelectorAll('[data-slot="tabs-trigger"][data-active]'))
            expect(getComputedStyle(tab).backgroundColor, `${sheet}: the active fill`).not.toBe(
              "rgba(0, 0, 0, 0)"
            );
      },
    })
  ),
};
