import { expect, vi } from "vitest";

import { COMBOBOX_FIELD_DEFAULTS, mountComboboxField } from "../../fixtures/effect/combobox-field";
import type { ComboboxFieldFixtureOptions } from "../../fixtures/effect/combobox-field";
import { renderComboboxFieldOracle, submitComboboxFieldOracle } from "../../fixtures/react/combobox-field";
import { differenceCase, forCases } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { LABELLED_BY, SUBMIT_FOCUS } from "../shared-causes";
import { COMBOBOX_GATED_DATA } from "./combobox";

/** The frame around the combobox, and the closed field box with its input and its buttons. */
const SLOTS = new Set([
  "field",
  "field-label",
  "field-description",
  "field-error",
  "input-group",
  "input-group-control",
  "input-group-addon",
  "input-group-button",
  "combobox-clear",
]);

const STATES: ReadonlyArray<readonly [string, ComboboxFieldFixtureOptions]> = [
  ["default", { ...COMBOBOX_FIELD_DEFAULTS, description: "Pick one fruit." }],
  ["empty", { ...COMBOBOX_FIELD_DEFAULTS, value: null }],
  ["clear", { ...COMBOBOX_FIELD_DEFAULTS, showClear: true }],
  ["disabled", { ...COMBOBOX_FIELD_DEFAULTS, disabled: true }],
  ["read-only", { ...COMBOBOX_FIELD_DEFAULTS, readOnly: true }],
  ["invalid", { ...COMBOBOX_FIELD_DEFAULTS, invalid: true, error: "Pick a fruit." }],
  [
    "required",
    {
      ...COMBOBOX_FIELD_DEFAULTS,
      value: null,
      required: true,
      invalid: true,
      requiredMessage: "Choose a fruit first.",
    },
  ],
];

const NAMES = STATES.map(([state]) => `combobox-field/${state}`);

/** The cases with an option selected, whose closed popup draws the selected option's check. */
const SELECTED = STATES.filter(([, options]) => options.value !== null).map(
  ([state]) => `combobox-field/${state}`
);

/** The cases with nothing selected. */
const EMPTY = STATES.filter(([, options]) => options.value === null).map(
  ([state]) => `combobox-field/${state}`
);

/** The cases whose field is invalid. */
const INVALID = STATES.filter(([, options]) => options.invalid).map(([state]) => `combobox-field/${state}`);

const CARET_LABEL =
  "React Fuse empties the caret button's aria-labelledby so a Field.Label around it cannot override its aria-label; the button here takes no field wiring, so its aria-label names it";

const CARET_FIELD =
  "Base UI's Field wires every control inside it, the caret button included; the kit's Field wires the one control the field draws, the input, so the caret carries no field semantics, and the field writes only its data-invalid for the look";

const GROUP_INVALID =
  "Base UI's InputGroup carries its Field's invalid state; the kit's inputGroup part carries none, and both field boxes draw the invalid look from the input's aria-invalid";

const FILLED =
  "Base UI's Field marks its parts filled while the control holds a value; the kit's parts carry no field state";

const CLOSED_POPUP =
  "the kit keeps the closed popup, its list, its empty row and its options in the page, inside its hidden top-layer positioner; Base UI mounts them when the popup opens";

const FORM_SPAN =
  "the kit wraps a named combobox's input in a display: contents span beside its hidden input, inside the field box; Base UI's hidden input is the field's child";

const KIT_MARKER =
  "the kit's marker that ties a part to its combobox, for its anchor and its presses outside";

/**
 * The ComboboxField in its frame, closed, in each of its states. React Fuse's form is submitted for
 * the required case, where the Effect consumer passes `invalid`.
 */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`ComboboxField ${state}`, `combobox-field/${state}`, async (compare) => {
      const { host: oracle } = renderComboboxFieldOracle(options);
      const { host: effect } = mountComboboxField(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="input-group"]')).not.toBeNull();
        expect(oracle.querySelector('[data-slot="input-group"]')).not.toBeNull();
      });
      if (options.required) {
        submitComboboxFieldOracle(oracle);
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
    ...forCases(NAMES, 'input-group-button: aria-labelledby="" only in React', CARET_LABEL),
    ...forCases(NAMES, 'input-group-control: aria-labelledby="→field-label" only in React', LABELLED_BY),
    'combobox-field/default input-group-button: aria-describedby="→field-description" only in React':
      CARET_FIELD,
    ...forCases(INVALID, 'input-group-button: aria-describedby="→field-error" only in React', CARET_FIELD),
    ...forCases(INVALID, 'input-group-button: aria-invalid="true" only in React', CARET_FIELD),
    ...forCases(INVALID, 'input-group: data-invalid="" only in React', GROUP_INVALID),
  },
  recorded: {
    ...forCases(NAMES, "field > div: 1 in React, 8 in Effect", CLOSED_POPUP),
    ...forCases(SELECTED, "field > span: 0 in React, 2 in Effect", CLOSED_POPUP),
    ...forCases(EMPTY, "field > span: 0 in React, 1 in Effect", CLOSED_POPUP),
    ...forCases(SELECTED, "field > svg: 0 in React, 1 in Effect", CLOSED_POPUP),
    ...forCases(SELECTED, "field > path: 0 in React, 1 in Effect", CLOSED_POPUP),
    ...forCases(NAMES, "field > input: 1 in React, 0 in Effect", FORM_SPAN),
    ...forCases(NAMES, "input-group > input: 0 in React, 1 in Effect", FORM_SPAN),
    ...forCases(NAMES, "input-group > span: 0 in React, 1 in Effect", FORM_SPAN),
    ...forCases(SELECTED, 'input-group: data-filled="" only in React', FILLED),
    ...forCases(SELECTED, 'input-group-button: data-filled="" only in React', FILLED),
    ...forCases(NAMES, 'input-group: data-combobox-group="→?" only in Effect', KIT_MARKER),
    ...forCases(NAMES, 'input-group: data-combobox-inside="→?" only in Effect', KIT_MARKER),
    ...forCases(NAMES, 'input-group-control: data-combobox-input="→?" only in Effect', KIT_MARKER),
    ...forCases(NAMES, 'input-group-control: data-combobox-inside="→?" only in Effect', KIT_MARKER),
    ...forCases(NAMES, 'input-group-button: data-combobox-trigger="→?" only in Effect', KIT_MARKER),
    ...forCases(NAMES, 'input-group-button: data-combobox-inside="→?" only in Effect', KIT_MARKER),
    'combobox-field/clear combobox-clear: data-combobox-inside="→?" only in Effect': KIT_MARKER,
    ...Object.fromEntries(
      ["field", "field-label", "field-error", "input-group", "input-group-control", "input-group-button"].map(
        (part) => [`combobox-field/required ${part}: data-focused="" only in React`, SUBMIT_FOCUS]
      )
    ),
    ...Object.fromEntries(
      ["input-group-control", "input-group-button"].map((part) => [
        `combobox-field/required ${part}: data-required="" only in Effect`,
        "the kit marks a required combobox's input and caret; Base UI marks its hidden input alone",
      ])
    ),
  },
  idReferences: [
    "data-combobox-inside",
    "data-combobox-group",
    "data-combobox-input",
    "data-combobox-trigger",
  ],
  gatedData: COMBOBOX_GATED_DATA,
};
