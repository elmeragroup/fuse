import { expect, vi } from "vitest";

import { CHECKBOX_DEFAULTS, mountCheckbox, mountCheckboxGroup } from "../../fixtures/effect/checkbox";
import type { CheckboxFixtureOptions } from "../../fixtures/effect/checkbox";
import { LONG_FIELD_TEXT } from "../../fixtures/field-content-text";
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
  LABEL_FOR,
  LABELLED_BY,
} from "../shared-causes";

/** The parts of the checkbox and the checkbox group, and the field content beside a checkbox. */
const SLOTS = new Set(["checkbox", "checkbox-indicator", "checkbox-group", "field-content"]);

/** The checkbox group's frame, the group and its boxes. */
const FRAME_SLOTS = new Set([
  "field",
  "field-set",
  "field-legend",
  "field-description",
  "field-error",
  "checkbox-group",
  "checkbox",
]);

const STATES: ReadonlyArray<readonly [string, CheckboxFixtureOptions]> = [
  ["unchecked", CHECKBOX_DEFAULTS],
  ["checked", { ...CHECKBOX_DEFAULTS, checked: true }],
  ["indeterminate", { ...CHECKBOX_DEFAULTS, indeterminate: true }],
  ["disabled", { ...CHECKBOX_DEFAULTS, checked: true, disabled: true }],
  ["invalid", { ...CHECKBOX_DEFAULTS, invalid: true }],
  ["content", { ...CHECKBOX_DEFAULTS, ...LONG_FIELD_TEXT }],
];

const NAMES = STATES.map(([state]) => `checkbox/${state}`);
const GROUP_BOX = "checkbox-group/mixed checkbox";
const GROUP_INDICATOR = "checkbox-group/mixed checkbox-indicator";
const FRAMED_BOX = "checkbox-group/framed checkbox";
const FRAMED_INDICATOR = "checkbox-group/framed checkbox > span";

const LEGEND_STATE =
  "the kit's Field writes its state on every part it draws, the legend included; Base UI's Fieldset legend sits outside the Field's parts";

const DISABLED_MEMBER_INVALID =
  "the kit's Field writes aria-invalid on every member of an invalid field, a disabled one included; Base UI's checkbox leaves it off a disabled box, which the recipe dims either way";

const INDICATOR_FIELD_STATE =
  "Base UI passes the Field's state to every part inside the field, a checkbox's indicator included; the kit's Field writes it on the parts it draws, here each box's root";

/**
 * The checkbox's state and the group's direction, which their recipes select, wherever checkbox
 * parts are drawn.
 */
export const CHECKBOX_GATED_DATA = ["data-indeterminate", "data-direction", "data-parent"];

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
      "CheckboxGroup, framed and invalid, with a mixed parent",
      "checkbox-group/framed",
      async (compare) => {
        const options = { framed: true, invalid: true };
        const { host: oracle } = renderCheckboxGroupOracle(undefined, options);
        const { host: effect } = mountCheckboxGroup(undefined, options);
        await vi.waitFor(() => {
          expect(effect.querySelectorAll('[data-slot="checkbox"]')).toHaveLength(4);
        });
        return compare.differences(
          compare.describe([oracle], FRAME_SLOTS),
          compare.describe([effect], FRAME_SLOTS)
        );
      }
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
      ["checkbox/unchecked", "checkbox/invalid", "checkbox/content"],
      "checkbox-indicator: 0 in React, 1 in Effect",
      CHECKBOX_INDICATOR_KEPT
    ),
    'checkbox/disabled checkbox: aria-disabled="true" only in React': CHECKBOX_DISABLED,
    ...forParts(GROUP_BOX, upTo(4), "tag span (React) / button (Effect)", CHECKBOX_BUTTON),
    'checkbox-group/mixed checkbox #4: aria-disabled="true" only in React': CHECKBOX_DISABLED,
    ...forParts(GROUP_INDICATOR, upTo(2), 'aria-hidden="true" only in Effect', CHECKBOX_INDICATOR_HIDDEN),
    "checkbox-group/mixed checkbox-indicator: 2 in React, 4 in Effect": CHECKBOX_INDICATOR_KEPT,
    ...forParts(FRAMED_BOX, upTo(4), "tag span (React) / button (Effect)", CHECKBOX_BUTTON),
    'checkbox-group/framed checkbox #4: aria-disabled="true" only in React': CHECKBOX_DISABLED,
    'checkbox-group/framed checkbox #4: aria-invalid="true" only in Effect': DISABLED_MEMBER_INVALID,
    'checkbox-group/framed field-legend: data-invalid="" only in Effect': LEGEND_STATE,
  },
  recorded: {
    'checkbox/content field-content > label: for="→fixture > input" (React) / "→checkbox" (Effect)':
      LABEL_FOR,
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
    "checkbox-group/framed checkbox > input: 0 in React, 1 in Effect": CHECKBOX_INPUT,
    "checkbox-group/framed checkbox-group > input: 4 in React, 0 in Effect": CHECKBOX_INPUT,
    "checkbox-group/framed checkbox > span: 2 in React, 4 in Effect": CHECKBOX_INDICATOR_KEPT,
    ...forParts(FRAMED_INDICATOR, upTo(2), 'aria-hidden="true" only in Effect', CHECKBOX_INDICATOR_HIDDEN),
    ...forParts(FRAMED_INDICATOR, upTo(2), 'data-filled="" only in React', INDICATOR_FIELD_STATE),
    ...forParts(FRAMED_INDICATOR, upTo(2), 'data-invalid="" only in React', INDICATOR_FIELD_STATE),
    'checkbox-group/framed field-legend: data-filled="" only in Effect': LEGEND_STATE,
  },
  idReferences: [],
  gatedData: CHECKBOX_GATED_DATA,
};
