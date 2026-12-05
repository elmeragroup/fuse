import { expect, vi } from "vitest";

import { mountDescriptionList } from "../../fixtures/effect/description-list";
import type { DescriptionListFixtureOptions } from "../../fixtures/effect/description-list";
import { renderDescriptionListOracle } from "../../fixtures/react/description-list";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set([
  "description-list",
  "description-list-heading",
  "description-list-content",
  "description-list-item",
  "description-list-term",
  "description-list-details",
]);

const STATES: ReadonlyArray<readonly [string, DescriptionListFixtureOptions]> = [
  ["responsive", { layout: "responsive", dividers: true }],
  ["no-dividers", { layout: "responsive", dividers: false }],
  ["inline", { layout: "inline", dividers: true }],
];

/** A heading over three rows, in each layout and without rules. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`DescriptionList ${state}`, `description-list/${state}`, async (compare) => {
      const { host: oracle } = renderDescriptionListOracle(options);
      const { host: effect } = mountDescriptionList(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="description-list-details"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: ["data-layout", "data-dividers"],
};
