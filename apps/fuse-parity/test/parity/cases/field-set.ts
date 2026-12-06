import { expect, vi } from "vitest";

import { FIELD_SET_DEFAULTS, mountFieldSet } from "../../fixtures/effect/field-set";
import type { FieldSetFixtureOptions } from "../../fixtures/effect/field-set";
import { renderFieldSetOracle } from "../../fixtures/react/field-set";
import { differenceCase, forCases } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { LABELLED_BY } from "../shared-causes";

const NAMES = ["wide", "narrow", "disabled"].map((state) => `field-set/${state}`);

/** The set, its legend and description, the group, and each field's own parts. */
const SLOTS = new Set([
  "field-set",
  "field-legend",
  "field-description",
  "field-group",
  "field",
  "field-label",
  "input",
]);

const STATES: ReadonlyArray<readonly [string, FieldSetFixtureOptions]> = [
  ["wide", FIELD_SET_DEFAULTS],
  ["narrow", { ...FIELD_SET_DEFAULTS, width: 320 }],
  ["disabled", { ...FIELD_SET_DEFAULTS, disabled: true }],
];

/** The FieldSet and FieldGroup, wide, narrow and disabled. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`FieldSet ${state}`, `field-set/${state}`, async (compare) => {
      const { host: oracle } = renderFieldSetOracle(options);
      const { host: effect } = mountFieldSet(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="field-group"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {
    ...forCases(NAMES, 'input #1: aria-labelledby="→field-label #1" only in React', LABELLED_BY),
    ...forCases(NAMES, 'input #2: aria-labelledby="→field-label #2" only in React', LABELLED_BY),
    ...forCases(
      NAMES,
      'field-set: aria-labelledby="→field-legend #2" (React) / "→field-legend #1" (Effect)',
      "Base UI's Fieldset takes its name from the last legend drawn inside it, here the Tax legend of the second field; the kit's fieldset takes the set's own Billing legend"
    ),
  },
  recorded: {},
  idReferences: [],
  gatedData: ["data-variant", "data-orientation"],
};
