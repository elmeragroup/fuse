import { expect, vi } from "vitest";

import { METER_DEFAULTS, mountMeter } from "../../fixtures/effect/meter";
import type { MeterFixtureOptions } from "../../fixtures/effect/meter";
import { renderMeterOracle } from "../../fixtures/react/meter";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["meter", "meter-label", "meter-value", "meter-bar", "meter-bar-fill"]);

const STATES: ReadonlyArray<readonly [string, MeterFixtureOptions]> = [
  ["low", METER_DEFAULTS],
  ["warning", { ...METER_DEFAULTS, value: 85 }],
  ["full", { ...METER_DEFAULTS, value: 100, mode: "success-only-when-full" }],
  ["exceeded", { ...METER_DEFAULTS, value: 130, max: 120, mode: "inverted", valueLabel: "130 of 120 GB" }],
  ["neutral", { ...METER_DEFAULTS, mode: "neutral" }],
];

/** The Meter at each level and mode. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`Meter ${state}`, `meter/${state}`, async (compare) => {
      const { host: oracle } = renderMeterOracle(options);
      const { host: effect } = mountMeter(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="meter"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
