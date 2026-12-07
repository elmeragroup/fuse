import { expect } from "vitest";

import { mountPhoneNumberField, PHONE_NUMBER_FIELD_DEFAULTS } from "../../fixtures/effect/phone-number-field";
import type { PhoneNumberFieldFixtureOptions } from "../../fixtures/effect/phone-number-field";
import { renderPhoneNumberFieldOracle } from "../../fixtures/react/phone-number-field";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const STATES: ReadonlyArray<readonly [string, PhoneNumberFieldFixtureOptions]> = [
  ["default", { ...PHONE_NUMBER_FIELD_DEFAULTS, description: "For delivery updates." }],
  ["read-only", { ...PHONE_NUMBER_FIELD_DEFAULTS, readOnly: true }],
  ["invalid", { ...PHONE_NUMBER_FIELD_DEFAULTS, invalid: true, error: "Enter a mobile number." }],
  ["disabled", { ...PHONE_NUMBER_FIELD_DEFAULTS, disabled: true }],
  ["sm", { ...PHONE_NUMBER_FIELD_DEFAULTS, size: "sm" }],
  ["one-country", { ...PHONE_NUMBER_FIELD_DEFAULTS, value: "", countries: ["SE"] }],
];

/**
 * The PhoneNumberField in its frame, closed: at rest with a description, read-only, invalid,
 * disabled, at the sm size, and with one country as plain context. Zero differing pixels proves the
 * renderers match, not that either is styled, so each case first holds both sides' country trigger
 * to the 24px target floor and its flag to 20px: a sheet that misses the phone field's classes fails
 * there.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `phone-number-field-${state}`,
      draw: (react, effect, theme) => {
        const oracle = renderPhoneNumberFieldOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountPhoneNumberField(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="input-group-control"]',
      check: (sheet) => {
        const flags = document.querySelectorAll('[data-slot="input-group-addon"] img');
        expect(flags.length, `${sheet}: one flag per side`).toBe(2);
        for (const flag of flags) {
          expect(flag.getBoundingClientRect().width, `${sheet}: the flag's width`).toBe(20);
        }
        if (options.countries?.length === 1) return;
        const triggers = document.querySelectorAll('[data-slot="phone-number-field-country-trigger"]');
        expect(triggers.length, `${sheet}: one trigger per side`).toBe(2);
        for (const trigger of triggers) {
          expect(
            trigger.getBoundingClientRect().height,
            `${sheet}: the trigger's height`
          ).toBeGreaterThanOrEqual(24);
        }
      },
    })
  ),
};
