import { expect } from "vitest";

import { mountNumberField, NUMBER_FIELD_DEFAULTS } from "../../fixtures/effect/number-field";
import type { NumberFieldFixtureOptions } from "../../fixtures/effect/number-field";
import { renderNumberFieldOracle } from "../../fixtures/react/number-field";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const STATES: ReadonlyArray<readonly [string, NumberFieldFixtureOptions]> = [
  ["default", { ...NUMBER_FIELD_DEFAULTS, denomination: "kr", description: "Whole packs." }],
  ["at-max", { ...NUMBER_FIELD_DEFAULTS, value: 10, min: 0, max: 10 }],
  ["read-only", { ...NUMBER_FIELD_DEFAULTS, readOnly: true }],
  ["invalid", { ...NUMBER_FIELD_DEFAULTS, invalid: true, error: "Enter a quantity." }],
  ["disabled", { ...NUMBER_FIELD_DEFAULTS, disabled: true }],
  ["sm", { ...NUMBER_FIELD_DEFAULTS, size: "sm" }],
];

/**
 * The NumberField in its Field: at rest with a unit and a description, with the increase stepper at
 * its bound, read-only, invalid, disabled, and at the sm size. Zero differing pixels proves the renderers match, not that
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
        const oracle = renderNumberFieldOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountNumberField(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="number-field-increment"]',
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
