import { expect, vi } from "vitest";

import { mountHeading } from "../../fixtures/effect/heading";
import { renderHeadingOracle } from "../../fixtures/react/heading";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["heading"]);

/** Headings at levels 1 to 4, with the size, weight, uppercase and color axes. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Heading", "heading/default", async (compare) => {
      const { host: oracle } = renderHeadingOracle();
      const { host: effect } = mountHeading();
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="heading"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
