import { expect, vi } from "vitest";

import { mountBadges } from "../../fixtures/effect/badge";
import { renderBadgesOracle } from "../../fixtures/react/badge";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["badge"]);

/** A row of badges across the variant families and the sizes. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Badge, variants and sizes", "badge/variants", async (compare) => {
      const { host: oracle } = renderBadgesOracle();
      const { host: effect } = mountBadges();
      await vi.waitFor(() => {
        expect(effect.querySelectorAll('[data-slot="badge"]')).toHaveLength(4);
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
