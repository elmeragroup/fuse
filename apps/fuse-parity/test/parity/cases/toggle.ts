import { expect, vi } from "vitest";

import { mountToggle, TOGGLE_DEFAULTS } from "../../fixtures/effect/toggle";
import type { ToggleFixtureOptions } from "../../fixtures/effect/toggle";
import { renderToggleOracle } from "../../fixtures/react/toggle";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["toggle"]);

const STATES: ReadonlyArray<readonly [string, ToggleFixtureOptions]> = [
  ["off", TOGGLE_DEFAULTS],
  ["on", { ...TOGGLE_DEFAULTS, pressed: true, variant: "outline" }],
  ["disabled", { ...TOGGLE_DEFAULTS, pressed: true, disabled: true }],
];

/** The Toggle in each of its states. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`Toggle ${state}`, `toggle/${state}`, async (compare) => {
      const { host: oracle } = renderToggleOracle(options);
      const { host: effect } = mountToggle(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="toggle"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  // The toggle recipe selects it.
  gatedData: ["data-pressed"],
};
