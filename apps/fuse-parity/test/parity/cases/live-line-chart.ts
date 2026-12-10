import { expect, vi } from "vitest";

import { mountLiveLineChart } from "../../fixtures/effect/live-line-chart";
import type { LiveLineChartFixtureOptions } from "../../fixtures/effect/live-line-chart";
import { renderLiveLineChartOracle } from "../../fixtures/react/live-line-chart";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

/** The live line chart's parts. */
const SLOTS = new Set([
  "chart",
  "chart-description",
  "chart-instructions",
  "chart-frame",
  "chart-plot",
  "chart-surface",
  "live-line-chart-option",
  "chart-status",
  "chart-grid",
  "chart-grid-line",
  "chart-x-axis",
  "chart-x-tick",
  "chart-y-axis",
  "chart-y-tick",
  "chart-axis-sizer",
  "live-line-chart-area",
  "live-line-chart-area-path",
  "live-line-chart-line",
  "live-line-chart-line-path",
  "live-line-chart-live-dot",
  "chart-dot",
  "live-line-chart-badge",
  "live-line-chart-crosshair",
  "live-line-chart-crosshair-rule",
  "live-line-chart-tooltip",
  "chart-tooltip",
  "chart-tooltip-label",
  "chart-tooltip-items",
  "chart-tooltip-item",
  "chart-tooltip-value",
  "chart-table",
  "chart-table-content",
  "chart-background",
  "chart-headline",
  "chart-takeaway",
]);

const STATES: ReadonlyArray<LiveLineChartFixtureOptions["state"]> = ["marks", "readouts", "decor", "empty"];

/** The paused marks with both axes and the badge, the readouts and the table, the decor and the empty feed. */
export const parity: ParityModule = {
  order: 1070,
  cases: STATES.map((state) =>
    differenceCase(`LiveLineChart ${state}`, `live-line-chart/${state}`, async (compare) => {
      const { host: oracle } = renderLiveLineChartOracle({ state });
      const { host: effect } = mountLiveLineChart({ state });
      // Both draw once the plot is measured, which writes the line's path.
      const ready =
        state === "empty"
          ? '[data-slot="live-line-chart-line"]'
          : '[data-slot="live-line-chart-line-path"][d^="M"]';
      await vi.waitFor(() => {
        expect(effect.querySelector(ready)).not.toBeNull();
        expect(oracle.querySelector(ready)).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
