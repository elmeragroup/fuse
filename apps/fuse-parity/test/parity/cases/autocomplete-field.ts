import { expect, vi } from "vitest";

import {
  AUTOCOMPLETE_FIELD_DEFAULTS,
  mountAutocompleteField,
} from "../../fixtures/effect/autocomplete-field";
import type { AutocompleteFieldFixtureOptions } from "../../fixtures/effect/autocomplete-field";
import {
  renderAutocompleteFieldOracle,
  submitAutocompleteFieldOracle,
} from "../../fixtures/react/autocomplete-field";
import { differenceCase, forCases } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { LABELLED_BY, SUBMIT_FOCUS } from "../shared-causes";
import { AUTOCOMPLETE_GATED_DATA } from "./autocomplete";

/** The frame around the autocomplete, the closed field box with its input and its buttons, and the status. */
const SLOTS = new Set([
  "field",
  "field-label",
  "field-description",
  "field-error",
  "input-group",
  "input-group-control",
  "input-group-addon",
  "input-group-button",
  "autocomplete-clear",
  "autocomplete-status",
]);

const STATES: ReadonlyArray<readonly [string, AutocompleteFieldFixtureOptions]> = [
  ["default", { ...AUTOCOMPLETE_FIELD_DEFAULTS, description: "Any fruit will do.", status: "1 fruit" }],
  ["empty", { ...AUTOCOMPLETE_FIELD_DEFAULTS, value: "" }],
  ["buttons", { ...AUTOCOMPLETE_FIELD_DEFAULTS, showTrigger: true, showClear: true }],
  ["disabled", { ...AUTOCOMPLETE_FIELD_DEFAULTS, disabled: true, showTrigger: true }],
  ["read-only", { ...AUTOCOMPLETE_FIELD_DEFAULTS, readOnly: true }],
  ["invalid", { ...AUTOCOMPLETE_FIELD_DEFAULTS, invalid: true, error: "Pick a fruit.", showTrigger: true }],
  [
    "required",
    {
      ...AUTOCOMPLETE_FIELD_DEFAULTS,
      value: "",
      required: true,
      invalid: true,
      requiredMessage: "Type a fruit first.",
    },
  ],
];

const NAMES = STATES.map(([state]) => `autocomplete-field/${state}`);

/** The cases whose input holds text, which the closed popup filters to one suggestion. */
const FILLED_CASES = STATES.filter(([, options]) => options.value !== "").map(
  ([state]) => `autocomplete-field/${state}`
);

/** The cases whose input is empty, so the closed popup holds every suggestion. */
const EMPTY = STATES.filter(([, options]) => options.value === "").map(
  ([state]) => `autocomplete-field/${state}`
);

/** The cases that draw the caret. */
const CARET = STATES.filter(([, options]) => options.showTrigger).map(
  ([state]) => `autocomplete-field/${state}`
);

/** The cases whose field is invalid. */
const INVALID = STATES.filter(([, options]) => options.invalid).map(
  ([state]) => `autocomplete-field/${state}`
);

const CARET_FIELD =
  "Base UI's Field wires every control inside it, the caret button included; the kit's Field wires the one control the field draws, the input, so the caret carries no field semantics, and the field writes only its data-invalid for the look";

const CARET_LABEL =
  "React Fuse empties the caret button's aria-labelledby so a Field.Label around it cannot override its aria-label; the button here takes no field wiring, so its aria-label names it";

const GROUP_INVALID =
  "Base UI's InputGroup carries its Field's invalid state; the kit's inputGroup part carries none, and both field boxes draw the invalid look from the input's aria-invalid";

const FILLED =
  "Base UI's Field marks its parts filled while the control holds a value; the kit's parts carry no field state";

const CLOSED_POPUP =
  "the kit keeps the closed popup, its list, its empty row, its options and its Dismiss button in the page, inside its hidden top-layer positioner; Base UI mounts them when the popup opens";

const VALIDATION_INPUT =
  "Base UI's Field draws a hidden validation input beside an autocomplete; the kit's input is the form control and validates itself";

const KIT_MARKER =
  "the kit's marker that ties a part to its autocomplete, for its anchor and its presses outside";

/**
 * The AutocompleteField in its frame, closed, in each of its states. React Fuse's form is submitted
 * for the required case, where the Effect consumer passes `invalid`.
 */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`AutocompleteField ${state}`, `autocomplete-field/${state}`, async (compare) => {
      const { host: oracle } = renderAutocompleteFieldOracle(options);
      const { host: effect } = mountAutocompleteField(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="input-group"]')).not.toBeNull();
        expect(oracle.querySelector('[data-slot="input-group"]')).not.toBeNull();
      });
      if (options.required) {
        submitAutocompleteFieldOracle(oracle);
        await vi.waitFor(() => {
          expect(oracle.querySelector('[data-slot="field-error"]')?.textContent).toBe(
            options.requiredMessage
          );
        });
      }
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {
    ...forCases(NAMES, 'input-group-control: aria-labelledby="→field-label" only in React', LABELLED_BY),
    ...forCases(CARET, 'input-group-button: aria-labelledby="" only in React', CARET_LABEL),
    ...forCases(INVALID, 'input-group: data-invalid="" only in React', GROUP_INVALID),
    'autocomplete-field/invalid input-group-button: aria-describedby="→field-error" only in React':
      CARET_FIELD,
    'autocomplete-field/invalid input-group-button: aria-invalid="true" only in React': CARET_FIELD,
  },
  recorded: {
    ...forCases(FILLED_CASES, "field > div: 1 in React, 6 in Effect", CLOSED_POPUP),
    ...forCases(EMPTY, "field > div: 1 in React, 8 in Effect", CLOSED_POPUP),
    ...forCases(NAMES, "field > span: 0 in React, 1 in Effect", CLOSED_POPUP),
    ...forCases(NAMES, "field > input: 1 in React, 0 in Effect", VALIDATION_INPUT),
    ...forCases(FILLED_CASES, 'input-group: data-filled="" only in React', FILLED),
    ...forCases(CARET, 'input-group-button: data-filled="" only in React', FILLED),
    ...forCases(NAMES, 'input-group: data-combobox-group="→?" only in Effect', KIT_MARKER),
    ...forCases(NAMES, 'input-group: data-combobox-inside="→?" only in Effect', KIT_MARKER),
    ...forCases(NAMES, 'input-group-control: data-combobox-input="→?" only in Effect', KIT_MARKER),
    ...forCases(NAMES, 'input-group-control: data-combobox-inside="→?" only in Effect', KIT_MARKER),
    ...forCases(CARET, 'input-group-button: data-combobox-trigger="→?" only in Effect', KIT_MARKER),
    ...forCases(CARET, 'input-group-button: data-combobox-inside="→?" only in Effect', KIT_MARKER),
    'autocomplete-field/buttons autocomplete-clear: data-combobox-inside="→?" only in Effect': KIT_MARKER,
    ...Object.fromEntries(
      ["field", "field-label", "field-error", "input-group", "input-group-control"].map((part) => [
        `autocomplete-field/required ${part}: data-focused="" only in React`,
        SUBMIT_FOCUS,
      ])
    ),
    'autocomplete-field/required input-group-control: data-required="" only in Effect':
      "the kit marks a required autocomplete's input; Base UI marks its hidden validation input alone",
  },
  idReferences: [
    "data-combobox-inside",
    "data-combobox-group",
    "data-combobox-input",
    "data-combobox-trigger",
  ],
  gatedData: AUTOCOMPLETE_GATED_DATA,
};
