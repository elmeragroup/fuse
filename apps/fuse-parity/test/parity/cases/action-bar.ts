import { expect, vi } from "vitest";

import { mountActionBar, ACTION_BAR_DEFAULTS } from "../../fixtures/effect/action-bar";
import type { ActionBarFixtureOptions } from "../../fixtures/effect/action-bar";
import { renderActionBarOracle } from "../../fixtures/react/action-bar";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

/** The cause of the toolbar buttons' `aria-disabled` difference. */
const KIT_TOOLBAR_ARIA_DISABLED =
  "The kit's Toolbar writes `aria-disabled` only on a disabled, focusable item; Base UI writes `false` on every enabled one, which assistive technology reads as no state.";

const BAR_MARKER =
  "the region's mount finds its bar by this private marker, the presence's own key, so a bar whose data-slot the consumer renames still settles its exit; React Fuse holds the bar in a ref";

const SLOTS = new Set([
  "action-bar-status",
  "action-bar-positioner",
  "action-bar",
  "action-bar-count",
  "action-bar-clear",
  "action-bar-button",
  "action-bar-button-label",
  "action-bar-separator",
]);

const STATES: ReadonlyArray<readonly [string, ActionBarFixtureOptions]> = [
  ["open", ACTION_BAR_DEFAULTS],
  ["closed", { count: 0 }],
];

/** The ActionBar in each of its states. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`ActionBar ${state}`, `action-bar/${state}`, async (compare) => {
      const { host: oracle } = renderActionBarOracle(options);
      const { host: effect } = mountActionBar(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="action-bar-status"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {
    'action-bar/open action-bar-button #1: aria-disabled="false" only in React': KIT_TOOLBAR_ARIA_DISABLED,
    'action-bar/open action-bar-button #2: aria-disabled="false" only in React': KIT_TOOLBAR_ARIA_DISABLED,
    'action-bar/open action-bar-clear: aria-disabled="false" only in React': KIT_TOOLBAR_ARIA_DISABLED,
  },
  recorded: { 'action-bar/open action-bar: data-fuse-action-bar="→?" only in Effect': BAR_MARKER },
  // The bar marker carries a generated key, which names no element.
  idReferences: ["data-fuse-action-bar"],
  gatedData: [],
};
