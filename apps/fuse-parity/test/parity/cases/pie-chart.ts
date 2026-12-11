import { expect, vi } from "vitest";

import { mountPieChart } from "../../fixtures/effect/pie-chart";
import type { PieChartFixtureOptions } from "../../fixtures/effect/pie-chart";
import { renderPieChartOracle } from "../../fixtures/react/pie-chart";
import { differenceCase, forParts, upTo } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { TOGGLE_ENABLED } from "../shared-causes";

/** The pie's parts. */
const SLOTS = new Set([
  "pie-chart",
  "pie-chart-labels",
  "pie-chart-label",
  "pie-chart-leader",
  "pie-chart-glow",
  "chart-background",
  "chart-series-label",
  "chart-legend-share",
  "chart-skeleton",
  "chart-skeleton-mark",
  "chart-description",
  "chart-instructions",
  "chart-polar-frame",
  "chart-polar-cell",
  "chart-polar-plot",
  "chart-surface",
  "chart-status",
  "pie-chart-pie",
  "pie-chart-sector",
  "pie-chart-center",
  "pie-chart-center-value",
  "pie-chart-center-share",
  "pie-chart-center-name",
  "chart-legend",
  "chart-legend-item",
  "chart-legend-toggle-group",
  "chart-legend-toggle",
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

const STATES: ReadonlyArray<PieChartFixtureOptions["state"]> = [
  "donut",
  "legend",
  "fold",
  "table",
  "tooltip",
  "decor",
  "skeleton",
];

/**
 * The pie at rest with its center, its legend and toggles, a fold into Other, its table, a default
 * slice's popup, its background, glow and outside labels, and its skeleton.
 */
export const parity: ParityModule = {
  order: 1020,
  cases: STATES.map((state) =>
    differenceCase(`PieChart ${state}`, `pie-chart/${state}`, async (compare) => {
      const { host: oracle } = renderPieChartOracle({ state });
      const { host: effect } = mountPieChart({ state });
      // Both draw once the entrance starts, which writes `data-drawn` on the figure, and the default
      // slice's popup shows once its lane is placed and the first frame, which carries
      // `data-starting-style`, has passed.
      const ready =
        state === "tooltip"
          ? '[data-slot="chart-tooltip-positioner"][data-side] [data-slot="chart-tooltip"][data-open]'
          : state === "skeleton"
            ? '[data-slot="chart-skeleton"]'
            : '[data-slot="pie-chart"][data-drawn]';
      await vi.waitFor(() => {
        expect(effect.querySelector(ready)).not.toBeNull();
        expect(oracle.querySelector(ready)).not.toBeNull();
        expect(effect.querySelector("[data-starting-style]")).toBeNull();
        expect(oracle.querySelector("[data-starting-style]")).toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: forParts(
    "pie-chart/legend chart-legend-toggle",
    upTo(4),
    'aria-disabled="false" only in React',
    TOGGLE_ENABLED
  ),
  recorded: {},
  idReferences: [],
  gatedData: [],
};
