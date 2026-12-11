import { expect, vi } from "vitest";

import { mountGaugeChart } from "../../fixtures/effect/gauge-chart";
import type { GaugeChartFixtureOptions } from "../../fixtures/effect/gauge-chart";
import { renderGaugeChartOracle } from "../../fixtures/react/gauge-chart";
import { differenceCase, forCases } from "../parity-module";
import type { ParityModule } from "../parity-module";

/** The gauge's parts. */
const SLOTS = new Set([
  "gauge-chart",
  "chart-polar-frame",
  "chart-polar-cell",
  "gauge-chart-meter",
  "gauge-chart-track",
  "gauge-chart-fill",
  "gauge-chart-glow",
  "gauge-chart-notch",
  "gauge-chart-ruler",
  "gauge-chart-tick",
  "gauge-chart-ruler-label",
  "gauge-chart-needle",
  "gauge-chart-sector",
  "gauge-chart-progress-ring",
  "gauge-chart-dots",
  "gauge-chart-dot",
  "gauge-chart-zone",
  "gauge-chart-zone-band",
  "gauge-chart-center",
  "gauge-chart-center-value",
  "gauge-chart-center-label",
  "chart-empty",
]);

/** Why the meter names a label part the gauge never draws. */
const KIT_LABEL =
  "the kit Meter's root always lists its label part's id in aria-labelledby; the gauge draws no label part and names the meter with aria-label, which a screen reader reads because it skips an id that nothing has";

const STATES: ReadonlyArray<GaugeChartFixtureOptions["state"]> = [
  "notches",
  "solid",
  "sector",
  "empty",
  "over",
];

/** The gauge at rest with each family of parts, with no reading, and past its max. */
export const parity: ParityModule = {
  order: 1010,
  cases: STATES.map((state) =>
    differenceCase(`GaugeChart ${state}`, `gauge-chart/${state}`, async (compare) => {
      const { host: oracle } = renderGaugeChartOracle({ state });
      const { host: effect } = mountGaugeChart({ state });
      // Both draw once the entrance starts, which writes `data-drawn` on the figure.
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="gauge-chart"][data-drawn]')).not.toBeNull();
        expect(oracle.querySelector('[data-slot="gauge-chart"][data-drawn]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: forCases(
    STATES.filter((state) => state !== "empty").map((state) => `gauge-chart/${state}`),
    'gauge-chart-meter: aria-labelledby="→?" only in Effect',
    KIT_LABEL
  ),
  recorded: {},
  idReferences: [],
  gatedData: [],
};
