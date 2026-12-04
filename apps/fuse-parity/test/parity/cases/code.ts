import { expect, vi } from "vitest";

import { mountCode } from "../../fixtures/effect/code";
import { renderCodeOracle } from "../../fixtures/react/code";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["code"]);

/** A named snippet and an unnamed line. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Code", "code/default", async (compare) => {
      const { host: oracle } = renderCodeOracle();
      const { host: effect } = mountCode();
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="code"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
