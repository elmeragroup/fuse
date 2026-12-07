import { expect, vi } from "vitest";

import { mountTextField } from "../../fixtures/effect/form-controls";
import { mountTextFieldFrame, TEXT_FIELD_DEFAULTS } from "../../fixtures/effect/text-field";
import type { TextFieldFrameFixtureOptions } from "../../fixtures/effect/text-field";
import { renderTextFieldOracle } from "../../fixtures/react/form-controls";
import { renderTextFieldFrameOracle, submitTextFieldOracle } from "../../fixtures/react/text-field";
import { differenceCase, forCases } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { LABELLED_BY, SUBMIT_FOCUS } from "../shared-causes";
import { BUTTON_GATED_DATA } from "./button";

/** The parts of the Form, Field, Input and Button that the text field fixture draws. */
const SLOTS = new Set([
  "form",
  "field",
  "field-label",
  "input",
  "field-description",
  "field-error",
  "button",
]);

const STATES = [
  ["valid", false],
  ["invalid", true],
] as const;

/** The TextField's frame and input. */
const FRAME_SLOTS = new Set(["field", "field-label", "input", "field-description", "field-error"]);

/** The TextField in its frame, in each of its states and looks. */
export const FRAME_STATES: ReadonlyArray<readonly [string, TextFieldFrameFixtureOptions]> = [
  ["default", { ...TEXT_FIELD_DEFAULTS, description: "For receipts." }],
  ["disabled", { ...TEXT_FIELD_DEFAULTS, disabled: true }],
  ["read-only", { ...TEXT_FIELD_DEFAULTS, readOnly: true }],
  ["invalid", { ...TEXT_FIELD_DEFAULTS, invalid: true, error: "Enter a work email." }],
  ["sm", { ...TEXT_FIELD_DEFAULTS, size: "sm" }],
  ["icon", { ...TEXT_FIELD_DEFAULTS, icon: true }],
  ["hidden", { ...TEXT_FIELD_DEFAULTS, hidden: true }],
  ["pending", { ...TEXT_FIELD_DEFAULTS, pending: true }],
  ["success", { ...TEXT_FIELD_DEFAULTS, pending: true, success: true }],
  ["card", { ...TEXT_FIELD_DEFAULTS, variant: "card", description: "Work or home." }],
  [
    "card-invalid",
    {
      ...TEXT_FIELD_DEFAULTS,
      variant: "card",
      description: "Work or home.",
      invalid: true,
      error: "Too long.",
    },
  ],
  ["inline", { ...TEXT_FIELD_DEFAULTS, variant: "inline" }],
  ["inline-invalid", { ...TEXT_FIELD_DEFAULTS, variant: "inline", invalid: true, error: "Too long." }],
  [
    "required",
    {
      ...TEXT_FIELD_DEFAULTS,
      value: "",
      required: true,
      invalid: true,
      requiredMessage: "Enter your email.",
    },
  ],
];

const FRAME_NAMES = FRAME_STATES.map(([state]) => `text-field/frame-${state}`);

/**
 * The Form, Field, Input and Button, valid and invalid, then the TextField in its frame, in each of
 * its states. React Fuse's form is submitted for the required case, where the Effect consumer
 * passes `invalid`.
 */
export const parity: ParityModule = {
  order: 30,
  cases: [
    ...STATES.map(([state, invalid]) =>
      differenceCase(`Form, Field, Input and Button, ${state}`, `text-field/${state}`, async (compare) => {
        const { host: oracle } = renderTextFieldOracle({ invalid });
        const { host: effect } = mountTextField({ invalid });
        await vi.waitFor(() => {
          expect(effect.querySelector('[data-slot="input"]')).not.toBeNull();
        });
        return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
      })
    ),
    ...FRAME_STATES.map(([state, options]) =>
      differenceCase(`TextField ${state}`, `text-field/frame-${state}`, async (compare) => {
        const { host: oracle } = renderTextFieldFrameOracle(options);
        const { host: effect } = mountTextFieldFrame(options);
        await vi.waitFor(() => {
          expect(effect.querySelector('[data-slot="input"]')).not.toBeNull();
        });
        if (options.required) {
          submitTextFieldOracle(oracle);
          await vi.waitFor(() => {
            expect(oracle.querySelector('[data-slot="field-error"]')?.textContent).toBe(
              options.requiredMessage
            );
          });
        }
        return compare.differences(
          compare.describe([oracle], FRAME_SLOTS),
          compare.describe([effect], FRAME_SLOTS)
        );
      })
    ),
  ],
  expected: {
    ...forCases(FRAME_NAMES, 'input: aria-labelledby="→field-label" only in React', LABELLED_BY),
    'text-field/valid input: aria-labelledby="→field-label" only in React': LABELLED_BY,
    'text-field/invalid input: aria-labelledby="→field-label" only in React': LABELLED_BY,
  },
  recorded: Object.fromEntries(
    ["field", "field-label", "field-error", "input"].map((part) => [
      `text-field/frame-required ${part}: data-focused="" only in React`,
      SUBMIT_FOCUS,
    ])
  ),
  idReferences: [],
  gatedData: BUTTON_GATED_DATA,
};
