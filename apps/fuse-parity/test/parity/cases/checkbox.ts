import { expect, vi } from "vitest";

import { CHECKBOX_DEFAULTS, mountCheckbox, mountCheckboxGroup } from "../../fixtures/effect/checkbox";
import type { CheckboxFixtureOptions } from "../../fixtures/effect/checkbox";
import { renderCheckboxGroupOracle, renderCheckboxOracle } from "../../fixtures/react/checkbox";
import { differenceCase, forCases, forParts, upTo } from "../parity-module";
import type { ParityModule } from "../parity-module";
import {
  CHECKBOX_BUTTON,
  CHECKBOX_DISABLED,
  CHECKBOX_FILLED,
  CHECKBOX_INDICATOR_HIDDEN,
  CHECKBOX_INDICATOR_KEPT,
  CHECKBOX_INPUT,
  LABELLED_BY,
} from "../shared-causes";

/** The parts of the checkbox and the checkbox group. */
const SLOTS = new Set(["checkbox", "checkbox-indicator", "checkbox-group"]);

const STATES: ReadonlyArray<readonly [string, CheckboxFixtureOptions]> = [
  ["unchecked", CHECKBOX_DEFAULTS],
  ["checked", { ...CHECKBOX_DEFAULTS, checked: true }],
  ["indeterminate", { ...CHECKBOX_DEFAULTS, indeterminate: true }],
  ["disabled", { ...CHECKBOX_DEFAULTS, checked: true, disabled: true }],
  ["invalid", { ...CHECKBOX_DEFAULTS, invalid: true }],
];

const NAMES = STATES.map(([state]) => `checkbox/${state}`);
const GROUP_BOX = "checkbox-group/mixed checkbox";
const GROUP_INDICATOR = "checkbox-group/mixed checkbox-indicator";

/** The Checkbox in a Field in each of its states, and a horizontal CheckboxGroup with a mixed parent. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    ...STATES.map(([state, options]) =>
      differenceCase(`Checkbox ${state}, in a Field`, `checkbox/${state}`, async (compare) => {
        const { host: oracle } = renderCheckboxOracle(options);
        const { host: effect } = mountCheckbox(options);
        await vi.waitFor(() => {
          expect(effect.querySelector('[data-slot="checkbox"]')).not.toBeNull();
        });
        return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
      })
    ),
    differenceCase(
      "CheckboxGroup, horizontal, with a mixed parent",
      "checkbox-group/mixed",
      async (compare) => {
        const { host: oracle } = renderCheckboxGroupOracle();
        const { host: effect } = mountCheckboxGroup();
        await vi.waitFor(() => {
          expect(effect.querySelectorAll('[data-slot="checkbox"]')).toHaveLength(4);
        });
        return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
      }
    ),
  ],
  expected: {
    ...forCases(NAMES, "checkbox: tag span (React) / button (Effect)", CHECKBOX_BUTTON),
    ...forCases(NAMES, 'checkbox: aria-labelledby="→field-label" only in React', LABELLED_BY),
    ...forCases(
      ["checkbox/checked", "checkbox/indeterminate", "checkbox/disabled"],
      'checkbox-indicator: aria-hidden="true" only in Effect',
      CHECKBOX_INDICATOR_HIDDEN
    ),
    ...forCases(
      ["checkbox/unchecked", "checkbox/invalid"],
      "checkbox-indicator: 0 in React, 1 in Effect",
      CHECKBOX_INDICATOR_KEPT
    ),
    'checkbox/disabled checkbox: aria-disabled="true" only in React': CHECKBOX_DISABLED,
    ...forParts(GROUP_BOX, upTo(4), "tag span (React) / button (Effect)", CHECKBOX_BUTTON),
    'checkbox-group/mixed checkbox #4: aria-disabled="true" only in React': CHECKBOX_DISABLED,
    ...forParts(GROUP_INDICATOR, upTo(2), 'aria-hidden="true" only in Effect', CHECKBOX_INDICATOR_HIDDEN),
    "checkbox-group/mixed checkbox-indicator: 2 in React, 4 in Effect": CHECKBOX_INDICATOR_KEPT,
  },
  recorded: {
    ...forCases(
      ["checkbox/checked", "checkbox/disabled"],
      'checkbox: data-filled="" only in React',
      CHECKBOX_FILLED
    ),
    ...forCases(
      ["checkbox/checked", "checkbox/disabled"],
      'checkbox-indicator: data-filled="" only in React',
      CHECKBOX_FILLED
    ),
    "checkbox/checked checkbox > input: 0 in React, 1 in Effect": CHECKBOX_INPUT,
    'checkbox-group/mixed checkbox-group: data-filled="" only in React': CHECKBOX_FILLED,
    ...forParts(GROUP_BOX, upTo(4), 'data-filled="" only in React', CHECKBOX_FILLED),
    ...forParts(GROUP_INDICATOR, upTo(2), 'data-filled="" only in React', CHECKBOX_FILLED),
    "checkbox-group/mixed checkbox > input: 0 in React, 1 in Effect": CHECKBOX_INPUT,
    "checkbox-group/mixed checkbox-group > input: 4 in React, 0 in Effect": CHECKBOX_INPUT,
  },
  idReferences: [],
  gatedData: ["data-indeterminate", "data-direction", "data-parent"],
};
