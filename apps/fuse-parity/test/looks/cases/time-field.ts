import { expect } from "vitest";

import { mountTimeField, TIME_FIELD_DEFAULTS } from "../../fixtures/effect/time-field";
import type { TimeFieldFixtureOptions } from "../../fixtures/effect/time-field";
import { renderTimeFieldOracle } from "../../fixtures/react/time-field";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const STATES: ReadonlyArray<readonly [string, TimeFieldFixtureOptions]> = [
  ["default", TIME_FIELD_DEFAULTS],
  ["invalid", { ...TIME_FIELD_DEFAULTS, invalid: true }],
  ["sm", { ...TIME_FIELD_DEFAULTS, size: "sm" }],
];

/**
 * The TimeField against React Fuse's Input holding the same text, its oracle. Each case first holds
 * both inputs to the 24px target floor and to tabular figures, so a sheet that misses the recipe
 * fails there.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `time-field-${state}`,
      draw: (react, effect, theme) => {
        const oracle = renderTimeFieldOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountTimeField(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: 'input[aria-label="Starts at"]',
      check: (sheet) => {
        const inputs = document.querySelectorAll("input:not([type=hidden])");
        expect(inputs.length, `${sheet}: one input per side`).toBe(2);
        for (const input of inputs) {
          expect(
            Number.parseFloat(getComputedStyle(input).height),
            `${sheet}: the input's height`
          ).toBeGreaterThanOrEqual(24);
          expect(getComputedStyle(input).fontVariantNumeric, `${sheet}: tabular figures`).toBe(
            "tabular-nums"
          );
        }
      },
    })
  ),
};
