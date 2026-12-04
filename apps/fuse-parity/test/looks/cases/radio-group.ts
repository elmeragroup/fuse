import { expect } from "vitest";

import { mountRadioGroup, RADIO_GROUP_DEFAULTS } from "../../fixtures/effect/radio-group";
import type { RadioGroupFixtureOptions } from "../../fixtures/effect/radio-group";
import { renderRadioGroupOracle } from "../../fixtures/react/radio-group";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const CASES: ReadonlyArray<readonly [string, RadioGroupFixtureOptions]> = [
  ["radio-group-rows", { ...RADIO_GROUP_DEFAULTS, value: "fixed", secondDisabled: true }],
  ["radio-group-invalid", { ...RADIO_GROUP_DEFAULTS, value: "fixed", invalid: true }],
  ["radio-group-icons", { ...RADIO_GROUP_DEFAULTS, kind: "icons", value: "list", orientation: "horizontal" }],
];

/**
 * The RadioGroup's rows with a picked and a disabled radio, an invalid group, and icon buttons in a
 * row. Zero differing pixels proves the renderers match, not that either is styled, so each case
 * first holds every radio to the recipe's height: a sheet that misses the recipes' classes leaves
 * both at their content height.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: CASES.map(([name, options]) =>
    columnsCase({
      name,
      draw: (react, effect, theme) => {
        const oracle = renderRadioGroupOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountRadioGroup(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="radio-group"]',
      subject: '[data-slot="radio-group"]',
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
