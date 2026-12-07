import { expect, vi } from "vitest";

import { mountRadioGroup, RADIO_GROUP_DEFAULTS } from "../../fixtures/effect/radio-group";
import type { RadioGroupFixtureOptions } from "../../fixtures/effect/radio-group";
import { renderRadioGroupOracle, submitRadioGroupOracle } from "../../fixtures/react/radio-group";
import { differenceCase, forCases, forEachPart } from "../parity-module";
import type { ParityModule } from "../parity-module";
import {
  RADIO_BUTTON,
  RADIO_DISABLED,
  RADIO_FILLED,
  RADIO_INDICATOR_HIDDEN,
  RADIO_WRAPPING_LABEL,
} from "../shared-causes";

const SLOTS = new Set([
  "radio-group",
  "radio-group-item",
  "radio-group-indicator",
  "radio-icon-button",
  "field-item",
  "field",
  "field-set",
  "field-legend",
  "field-description",
  "field-error",
]);

const STATES: ReadonlyArray<readonly [string, RadioGroupFixtureOptions]> = [
  ["empty", RADIO_GROUP_DEFAULTS],
  ["picked", { ...RADIO_GROUP_DEFAULTS, value: "fixed" }],
  ["disabled", { ...RADIO_GROUP_DEFAULTS, value: "fixed", secondDisabled: true }],
  ["invalid", { ...RADIO_GROUP_DEFAULTS, value: "fixed", invalid: true }],
  ["icons", { ...RADIO_GROUP_DEFAULTS, kind: "icons", value: "list", orientation: "horizontal" }],
  ["labeled", { ...RADIO_GROUP_DEFAULTS, label: "Contract", description: "Billed monthly." }],
  ["pending", { ...RADIO_GROUP_DEFAULTS, label: "Contract", pending: true }],
  [
    "invalid-message",
    {
      ...RADIO_GROUP_DEFAULTS,
      value: "fixed",
      label: "Contract",
      invalid: true,
      errorMessage: "Pick again.",
    },
  ],
  [
    "required",
    {
      ...RADIO_GROUP_DEFAULTS,
      label: "Contract",
      required: true,
      invalid: true,
      requiredMessage: "Pick a contract.",
    },
  ],
];

const ROWS = [
  "empty",
  "picked",
  "disabled",
  "invalid",
  "labeled",
  "pending",
  "invalid-message",
  "required",
].map((state) => `radio-group/${state}`);
const PICKED_ROWS = ["picked", "disabled", "invalid", "invalid-message"].map(
  (state) => `radio-group/${state}`
);
const INVALID = ["invalid", "invalid-message", "required"].map((state) => `radio-group/${state}`);
const LABELED_INVALID = ["invalid-message", "required"].map((state) => `radio-group/${state}`);

const UNWORDED_ERROR =
  "an invalid group with no message for its state draws its error hidden and without the alert role, because the kit's control points at the error's id while the field is invalid; Base UI omits the error and the reference";
const PICKED = [...PICKED_ROWS, "radio-group/icons"];

/** Every case's entries for both numbered parts under one key, with one cause. */
const forBoth = (
  names: ReadonlyArray<string>,
  part: string,
  detail: string,
  cause: string
): Readonly<Record<string, string>> => forBothParts(names, part, () => detail, cause);

/** The same entries as `forBoth`, each part with its own difference, made from the part's number. */
const forBothParts = (
  names: ReadonlyArray<string>,
  part: string,
  detail: (part: number) => string,
  cause: string
): Readonly<Record<string, string>> =>
  Object.fromEntries(
    names.flatMap((name) => Object.entries(forEachPart(`${name} ${part}`, [1, 2], detail, cause)))
  );

