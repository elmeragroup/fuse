import { expect, vi } from "vitest";

import { mountText } from "../../fixtures/effect/text";
import { renderTextOracle } from "../../fixtures/react/text";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["text"]);

/** Paragraphs and a span, with the size, color and weight axes. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Text", "text/default", async (compare) => {
      const { host: oracle } = renderTextOracle();
      const { host: effect } = mountText();
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="text"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
