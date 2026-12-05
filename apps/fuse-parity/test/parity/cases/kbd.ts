import { expect, vi } from "vitest";

import { mountKbd } from "../../fixtures/effect/kbd";
import { renderKbdOracle } from "../../fixtures/react/kbd";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["kbd", "kbd-group"]);

/** A key cap and a combination. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Kbd", "kbd/default", async (compare) => {
      const { host: oracle } = renderKbdOracle();
      const { host: effect } = mountKbd();
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="kbd"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
