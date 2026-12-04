import { expect, vi } from "vitest";

import { mountSelectField, SELECT_FIELD_DEFAULTS } from "../../fixtures/effect/select-field";
import type { SelectFieldFixtureOptions } from "../../fixtures/effect/select-field";
import { renderSelectFieldOracle, submitSelectFieldOracle } from "../../fixtures/react/select-field";
import { differenceCase, forCases } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { SUBMIT_FOCUS } from "../shared-causes";

/** The frame around the select, and the select's closed trigger and value. */
const SLOTS = new Set([
  "field",
  "field-label",
  "field-description",
  "field-error",
  "select-trigger",
  "select-value",
]);

const STATES: ReadonlyArray<readonly [string, SelectFieldFixtureOptions]> = [
  ["default", { ...SELECT_FIELD_DEFAULTS, description: "You can change plan later." }],
  ["placeholder", { ...SELECT_FIELD_DEFAULTS, value: null }],
  ["disabled", { ...SELECT_FIELD_DEFAULTS, disabled: true }],
  ["read-only", { ...SELECT_FIELD_DEFAULTS, readOnly: true }],
  ["invalid", { ...SELECT_FIELD_DEFAULTS, invalid: true, error: "Pick a plan." }],
  ["sm", { ...SELECT_FIELD_DEFAULTS, size: "sm" }],
  [
    "required",
    {
      ...SELECT_FIELD_DEFAULTS,
      value: null,
      required: true,
      invalid: true,
      requiredMessage: "Choose a plan first.",
    },
  ],
];

const NAMES = STATES.map(([state]) => `select-field/${state}`);

/** The cases with an option selected, whose closed popup draws the selected option's check. */
const SELECTED = STATES.filter(([, options]) => options.value !== null).map(
  ([state]) => `select-field/${state}`
);

/** The cases with nothing selected. */
const EMPTY = STATES.filter(([, options]) => options.value === null).map(
  ([state]) => `select-field/${state}`
);

/** The cases whose field is invalid. */
const INVALID = STATES.filter(([, options]) => options.invalid).map(([state]) => `select-field/${state}`);

const OWN_LABEL =
  "the kit's select label is a <div> that names the trigger through its aria-labelledby, as the kit's Select documents for a field; React Fuse's Field.Label is a <label for> the trigger";

const CLOSED_POPUP =
  "the kit keeps the closed popup, its list and its options in the page, inside its hidden top-layer positioner; Base UI mounts them when the popup opens";

const HIDDEN_INPUT =
  "Base UI's hidden validation input carries the Field's description, invalid state and Fuse's choice mark; the kit's hidden form input is aria-hidden and carries none, and the consumer's Validation rule words a missing choice";

const FILLED =
  "Base UI's Field marks its label filled while the control holds a value; the kit's select label carries no field state, and the field writes only data-invalid and data-disabled on it";

/**
 * The SelectField in its frame, closed, in each of its states. React Fuse's form is submitted for
 * the required case, where the Effect consumer passes `invalid`.
 */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`SelectField ${state}`, `select-field/${state}`, async (compare) => {
      const { host: oracle } = renderSelectFieldOracle(options);
      const { host: effect } = mountSelectField(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="select-trigger"]')).not.toBeNull();
        expect(oracle.querySelector('[data-slot="select-trigger"]')).not.toBeNull();
      });
      if (options.required) {
        submitSelectFieldOracle(oracle);
        await vi.waitFor(() => {
          expect(oracle.querySelector('[data-slot="field-error"]')?.textContent).toBe(
            options.requiredMessage
          );
        });
      }
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: forCases(NAMES, "field-label: tag label (React) / div (Effect)", OWN_LABEL),
  recorded: {
    ...forCases(NAMES, 'field-label: for="→select-trigger" only in React', OWN_LABEL),
    ...forCases(SELECTED, 'field-label: data-filled="" only in React', FILLED),
    ...forCases(NAMES, "field > div: 1 in React, 11 in Effect", CLOSED_POPUP),
    ...forCases(SELECTED, "field > span: 0 in React, 3 in Effect", CLOSED_POPUP),
    ...forCases(EMPTY, "field > span: 0 in React, 2 in Effect", CLOSED_POPUP),
    ...forCases(SELECTED, "field > svg: 0 in React, 1 in Effect", CLOSED_POPUP),
    ...forCases(SELECTED, "field > path: 0 in React, 1 in Effect", CLOSED_POPUP),
    ...forCases(
      NAMES,
      'select-value: data-select-value="" only in Effect',
      "the kit's marker for the trigger's value, which it lines up with the selected option's text"
    ),
    ...forCases(NAMES, 'field > input: data-fuse-control="choice" only in React', HIDDEN_INPUT),
    'select-field/default field > input: aria-describedby="→field-description" only in React': HIDDEN_INPUT,
    ...forCases(INVALID, 'field > input: aria-describedby="→field-error" only in React', HIDDEN_INPUT),
    ...forCases(INVALID, 'field > input: aria-invalid="true" only in React', HIDDEN_INPUT),
    'select-field/required select-trigger: data-required="" only in Effect':
      "the kit marks a required select's trigger; Base UI marks its hidden input alone",
    ...Object.fromEntries(
      ["field", "field-label", "field-error", "select-trigger"].map((part) => [
        `select-field/required ${part}: data-focused="" only in React`,
        SUBMIT_FOCUS,
      ])
    ),
  },
  idReferences: [],
  gatedData: [],
};
