import { expect } from "vitest";

import { CHECKBOX_DEFAULTS, mountCheckbox, mountCheckboxGroup } from "../../fixtures/effect/checkbox";
import { renderCheckboxGroupOracle, renderCheckboxOracle } from "../../fixtures/react/checkbox";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * A checkbox in a Field, checked and invalid, and a horizontal group with a mixed parent, a checked
 * member, an unchecked one and a disabled one. Each box is held to the recipe's 16px square, and the
 * group to the recipe's row, so a sheet that misses the recipes cannot pass.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    ...(
      [
        ["checked", { ...CHECKBOX_DEFAULTS, checked: true }],
        ["invalid", { ...CHECKBOX_DEFAULTS, invalid: true }],
      ] as const
    ).map(([state, options]) =>
      columnsCase({
        name: `checkbox-${state}`,
        draw: (react, effect, theme) => {
          const oracle = renderCheckboxOracle(options, theme);
          react.append(oracle.host);
          const fixture = mountCheckbox(options, effect);
          return async () => {
            oracle.unmount();
            await fixture.stop();
          };
        },
        ready: '[data-slot="checkbox"]',
        subject: '[data-slot="field"]',
        check: (sheet) => {
          for (const box of document.querySelectorAll('[data-slot="checkbox"]')) {
            expect(box.getBoundingClientRect().width, `${sheet}: the checkbox recipe's size`).toBe(16);
          }
        },
      })
    ),
    columnsCase({
      name: "checkbox-group",
      draw: (react, effect, theme) => {
        const oracle = renderCheckboxGroupOracle(theme);
        react.append(oracle.host);
        const fixture = mountCheckboxGroup(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="checkbox"]',
      subject: '[data-slot="checkbox-group"]',
      check: (sheet) => {
        for (const group of document.querySelectorAll('[data-slot="checkbox-group"]')) {
          expect(getComputedStyle(group).flexDirection, `${sheet}: the horizontal group's row`).toBe("row");
        }
      },
    }),
    columnsCase({
      name: "checkbox-group-framed",
      draw: (react, effect, theme) => {
        const options = { framed: true, invalid: true };
        const oracle = renderCheckboxGroupOracle(theme, options);
        react.append(oracle.host);
        const fixture = mountCheckboxGroup(effect, options);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="field-error"]',
      check: (sheet) => {
        const sets = document.querySelectorAll('[data-slot="field-set"]');
        expect(sets.length, `${sheet}: one fieldset per side`).toBe(2);
        for (const set of sets) {
          expect(getComputedStyle(set).flexDirection, `${sheet}: the frame's column`).toBe("column");
        }
      },
    }),
  ],
};
