import { expect, vi } from "vitest";

import { mountSpan } from "../../fixtures/effect/span";
import { renderSpanOracle } from "../../fixtures/react/span";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["span"]);

/** Spans at two sizes and a truncated one. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Span", "span/default", async (compare) => {
      const { host: oracle } = renderSpanOracle();
      const { host: effect } = mountSpan();
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="span"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
