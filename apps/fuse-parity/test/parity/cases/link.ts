import { expect, vi } from "vitest";

import { mountLink } from "../../fixtures/effect/link";
import { renderLinkOracle } from "../../fixtures/react/link";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["link"]);

/** Links in a sentence with each underline and two colors. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Link", "link/default", async (compare) => {
      const { host: oracle } = renderLinkOracle();
      const { host: effect } = mountLink();
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="link"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
