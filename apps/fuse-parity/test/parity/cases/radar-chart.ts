import { expect, vi } from "vitest";

import { mountRadarChart } from "../../fixtures/effect/radar-chart";
import type { RadarChartFixtureOptions } from "../../fixtures/effect/radar-chart";
import { renderRadarChartOracle } from "../../fixtures/react/radar-chart";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

/** The radar chart's parts. */
const SLOTS = new Set([
  "radar-chart",
  "chart-description",
  "chart-instructions",
  "chart-polar-frame",
  "chart-polar-cell",
  "chart-polar-plot",
  "chart-surface",
  "chart-status",
  "radar-chart-grid",
  "radar-chart-grid-ring",
  "radar-chart-spoke",
  "radar-chart-angle-axis",
  "radar-chart-angle-label",
  "radar-chart-radius-axis",
  "radar-chart-radius-label",
  "radar-chart-area",
  "radar-chart-area-path",
  "radar-chart-line",
  "radar-chart-line-path",
  "radar-chart-dots",
  "radar-chart-dot",
  "radar-chart-active-dot",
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

const STATES: ReadonlyArray<RadarChartFixtureOptions["state"]> = ["series", "readouts", "tooltip"];

/** The series at rest over the grid and both axes, with the legend and the table, and with a default spoke's popup. */
export const parity: ParityModule = {
  order: 1040,
  cases: STATES.map((state) =>
    differenceCase(`RadarChart ${state}`, `radar-chart/${state}`, async (compare) => {
      const { host: oracle } = renderRadarChartOracle({ state });
      const { host: effect } = mountRadarChart({ state });
      // Both draw once the entrance starts, which writes `data-drawn` on the figure, and the default
      // spoke's popup shows once its lane is placed and the first frame, which carries
      // `data-starting-style`, has passed.
      const ready =
        state === "tooltip"
          ? '[data-slot="chart-tooltip-positioner"][data-side] [data-slot="chart-tooltip"][data-open]'
          : '[data-slot="radar-chart"][data-drawn]';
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
  // The radar's markers, which the stylesheet and the runtime read.
  gatedData: [
    "data-radar-series",
    "data-polar-layer",
    "data-polar-mark",
    "data-outside",
    "data-zero",
    "data-part",
    "data-min",
    "data-hidden",
    "data-follow",
    "data-value",
    "data-shown",
  ],
};
