import { expect, vi } from "vitest";

import { mountSwitch, SWITCH_DEFAULTS } from "../../fixtures/effect/form-controls";
import type { SwitchFixtureOptions } from "../../fixtures/effect/form-controls";
import { LONG_FIELD_TEXT } from "../../fixtures/field-content-text";
import { renderSwitchOracle } from "../../fixtures/react/form-controls";
import { differenceCase, forCases } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { LABEL_FOR, LABELLED_BY } from "../shared-causes";

const SLOTS = new Set(["switch", "switch-thumb", "field-content"]);

const STATES: ReadonlyArray<readonly [string, SwitchFixtureOptions]> = [
  ["off", SWITCH_DEFAULTS],
  ["on", { ...SWITCH_DEFAULTS, checked: true }],
  ["disabled", { ...SWITCH_DEFAULTS, disabled: true, fieldDisabled: true }],
  ["invalid", { ...SWITCH_DEFAULTS, invalid: true }],
  ["content", { ...SWITCH_DEFAULTS, ...LONG_FIELD_TEXT }],
];

const NAMES = STATES.map(([state]) => `switch/${state}`);

/** The Switch in a Field, in each of its states. */
export const parity: ParityModule = {
  order: 10,
  cases: STATES.map(([state, options]) =>
    differenceCase(`Switch ${state}`, `switch/${state}`, async (compare) => {
      const { host: oracle } = renderSwitchOracle(options);
      const { host: effect } = mountSwitch(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="switch"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {
    ...forCases(
      NAMES,
      "switch: tag span (React) / button (Effect)",
      "Base UI's switch root is a <span> with a sibling hidden input; the kit's is a native <button>, which also lets a <label for> name it"
    ),
    ...forCases(NAMES, 'switch: aria-labelledby="→field-label" only in React', LABELLED_BY),
    ...forCases(
      NAMES,
      'switch-thumb: aria-hidden="true" only in Effect',
      "the kit hides the thumb from the accessibility tree; Base UI's thumb is a bare span"
    ),
    'switch/invalid switch-thumb: data-invalid="" only in React':
      "Base UI passes the Field's state to the thumb; the kit's Field writes it on the control only",
    'switch/disabled switch: aria-disabled="true" only in React':
      "a <span> cannot be disabled natively, so Base UI writes aria-disabled; the kit's <button> carries the native disabled",
  },
  recorded: {
    'switch/content field-content > label: for="→fixture > input" (React) / "→switch" (Effect)': LABEL_FOR,
    "switch/on switch > input: 0 in React, 1 in Effect":
      "the kit keeps the form value in a hidden input inside the button, and only while it submits one; Base UI's input is the track's sibling",
    'switch/on switch: data-filled="" only in React':
      "Base UI's Field marks a checked control filled; the kit's Field takes `filled` from the consumer, and the fixture passes none",
    'switch/on switch-thumb: data-filled="" only in React':
      "Base UI passes the Field's state to the thumb; the kit's Field writes it on the control only",
  },
  idReferences: [],
  gatedData: [],
};
