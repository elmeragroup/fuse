import { expect, vi } from "vitest";

import { mountTextField } from "../../fixtures/effect/form-controls";
import { renderTextFieldOracle } from "../../fixtures/react/form-controls";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { LABELLED_BY } from "../shared-causes";

/** The parts of the Form, Field, Input and Button that the text field fixture draws. */
const SLOTS = new Set([
  "form",
  "field",
  "field-label",
  "input",
  "field-description",
  "field-error",
  "button",
]);

const STATES = [
  ["valid", false],
  ["invalid", true],
] as const;

/** The Form, Field, Input and Button, valid and invalid. */
export const parity: ParityModule = {
  order: 30,
  cases: STATES.map(([state, invalid]) =>
    differenceCase(`Form, Field, Input and Button, ${state}`, `text-field/${state}`, async (compare) => {
      const { host: oracle } = renderTextFieldOracle({ invalid });
      const { host: effect } = mountTextField({ invalid });
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="input"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {
    'text-field/valid input: aria-labelledby="→field-label" only in React': LABELLED_BY,
    'text-field/invalid input: aria-labelledby="→field-label" only in React': LABELLED_BY,
  },
  recorded: {},
  idReferences: [],
  gatedData: [],
};
