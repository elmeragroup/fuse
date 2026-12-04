import { expect } from "vitest";

import { mountSelectField, SELECT_FIELD_DEFAULTS } from "../../fixtures/effect/select-field";
import type { SelectFieldFixtureOptions } from "../../fixtures/effect/select-field";
import { renderSelectFieldOracle, submitSelectFieldOracle } from "../../fixtures/react/select-field";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";
import { submitWithoutFocus } from "./number-field";

const STATES: ReadonlyArray<readonly [string, SelectFieldFixtureOptions]> = [
  ["default", { ...SELECT_FIELD_DEFAULTS, description: "You can change plan later." }],
  ["placeholder", { ...SELECT_FIELD_DEFAULTS, value: null }],
  ["read-only", { ...SELECT_FIELD_DEFAULTS, readOnly: true }],
  ["invalid", { ...SELECT_FIELD_DEFAULTS, invalid: true, error: "Pick a plan." }],
  ["disabled", { ...SELECT_FIELD_DEFAULTS, disabled: true }],
  ["sm", { ...SELECT_FIELD_DEFAULTS, size: "sm" }],
  [
    "required",
    {
      ...SELECT_FIELD_DEFAULTS,
      value: null,
      required: true,
      invalid: true,
      requiredMessage: "Choose a plan first.",
    },
  ],
];

/**
 * The SelectField in its frame, closed: at rest with a description, with its placeholder,
 * read-only, invalid, disabled, at the sm size, and required and empty after a failed submit. Zero
 * differing pixels proves the renderers match, not that either is styled, so each case first holds
 * both sides' triggers to the field's full width, which the recipe's own `w-fit` would undo: a sheet
 * that misses the field's `w-full`, or a merge that lets the recipe win, fails there.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `select-field-${state}`,
      draw: (react, effect, theme) => {
        const oracle = renderSelectFieldOracle(options, theme);
        react.append(oracle.host);
        if (options.required) submitWithoutFocus(oracle.host, submitSelectFieldOracle);
        const adapter = mountSelectField(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: options.required ? '[data-slot="field-error"]' : '[data-slot="select-trigger"]',
      check: (sheet) => {
        const fields = document.querySelectorAll('[data-slot="field"]');
        expect(fields.length, `${sheet}: one field per side`).toBe(2);
        for (const field of fields) {
          const trigger = field.querySelector('[data-slot="select-trigger"]');
          expect(trigger, `${sheet}: the field's trigger`).not.toBeNull();
          expect(trigger?.getBoundingClientRect().width, `${sheet}: the trigger fills the field`).toBe(
            field.getBoundingClientRect().width
          );
        }
      },
    })
  ),
};
