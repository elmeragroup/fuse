import { expect, vi } from "vitest";

import { mountSearchField, SEARCH_FIELD_DEFAULTS } from "../../fixtures/effect/search-field";
import type { SearchFieldFixtureOptions } from "../../fixtures/effect/search-field";
import { renderSearchFieldOracle, submitSearchFieldOracle } from "../../fixtures/react/search-field";
import { differenceCase, forCases } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { LABELLED_BY, SUBMIT_FOCUS } from "../shared-causes";
import { BUTTON_GATED_DATA } from "./button";

/** The frame, and the field box with its rails, its control and the clear button. */
const SLOTS = new Set([
  "field",
  "field-label",
  "field-description",
  "field-error",
  "input-group",
  "input-group-addon",
  "input-group-control",
  "button",
]);

const STATES: ReadonlyArray<readonly [string, SearchFieldFixtureOptions]> = [
  ["default", { ...SEARCH_FIELD_DEFAULTS, description: "By meter number." }],
  ["empty", { ...SEARCH_FIELD_DEFAULTS, value: "" }],
  ["sm", { ...SEARCH_FIELD_DEFAULTS, size: "sm" }],
  ["disabled", { ...SEARCH_FIELD_DEFAULTS, disabled: true }],
  ["read-only", { ...SEARCH_FIELD_DEFAULTS, readOnly: true }],
  ["invalid", { ...SEARCH_FIELD_DEFAULTS, invalid: true, error: "No meter matches." }],
  [
    "required",
    { ...SEARCH_FIELD_DEFAULTS, value: "", required: true, invalid: true, requiredMessage: "Enter a meter." },
  ],
];

/**
 * The SearchField in its frame, in each of its states, a required field's message included. React
 * Fuse's form is submitted for the required case, where the Effect consumer passes `invalid`.
 */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`SearchField ${state}`, `search-field/${state}`, async (compare) => {
      const { host: oracle } = renderSearchFieldOracle(options);
      const { host: effect } = mountSearchField(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="input-group-control"]')).not.toBeNull();
      });
      if (options.required) {
        submitSearchFieldOracle(oracle);
        await vi.waitFor(() => {
          expect(oracle.querySelector('[data-slot="field-error"]')?.textContent).toBe(
            options.requiredMessage
          );
        });
      }
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: forCases(
    STATES.map(([state]) => `search-field/${state}`),
    'input-group-control: aria-labelledby="→field-label" only in React',
    LABELLED_BY
  ),
  recorded: Object.fromEntries(
    ["field", "field-label", "field-error", "input-group-control"].map((part) => [
      `search-field/required ${part}: data-focused="" only in React`,
      SUBMIT_FOCUS,
    ])
  ),
  idReferences: [],
  gatedData: BUTTON_GATED_DATA,
};
