import { expect } from "vitest";

import { METER_DEFAULTS, mountMeter } from "../../fixtures/effect/meter";
import type { MeterFixtureOptions } from "../../fixtures/effect/meter";
import { renderMeterOracle } from "../../fixtures/react/meter";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const CASES: ReadonlyArray<readonly [string, MeterFixtureOptions]> = [
  ["meter-low", METER_DEFAULTS],
  ["meter-warning", { ...METER_DEFAULTS, value: 85 }],
  ["meter-full", { ...METER_DEFAULTS, value: 100, mode: "success-only-when-full" }],
];

/**
 * The Meter low, at the warning level with its glyph, and full with the success glyph. Zero
 * differing pixels proves the renderers match, not that either is styled, so each case first holds
 * the fill to the value's share of the 6px bar: a sheet that misses the recipe leaves the bar with no
 * height and the fill unplaced.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: CASES.map(([name, options]) =>
    columnsCase({
      name,
      draw: (react, effect, theme) => {
        const oracle = renderMeterOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountMeter(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="meter-bar-fill"]',
      check: (sheet) => {
        for (const bar of document.querySelectorAll('[data-slot="meter-bar"]')) {
          const box = bar.getBoundingClientRect();
          expect(box.height, `${sheet}: the bar recipe's height`).toBe(6);
          const fill = bar.querySelector('[data-slot="meter-bar-fill"]');
          if (fill === null) throw new Error("expected the fill");
          const share = fill.getBoundingClientRect().width / box.width;
          expect(Math.abs(share - options.value / options.max), `${sheet}: the fill's share`).toBeLessThan(
            0.01
          );
        }
      },
    })
  ),
};
