import { expect, vi } from "vitest";

import { mountRadioGroup, RADIO_GROUP_DEFAULTS } from "../../fixtures/effect/radio-group";
import type { RadioGroupFixtureOptions } from "../../fixtures/effect/radio-group";
import { renderRadioGroupOracle } from "../../fixtures/react/radio-group";
import { differenceCase, forCases, forParts } from "../parity-module";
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
]);

const STATES: ReadonlyArray<readonly [string, RadioGroupFixtureOptions]> = [
  ["empty", RADIO_GROUP_DEFAULTS],
  ["picked", { ...RADIO_GROUP_DEFAULTS, value: "fixed" }],
  ["disabled", { ...RADIO_GROUP_DEFAULTS, value: "fixed", secondDisabled: true }],
  ["invalid", { ...RADIO_GROUP_DEFAULTS, value: "fixed", invalid: true }],
  ["icons", { ...RADIO_GROUP_DEFAULTS, kind: "icons", value: "list", orientation: "horizontal" }],
];

const ROWS = ["empty", "picked", "disabled", "invalid"].map((state) => `radio-group/${state}`);
const PICKED_ROWS = ["picked", "disabled", "invalid"].map((state) => `radio-group/${state}`);
const PICKED = [...PICKED_ROWS, "radio-group/icons"];

/** Every case's entries for both numbered parts under one key, with one cause. */
const forBoth = (
  names: ReadonlyArray<string>,
  part: string,
  detail: string,
  cause: string
): Readonly<Record<string, string>> =>
  Object.fromEntries(
    names.flatMap((name) => Object.entries(forParts(`${name} ${part}`, [1, 2], detail, cause)))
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
    ...forBoth(ROWS, "radio-group-item", 'aria-labelledby="→label" only in React', RADIO_WRAPPING_LABEL),
    ...forCases(
      PICKED_ROWS,
      'radio-group-indicator: aria-hidden="true" only in Effect',
      RADIO_INDICATOR_HIDDEN
    ),
    'radio-group/disabled radio-group-item #2: aria-disabled="true" only in React': RADIO_DISABLED,
    ...forBoth(
      ["radio-group/invalid"],
      "radio-group-item",
      'aria-invalid="true" only in React',
      "the kit keeps aria-invalid on the radiogroup and removes it from each radio; the radios carry data-invalid, which the recipe's invalid face selects"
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
    ...forBoth(
      ROWS,
      "field-item > label",
      'for="→input" only in React',
      "Base UI's Field label points at the radio's hidden input; the kit's radio is a button inside the label, which the label activates without for"
    ),
    ...forBoth(
      ["radio-group/invalid"],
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
  },
  idReferences: [],
  gatedData: ["data-direction"],
};
