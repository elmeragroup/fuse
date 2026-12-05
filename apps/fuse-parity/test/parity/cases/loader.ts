import { expect, vi } from "vitest";

import { mountLoader } from "../../fixtures/effect/loader";
import { renderLoaderOracle } from "../../fixtures/react/loader";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["loader"]);

/** Loaders named by their aria-label, by `label`, and by the default label. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Loader", "loader/default", async (compare) => {
      const { host: oracle } = renderLoaderOracle();
      const { host: effect } = mountLoader();
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="loader"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
