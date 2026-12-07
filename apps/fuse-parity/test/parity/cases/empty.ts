import { expect, vi } from "vitest";

import { mountEmpty } from "../../fixtures/effect/empty";
import { renderEmptyOracle } from "../../fixtures/react/empty";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set([
  "empty",
  "empty-header",
  "empty-media",
  "empty-title",
  "empty-description",
  "empty-content",
]);

/** An outlined empty state with every part. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Empty", "empty/default", async (compare) => {
      const { host: oracle } = renderEmptyOracle();
      const { host: effect } = mountEmpty();
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="empty"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