/** The RadioGroup of rows in each of its states, and of icon buttons. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`RadioGroup ${state}`, `radio-group/${state}`, async (compare) => {
      const { host: oracle } = renderRadioGroupOracle(options);
      const { host: effect } = mountRadioGroup(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="radio-group"]')).not.toBeNull();
      });
      if (options.required) {
        submitRadioGroupOracle(oracle);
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
    ...forBoth(ROWS, "radio-group-item", "tag span (React) / button (Effect)", RADIO_BUTTON),
    ...forBoth(
      ["radio-group/icons"],
      "radio-icon-button",
      "tag span (React) / button (Effect)",
      RADIO_BUTTON
    ),
    ...forBothParts(
      ROWS,
      "radio-group-item",
      (part) => `aria-labelledby="→field-item #${String(part)} > label" only in React`,
      RADIO_WRAPPING_LABEL
    ),
    ...forCases(
      PICKED_ROWS,
      'radio-group-indicator: aria-hidden="true" only in Effect',
      RADIO_INDICATOR_HIDDEN
    ),
    'radio-group/disabled radio-group-item #2: aria-disabled="true" only in React': RADIO_DISABLED,
    ...forBoth(
      INVALID,
      "radio-group-item",
      'aria-invalid="true" only in React',
      "the kit keeps aria-invalid on the radiogroup and removes it from each radio; the radios carry data-invalid, which the recipe's invalid face selects"
    ),
    "radio-group/invalid field-error: 0 in React, 1 in Effect": UNWORDED_ERROR,
    'radio-group/invalid radio-group: aria-describedby="→field-error" only in Effect': UNWORDED_ERROR,
    ...forBoth(
      ["radio-group/invalid"],
      "radio-group-item",
      'aria-describedby="→field-error" only in Effect',
      UNWORDED_ERROR
    ),
    ...forCases(
      LABELED_INVALID,
      'field-legend: data-invalid="" only in Effect',
      "the kit's Field writes its state on every part it draws, the legend included; Base UI's Fieldset legend sits outside the Field's parts"
    ),
  },
  recorded: {
    ...forCases(
      ROWS,
      "field-item > input: 2 in React, 0 in Effect",
      "Base UI draws a hidden radio input beside each radio; the kit keeps the group's value in one hidden input in the radiogroup"
    ),
    ...forCases(
      PICKED_ROWS,
      "radio-group > input: 0 in React, 1 in Effect",
      "the kit keeps the picked value in one hidden input in the radiogroup, only while a value submits; Base UI's inputs sit beside each radio"
    ),
    "radio-group/icons radio-group > input: 2 in React, 1 in Effect":
      "Base UI draws a hidden radio input beside each icon button; the kit keeps the picked value in one hidden input in the radiogroup",
    'radio-group/icons radio-group > input #1: aria-hidden="true" only in React':
      "Base UI's hidden radio input carries aria-hidden; the kit's hidden input is type=hidden, which the accessibility tree skips",
    ...forBothParts(
      ROWS,
      "field-item > label",
      (part) => `for="→field-item #${String(part)} > input" only in React`,
      "Base UI's Field label points at the radio's hidden input; the kit's radio is a button inside the label, which the label activates without for"
    ),
    ...forBoth(
      INVALID,
      "field-item > label",
      'data-invalid="" only in React',
      "Base UI's Field writes its state on its label; the label inside a row is plain markup here"
    ),
    ...forCases(
      PICKED_ROWS,
      'radio-group-item #1: data-composite-item-active="" only in React',
      "Base UI's own marker for its composite's active item"
    ),
    'radio-group/icons radio-icon-button #1: data-composite-item-active="" only in React':
      "Base UI's own marker for its composite's active item",
    ...forCases(PICKED, 'radio-group: data-filled="" only in React', RADIO_FILLED),
    ...forCases(PICKED_ROWS, 'radio-group-indicator: data-filled="" only in React', RADIO_FILLED),
    ...forBoth(PICKED_ROWS, "radio-group-item", 'data-filled="" only in React', RADIO_FILLED),
    ...forBoth(["radio-group/icons"], "radio-icon-button", 'data-filled="" only in React', RADIO_FILLED),
    ...forBoth(PICKED_ROWS, "field-item", 'data-filled="" only in React', RADIO_FILLED),
    ...forBoth(PICKED_ROWS, "field-item > label", 'data-filled="" only in React', RADIO_FILLED),
    'radio-group/invalid-message field-legend: data-filled="" only in Effect':
      "the kit's Field writes its state on every part it draws, the legend included; Base UI's Fieldset legend sits outside the Field's parts",
    ...Object.fromEntries(
      [
        "field",
        "field-error",
        "radio-group",
        "field-item #1",
        "field-item #2",
        "field-item > label #1",
        "field-item > label #2",
        "radio-group-item #1",
        "radio-group-item #2",
      ].map((part) => [
        `radio-group/required ${part}: data-focused="" only in React`,
        "React Fuse's Form focuses the first invalid control after the submit that validates the group; the Effect consumer passes `invalid` with no submit, so nothing takes focus",
      ])
    ),
  },
  idReferences: [],
  gatedData: ["data-direction"],
};
