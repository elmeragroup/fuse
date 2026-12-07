import { expect } from "vitest";

import { mountRadioGroup, RADIO_GROUP_DEFAULTS } from "../../fixtures/effect/radio-group";
import type { RadioGroupFixtureOptions } from "../../fixtures/effect/radio-group";
import { renderRadioGroupOracle, submitRadioGroupOracle } from "../../fixtures/react/radio-group";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";
import { stillFrameSpinner, submitWithoutFocus } from "./number-field";

const CASES: ReadonlyArray<readonly [string, RadioGroupFixtureOptions]> = [
  ["radio-group-rows", { ...RADIO_GROUP_DEFAULTS, value: "fixed", secondDisabled: true }],
  ["radio-group-invalid", { ...RADIO_GROUP_DEFAULTS, value: "fixed", invalid: true }],
  ["radio-group-icons", { ...RADIO_GROUP_DEFAULTS, kind: "icons", value: "list", orientation: "horizontal" }],
  ["radio-group-labeled", { ...RADIO_GROUP_DEFAULTS, label: "Contract", description: "Billed monthly." }],
  ["radio-group-pending", { ...RADIO_GROUP_DEFAULTS, label: "Contract", pending: true }],
  [
    "radio-group-invalid-message",
    {
      ...RADIO_GROUP_DEFAULTS,
      value: "fixed",
      label: "Contract",
      invalid: true,
      errorMessage: "Pick again.",
    },
  ],
  [
    "radio-group-required",
    {
      ...RADIO_GROUP_DEFAULTS,
      label: "Contract",
      required: true,
      invalid: true,
      requiredMessage: "Pick a contract.",
    },
  ],
];

/**
 * The RadioGroup's rows with a picked and a disabled radio, an invalid group, icon buttons in a row,
 * and the labeled frame: a legend with a description, pending, invalid with a message, and required
 * and empty after a failed submit. A labeled case shoots the whole field. Zero differing pixels proves the renderers match, not that either is styled, so each case
 * first holds every radio to the recipe's height: a sheet that misses the recipes' classes leaves
 * both at their content height.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: CASES.map(([name, options]) =>
    columnsCase({
      name,
      draw: (react, effect, theme) => {
        const moving = stillFrameSpinner();
        const oracle = renderRadioGroupOracle(options, theme);
        react.append(oracle.host);
        if (options.required) submitWithoutFocus(oracle.host, submitRadioGroupOracle);
        const adapter = mountRadioGroup(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
          moving();
        };
      },
      ready: options.required ? '[data-slot="field-error"]' : '[data-slot="radio-group"]',
      subject: options.label === null ? '[data-slot="radio-group"]' : '[data-slot="field"]',
      check: (sheet) => {
        for (const radio of document.querySelectorAll('[data-slot="radio-group-item"]')) {
          expect(radio.getBoundingClientRect().height, `${sheet}: the radio recipe's 16px circle`).toBe(16);
        }
        for (const button of document.querySelectorAll('[data-slot="radio-icon-button"]')) {
          expect(
            button.getBoundingClientRect().height,
            `${sheet}: the icon button's square`
          ).toBeGreaterThanOrEqual(24);
        }
      },
    })
  ),
};
