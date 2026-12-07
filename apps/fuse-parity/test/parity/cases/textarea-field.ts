import { expect, vi } from "vitest";

import { mountTextareaField, TEXTAREA_FIELD_DEFAULTS } from "../../fixtures/effect/textarea-field";
import type { TextareaFieldFixtureOptions } from "../../fixtures/effect/textarea-field";
import { renderTextareaFieldOracle, submitTextareaFieldOracle } from "../../fixtures/react/textarea-field";
import { differenceCase, forCases } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { SUBMIT_FOCUS } from "../shared-causes";

/** The TextareaField's frame and textarea. */
const SLOTS = new Set(["field", "field-label", "textarea", "field-description", "field-error"]);

/** The TextareaField in its frame, in each of its states. */
export const STATES: ReadonlyArray<readonly [string, TextareaFieldFixtureOptions]> = [
  ["default", { ...TEXTAREA_FIELD_DEFAULTS, description: "Shown to other users." }],
  ["counter", { ...TEXTAREA_FIELD_DEFAULTS, maxLength: 120 }],
  ["disabled", { ...TEXTAREA_FIELD_DEFAULTS, disabled: true }],
  ["invalid", { ...TEXTAREA_FIELD_DEFAULTS, invalid: true, error: "Keep it short." }],
  ["sm", { ...TEXTAREA_FIELD_DEFAULTS, size: "sm" }],
  [
    "required",
    {
      ...TEXTAREA_FIELD_DEFAULTS,
      value: "",
      required: true,
      invalid: true,
      requiredMessage: "Tell us about you.",
    },
  ],
];

const NAMES = STATES.map(([state]) => `textarea-field/${state}`);

const CONTROL_SLOT =
  "React Fuse renders its Textarea as Field.Control's `render`, and Field.Control's `field-control` slot replaces the textarea's; Fuse for Effect UI draws its Textarea on the kit Field's control part, which keeps the `textarea` slot, so the textarea keeps its resets and its own slot name";

/**
 * The TextareaField in its frame, in each of its states, the counter included. React Fuse's form is
 * submitted for the required case, where the Effect consumer passes `invalid`.
 */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`TextareaField ${state}`, `textarea-field/${state}`, async (compare) => {
      const { host: oracle } = renderTextareaFieldOracle(options);
      const { host: effect } = mountTextareaField(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="textarea"]')).not.toBeNull();
      });
      if (options.required) {
        submitTextareaFieldOracle(oracle);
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
    ...forCases(NAMES, "textarea: 0 in React, 1 in Effect", CONTROL_SLOT),
  },
  recorded: {
    ...forCases(NAMES, "field > textarea: 1 in React, 0 in Effect", CONTROL_SLOT),
    ...forCases(NAMES, 'field-label: for="→field-control" (React) / "→textarea" (Effect)', CONTROL_SLOT),
    ...Object.fromEntries(
      ["field", "field-label", "field-error"].map((part) => [
        `textarea-field/required ${part}: data-focused="" only in React`,
        SUBMIT_FOCUS,
      ])
    ),
  },
  idReferences: [],
  gatedData: [],
};
