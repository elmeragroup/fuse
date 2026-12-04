import { expect, vi } from "vitest";

import { mountNumberField, NUMBER_FIELD_DEFAULTS } from "../../fixtures/effect/number-field";
import type { NumberFieldFixtureOptions } from "../../fixtures/effect/number-field";
import { renderNumberFieldOracle, submitNumberFieldOracle } from "../../fixtures/react/number-field";
import { differenceCase, forCases } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { LABELLED_BY, SUBMIT_FOCUS } from "../shared-causes";

/** The frame around the number field, and the number field's own steppers. */
const SLOTS = new Set([
  "field",
  "field-label",
  "field-description",
  "field-error",
  "number-field-decrement",
  "number-field-increment",
]);

const STATES: ReadonlyArray<readonly [string, NumberFieldFixtureOptions]> = [
  ["default", { ...NUMBER_FIELD_DEFAULTS, denomination: "kr", description: "Whole packs." }],
  ["at-max", { ...NUMBER_FIELD_DEFAULTS, value: 10, min: 0, max: 10 }],
  ["disabled", { ...NUMBER_FIELD_DEFAULTS, disabled: true }],
  ["read-only", { ...NUMBER_FIELD_DEFAULTS, readOnly: true }],
  ["invalid", { ...NUMBER_FIELD_DEFAULTS, invalid: true, error: "Enter a quantity." }],
  ["sm", { ...NUMBER_FIELD_DEFAULTS, size: "sm" }],
  ["pending", { ...NUMBER_FIELD_DEFAULTS, pending: true }],
  ["success", { ...NUMBER_FIELD_DEFAULTS, pending: true, success: true }],
  [
    "required",
    {
      ...NUMBER_FIELD_DEFAULTS,
      value: null,
      required: true,
      invalid: true,
      requiredMessage: "Enter how many.",
    },
  ],
];

const NAMES = STATES.map(([state]) => `number-field/${state}`);

/** The cases whose steppers can both step, where Base UI writes `aria-disabled="false"`. */
const BOTH_STEP = ["default", "invalid", "sm", "pending", "success", "required"].map(
  (state) => `number-field/${state}`
);

const NAMED_BY_FIELD =
  "Base UI's stepper lists its own id and the Field label's in aria-labelledby; the kit's Field label has no id to list, so the wrapper writes the word and the field's name in aria-label, and the accessible name is the same";

const ENABLED_STEPPER =
  'Base UI writes aria-disabled="false" on a stepper that can step; the kit leaves it absent';

const FILLED =
  "Base UI's Field marks every part inside it filled while the control holds a value; the frame passes the kit's Field `filled`, which the kit writes on the Field's own parts only, not on the number field's root, group and steppers";

/** The cases whose field is invalid. */
const INVALID = ["invalid", "required"].map((state) => `number-field/${state}`);

const FIELD_STATE_INSIDE =
  "Base UI passes the Field's state to every part inside the field; the kit's Field writes it on the control only";

const HIDDEN_INPUT =
  "Base UI's hidden validation input carries the Field's description and invalid state; the kit's hidden form input is aria-hidden and carries neither";

/**
 * The NumberField in its frame, in each of its states, the label row's pending and success marks
 * and a required field's message included. React Fuse's form is submitted for the required case,
 * where the Effect consumer passes `invalid`.
 */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`NumberField ${state}`, `number-field/${state}`, async (compare) => {
      const { host: oracle } = renderNumberFieldOracle(options);
      const { host: effect } = mountNumberField(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="number-field-increment"]')).not.toBeNull();
      });
      if (options.required) {
        submitNumberFieldOracle(oracle);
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
    ...forCases(
      NAMES,
      'number-field-decrement: aria-label="Decrease" (React) / "Decrease Quantity" (Effect)',
      NAMED_BY_FIELD
    ),
    ...forCases(
      NAMES,
      'number-field-increment: aria-label="Increase" (React) / "Increase Quantity" (Effect)',
      NAMED_BY_FIELD
    ),
    ...forCases(
      NAMES,
      'number-field-decrement: aria-labelledby="→number-field-decrement →field-label" only in React',
      NAMED_BY_FIELD
    ),
    ...forCases(
      NAMES,
      'number-field-increment: aria-labelledby="→number-field-increment →field-label" only in React',
      NAMED_BY_FIELD
    ),
    ...forCases(
      [...BOTH_STEP, "number-field/at-max"],
      'number-field-decrement: aria-disabled="false" only in React',
      ENABLED_STEPPER
    ),
    ...forCases(BOTH_STEP, 'number-field-increment: aria-disabled="false" only in React', ENABLED_STEPPER),
    ...forCases(
      ["number-field/invalid", "number-field/required"],
      'number-field-decrement: data-invalid="" only in React',
      "Base UI passes the Field's state to every part inside the field; the kit's Field writes it on the control only, and the group's aria-invalid draws the invalid look"
    ),
    ...forCases(
      ["number-field/invalid", "number-field/required"],
      'number-field-increment: data-invalid="" only in React',
      "Base UI passes the Field's state to every part inside the field; the kit's Field writes it on the control only, and the group's aria-invalid draws the invalid look"
    ),
  },
  recorded: {
    ...Object.fromEntries(
      STATES.filter(([, options]) => options.value !== null).flatMap(([state, options]) => {
        // The label row's crossfade adds a `<div>` under the field, which shifts the number
        // field's root and group by one.
        const first = options.pending || options.success ? 3 : 2;
        return [
          `field > div #${first}`,
          `field > div #${first + 1}`,
          "number-field-decrement",
          "number-field-increment",
        ].map((part) => [`number-field/${state} ${part}: data-filled="" only in React`, FILLED]);
      })
    ),
    ...forCases(NAMES, 'field > input #1: aria-labelledby="→field-label" only in React', LABELLED_BY),
    'number-field/default field > input #2: aria-describedby="→field-description" only in React':
      HIDDEN_INPUT,
    ...forCases(INVALID, 'field > input #2: aria-describedby="→field-error" only in React', HIDDEN_INPUT),
    ...forCases(INVALID, 'field > input #2: aria-invalid="true" only in React', HIDDEN_INPUT),
    ...forCases(INVALID, 'field > div #2: data-invalid="" only in React', FIELD_STATE_INSIDE),
    ...forCases(INVALID, 'field > div #3: data-invalid="" only in React', FIELD_STATE_INSIDE),
    ...Object.fromEntries(
      [
        "field",
        "field-label",
        "field-error",
        "field > div #2",
        "field > div #3",
        "field > input #1",
        "number-field-decrement",
        "number-field-increment",
      ].map((part) => [`number-field/required ${part}: data-focused="" only in React`, SUBMIT_FOCUS])
    ),
  },
  idReferences: [],
  gatedData: [],
};
