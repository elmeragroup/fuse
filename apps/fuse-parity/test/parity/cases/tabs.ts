import { expect, vi } from "vitest";

import { mountTabs, TABS_DEFAULTS } from "../../fixtures/effect/tabs";
import type { TabsFixtureOptions } from "../../fixtures/effect/tabs";
import { renderTabsOracle } from "../../fixtures/react/tabs";
import { differenceCase, forParts, upTo } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["tabs", "tabs-list", "tabs-trigger", "tabs-content"]);

/** Base UI's marker for the item that holds a composite's tab stop. */
const BASE_UI_COMPOSITE = "Base UI's own marker for the composite item that holds the tab stop";

/** The `aria-disabled="false"` Base UI writes on each enabled tab, up to `count`. */
const ENABLED_TAB = (state: string, count: number) =>
  forParts(
    `${state} tabs-trigger`,
    upTo(count),
    'aria-disabled="false" only in React',
    'Base UI writes aria-disabled="false" on an enabled tab; the kit\'s tab writes aria-disabled only while disabled'
  );

const STATES: ReadonlyArray<readonly [string, TabsFixtureOptions]> = [
  ["default", TABS_DEFAULTS],
  ["line vertical", { ...TABS_DEFAULTS, value: "Password", orientation: "vertical", variant: "line" }],
  ["disabled tab", { ...TABS_DEFAULTS, disabled: "Billing" }],
];

/** The Tabs in each of its states. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`Tabs ${state}`, `tabs/${state}`, async (compare) => {
      const { host: oracle } = renderTabsOracle(options);
      const { host: effect } = mountTabs(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="tabs-trigger"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {
    ...ENABLED_TAB("tabs/default", 3),
    ...ENABLED_TAB("tabs/line vertical", 3),
    ...ENABLED_TAB("tabs/disabled tab", 2),
  },
  recorded: {
    'tabs/line vertical tabs-content: data-index="0" (React) / "1" (Effect)':
      "Base UI numbers a panel among the panels it has mounted; the kit numbers it by its tab's place in `tabs`. No Fuse class selects data-index",
    ...Object.fromEntries(
      [
        "tabs/default tabs-trigger #1",
        "tabs/line vertical tabs-trigger #2",
        "tabs/disabled tab tabs-trigger #1",
      ].map((part) => [`${part}: data-composite-item-active="" only in React`, BASE_UI_COMPOSITE])
    ),
  },
  idReferences: [],
  gatedData: [],
};
