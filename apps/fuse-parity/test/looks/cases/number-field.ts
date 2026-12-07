import { expect } from "vitest";

import { mountNumberField, NUMBER_FIELD_DEFAULTS } from "../../fixtures/effect/number-field";
import type { NumberFieldFixtureOptions } from "../../fixtures/effect/number-field";
import { renderNumberFieldOracle, submitNumberFieldOracle } from "../../fixtures/react/number-field";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const STATES: ReadonlyArray<readonly [string, NumberFieldFixtureOptions]> = [
  ["default", { ...NUMBER_FIELD_DEFAULTS, denomination: "kr", description: "Whole packs." }],
  ["at-max", { ...NUMBER_FIELD_DEFAULTS, value: 10, min: 0, max: 10 }],
  ["read-only", { ...NUMBER_FIELD_DEFAULTS, readOnly: true }],
  ["invalid", { ...NUMBER_FIELD_DEFAULTS, invalid: true, error: "Enter a quantity." }],
  ["disabled", { ...NUMBER_FIELD_DEFAULTS, disabled: true }],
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

/**
 * Stops the spinner in a field's label row on both sides, so the glyph holds still at its start and
 * `settled` has no endless animation to wait for.
 *
 * @returns What removes the rule.
 */
export const stillFrameSpinner = (): (() => void) => {
  const still = document.createElement("style");
  still.textContent = '[data-slot="field"] svg.animate-spin { animation: none !important; }';
  document.head.append(still);
  return () => still.remove();
};

/**
 * Submits React Fuse's form for a required case, so its field shows the message the Effect consumer
 * passes `invalid` for, and drops the focus React Fuse's form moves to the invalid control, which
 * the Effect side does not take.
 *
 * @param host - The oracle's container.
 * @param submit - What submits the oracle's form.
 */
export const submitWithoutFocus = (host: Element, submit: (host: Element) => void): void => {
  submit(host);
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
};

/**
 * The NumberField in its frame: at rest with a unit and a description, with the increase stepper at
 * its bound, read-only, invalid, disabled, at the sm size, pending, successful, and required and
 * empty after a failed submit. Zero differing pixels proves the renderers match, not that
 * either is styled, so each case first holds both sides' steppers to the recipe's 24px floor and,
 * at the bound, to its disabled cursor: a sheet that misses the recipe's classes, or the Effect
 * side's mapping of the recipe's `disabled:` look onto the kit's `data-disabled`, fails there.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `number-field-${state}`,
      draw: (react, effect, theme) => {
        const moving = stillFrameSpinner();
        const oracle = renderNumberFieldOracle(options, theme);
        react.append(oracle.host);
        if (options.required) submitWithoutFocus(oracle.host, submitNumberFieldOracle);
        const adapter = mountNumberField(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
          moving();
        };
      },
      ready: options.required ? '[data-slot="field-error"]' : '[data-slot="number-field-increment"]',
      check: (sheet) => {
        const steppers = document.querySelectorAll('[data-slot="number-field-increment"]');
        expect(steppers.length, `${sheet}: one increase stepper per side`).toBe(2);
        for (const stepper of steppers) {
          expect(
            Number.parseFloat(getComputedStyle(stepper).width),
            `${sheet}: the stepper's width`
          ).toBeGreaterThanOrEqual(24);
          if (state === "at-max")
            expect(getComputedStyle(stepper).cursor, `${sheet}: the stepper at its bound`).toBe(
              "not-allowed"
            );
        }
      },
    })
  ),
};
