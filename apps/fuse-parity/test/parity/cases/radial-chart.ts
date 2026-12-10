import { expect, vi } from "vitest";

import { mountRadialChart } from "../../fixtures/effect/radial-chart";
import type { RadialChartFixtureOptions } from "../../fixtures/effect/radial-chart";
import { renderRadialChartOracle } from "../../fixtures/react/radial-chart";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

/** The radial chart's parts. */
const SLOTS = new Set([
  "radial-chart",
  "pie-chart-glow",
  "chart-background",
  "chart-skeleton",
  "chart-skeleton-mark",
  "chart-description",
  "chart-instructions",
  "chart-polar-frame",
  "chart-polar-cell",
  "chart-polar-plot",
  "chart-surface",
  "chart-status",
  "radial-chart-bar",
  "radial-chart-ring",
  "pie-chart-track",
  "pie-chart-center",
  "pie-chart-center-value",
  "pie-chart-center-max",
  "chart-legend",
  "chart-legend-item",
  "chart-swatch",
  "chart-table",
  "chart-table-content",
  "chart-tooltip-positioner",
  "chart-tooltip",
  "chart-tooltip-label",
  "chart-tooltip-items",
  "chart-tooltip-item",
  "chart-tooltip-value",
]);

const STATES: ReadonlyArray<RadialChartFixtureOptions["state"]> = [
  "rings",
  "dotted",
  "readouts",
  "tooltip",
  "decor",
  "skeleton",
];

/** The rings at rest with their tracks, dotted, with the center, the legend and the table, and with a default ring's popup. */
export const parity: ParityModule = {
  order: 1030,
  cases: STATES.map((state) =>
    differenceCase(`RadialChart ${state}`, `radial-chart/${state}`, async (compare) => {
      const { host: oracle } = renderRadialChartOracle({ state });
      const { host: effect } = mountRadialChart({ state });
      // Both draw once the entrance starts, which writes `data-drawn` on the figure, and the default
      // ring's popup shows once its lane is placed and the first frame, which carries
      // `data-starting-style`, has passed.
      const ready =
        state === "tooltip"
          ? '[data-slot="chart-tooltip-positioner"][data-side] [data-slot="chart-tooltip"][data-open]'
          : state === "skeleton"
            ? '[data-slot="chart-skeleton"]'
            : '[data-slot="radial-chart"][data-drawn]';
      await vi.waitFor(() => {
        expect(effect.querySelector(ready)).not.toBeNull();
        expect(oracle.querySelector(ready)).not.toBeNull();
        expect(effect.querySelector("[data-starting-style]")).toBeNull();
        expect(oracle.querySelector("[data-starting-style]")).toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
