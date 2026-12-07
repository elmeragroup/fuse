import { expect, vi } from "vitest";

import { mountCollapsible, COLLAPSIBLE_DEFAULTS } from "../../fixtures/effect/collapsible";
import type { CollapsibleFixtureOptions } from "../../fixtures/effect/collapsible";
import { renderCollapsibleOracle } from "../../fixtures/react/collapsible";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["collapsible", "collapsible-trigger", "collapsible-content"]);

const STATES: ReadonlyArray<readonly [string, CollapsibleFixtureOptions]> = [
  ["closed", COLLAPSIBLE_DEFAULTS],
  ["open", { ...COLLAPSIBLE_DEFAULTS, open: true }],
  ["disabled", { ...COLLAPSIBLE_DEFAULTS, disabled: true }],
];

/** The Collapsible in each of its states. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`Collapsible ${state}`, `collapsible/${state}`, async (compare) => {
      const { host: oracle } = renderCollapsibleOracle(options);
      const { host: effect } = mountCollapsible(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="collapsible-trigger"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
