import { expect, vi } from "vitest";

import { mountAccordion } from "../../fixtures/effect/accordion";
import { renderAccordionOracle } from "../../fixtures/react/accordion";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set([
  "accordion",
  "accordion-item",
  "accordion-header",
  "accordion-trigger",
  "accordion-content",
]);

const DATA_HIDDEN =
  "Base UI writes data-hidden on a closed item's root, header and trigger; the kit writes data-closed only, as both do";

/** The accordion with its first item open. */
export const parity: ParityModule = {
  order: 20,
  cases: [
    differenceCase("Accordion, first item open", "accordion/open", async (compare) => {
      const { host: oracle } = renderAccordionOracle(["shipping"]);
      const { host: effect } = mountAccordion(["shipping"]);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="accordion-content"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: {},
  recorded: {
    'accordion/open accordion-item #2: data-hidden="" only in React': DATA_HIDDEN,
    'accordion/open accordion-header #2: data-hidden="" only in React': DATA_HIDDEN,
    'accordion/open accordion-trigger #2: data-hidden="" only in React': DATA_HIDDEN,
  },
  idReferences: [],
  gatedData: [],
};
