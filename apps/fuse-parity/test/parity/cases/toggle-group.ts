import { expect, vi } from "vitest";

import { mountToggleGroup, TOGGLE_GROUP_DEFAULTS } from "../../fixtures/effect/toggle-group";
import type { ToggleGroupFixtureOptions } from "../../fixtures/effect/toggle-group";
import { renderToggleGroupOracle } from "../../fixtures/react/toggle-group";
import { differenceCase, forParts, upTo } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["toggle-group", "toggle-group-item"]);

const STATES: ReadonlyArray<readonly [string, ToggleGroupFixtureOptions]> = [
  ["single", TOGGLE_GROUP_DEFAULTS],
  ["segmented", { ...TOGGLE_GROUP_DEFAULTS, spacing: 0, variant: "outline" }],
  [
    "vertical multiple",
    { ...TOGGLE_GROUP_DEFAULTS, orientation: "vertical", multiple: true, value: ["Left", "Right"] },
  ],
];

/**
 * The toggle group's layout and its items' pressed state, which their recipes select, wherever a
 * toggle group is drawn.
 */
export const TOGGLE_GROUP_GATED_DATA = ["data-spacing", "data-multiple", "data-pressed"];

/** The ToggleGroup in each of its layouts. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`ToggleGroup ${state}`, `toggle-group/${state}`, async (compare) => {
      const { host: oracle } = renderToggleGroupOracle(options);
      const { host: effect } = mountToggleGroup(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="toggle-group-item"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: Object.fromEntries(
    STATES.flatMap(([state]) =>
      Object.entries(
        forParts(
          `toggle-group/${state} toggle-group-item`,
          upTo(3),
          'aria-disabled="false" only in React',
          "Base UI's Toggle inside a group writes aria-disabled=\"false\" on an enabled item; the kit's item writes aria-disabled only to remove it, and the native disabled carries the state"
        )
      )
    )
  ),
  recorded: {},
  idReferences: [],
  gatedData: TOGGLE_GROUP_GATED_DATA,
};
