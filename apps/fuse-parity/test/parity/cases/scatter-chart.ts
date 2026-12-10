import { expect, vi } from "vitest";

import { mountScatterChart } from "../../fixtures/effect/scatter-chart";
import type { ScatterChartFixtureOptions } from "../../fixtures/effect/scatter-chart";
import { renderScatterChartOracle } from "../../fixtures/react/scatter-chart";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

/** The scatter chart's parts. */
const SLOTS = new Set([
  "chart",
  "chart-description",
  "chart-instructions",
  "chart-frame",
  "chart-plot",
  "chart-surface",
  "chart-scatter-option",
  "chart-status",
  "chart-points",
  "chart-points-path",
  "chart-line-series",
  "chart-line",
  "chart-active-dot",
  "chart-dot",
  "chart-grid",
  "chart-grid-line",
  "chart-x-axis",
  "chart-x-tick",
  "chart-y-axis",
  "chart-y-tick",
  "chart-axis-sizer",
  "chart-axis-label",
  "chart-reference-line",
  "chart-reference-rule",
  "chart-reference-label",
  "chart-reference-text",
  "chart-legend",
  "chart-legend-item",
  "chart-swatch",
  "chart-series-label",
  "chart-table",
  "chart-table-content",
  "chart-background",
  "chart-headline",
  "chart-takeaway",
  "chart-empty",
  "chart-skeleton",
  "chart-skeleton-mark",
]);

const STATES: ReadonlyArray<ScatterChartFixtureOptions["state"]> = [
  "marks",
  "guides",
  "readouts",
  "decor",
  "empty",
  "skeleton",
];

/** The marks at rest, the guides, the legend and the table, the decor, the empty state and the skeleton. */
export const parity: ParityModule = {
  order: 1060,
  cases: STATES.map((state) =>
    differenceCase(`ScatterChart ${state}`, `scatter-chart/${state}`, async (compare) => {
      const { host: oracle } = renderScatterChartOracle({ state });
      const { host: effect } = mountScatterChart({ state });
      // Both draw once the plot is measured, which writes each series' path.
      const ready =
        state === "skeleton"
          ? '[data-slot="chart-skeleton"]'
          : state === "empty"
            ? '[data-slot="chart-empty"]'
            : '[data-slot="chart-points-path"][d^="M"]';
      await vi.waitFor(() => {
        expect(effect.querySelector(ready)).not.toBeNull();
        expect(oracle.querySelector(ready)).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  // Effect UI takes `intro` as a prop, where React Fuse reads `data-intro` off the figure.
  recorded: Object.fromEntries(
    STATES.filter((state) => state !== "skeleton").map((state) => [
      `scatter-chart/${state} chart: data-intro="none" only in React`,
      "Effect UI's `intro` is a prop, where React Fuse reads `data-intro` off the figure",
    ])
  ),
  idReferences: [],
  gatedData: [],
};
