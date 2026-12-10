import { expect, vi } from "vitest";

import { mountClockChart } from "../../fixtures/effect/clock-chart";
import type { ClockChartFixtureOptions } from "../../fixtures/effect/clock-chart";
import { renderClockChartOracle } from "../../fixtures/react/clock-chart";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

/** The clock chart's parts. */
const SLOTS = new Set([
  "clock-chart",
  "chart-description",
  "chart-instructions",
  "chart-polar-frame",
  "chart-polar-cell",
  "chart-polar-plot",
  "chart-surface",
  "chart-status",
  "clock-chart-grid",
  "clock-chart-angle-axis",
  "clock-chart-angle-label",
  "clock-chart-radius-axis",
  "clock-chart-radius-label",
  "clock-chart-area",
  "clock-chart-line",
  "clock-chart-column",
  "clock-chart-dots",
  "clock-chart-marker",
  "clock-chart-value-label",
  "clock-chart-scrubber",
  "clock-chart-now",
  "clock-chart-center",
  "clock-chart-active-value",
  "clock-chart-center-label",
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
  "chart-tooltip-total",
]);

const STATES: ReadonlyArray<ClockChartFixtureOptions["state"]> = ["series", "readouts", "tooltip"];

/** The series at rest over the grid and both axes, the stacked columns' readouts, and a default slot's popup. */
export const parity: ParityModule = {
  order: 1050,
  cases: STATES.map((state) =>
    differenceCase(`ClockChart ${state}`, `clock-chart/${state}`, async (compare) => {
      const { host: oracle } = renderClockChartOracle({ state });
      const { host: effect } = mountClockChart({ state });
      // Both draw once the entrance starts, which writes `data-drawn` on the figure, and the default
      // slot's popup shows once its lane is placed and the first frame, which carries
      // `data-starting-style`, has passed.
      const ready =
        state === "tooltip"
          ? '[data-slot="chart-tooltip-positioner"][data-side] [data-slot="chart-tooltip"][data-open]'
          : '[data-slot="clock-chart"][data-drawn]';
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
  // The clock's markers, which the stylesheet and the runtime read.
  gatedData: [
    "data-clock-series",
    "data-polar-layer",
    "data-polar-mark",
    "data-part",
    "data-group",
    "data-variant",
    "data-moving",
    "data-follow",
    "data-shown",
    "data-fade",
  ],
};
