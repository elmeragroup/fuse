import { expect, vi } from "vitest";

import { CHART_ROWS, mountChart } from "../../fixtures/effect/chart";
import type { ChartFixtureOptions } from "../../fixtures/effect/chart";
import { renderChartOracle } from "../../fixtures/react/chart";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { TABLE_GATED_DATA } from "./table";

/** The cartesian chart's parts, and the Table parts its data table draws. */
const SLOTS = new Set([
  "chart",
  "chart-frame",
  "chart-surface",
  "chart-plot",
  "chart-point",
  "chart-description",
  "chart-instructions",
  "chart-status",
  "chart-axis-sizer",
  "chart-x-axis",
  "chart-x-tick",
  "chart-y-axis",
  "chart-y-tick",
  "chart-bar-group",
  "chart-bar-series",
  "chart-bar-marks",
  "chart-bar",
  "chart-bar-active",
  "chart-line-series",
  "chart-line",
  "chart-series-label",
  "chart-crosshair",
  "chart-crosshair-mark",
  "chart-active-dot",
  "chart-dot",
  "chart-legend",
  "chart-legend-item",
  "chart-swatch",
  "chart-tooltip-positioner",
  "chart-tooltip",
  "chart-tooltip-bridge",
  "chart-tooltip-label",
  "chart-tooltip-items",
  "chart-tooltip-item",
  "chart-tooltip-value",
  "chart-table",
  "chart-table-toggle",
  "chart-table-content",
  "table-container",
  "table-viewport",
  "table-focus-indicator",
  "table",
  "table-caption",
  "table-header",
  "table-body",
  "table-row",
  "table-head",
  "table-cell",
]);

/**
 * Each demo, and the part that shows once its side has measured and drawn: the line's popup open
 * and placed, which Effect UI's opens once the observer reports the plot in view.
 */
const DEMOS: ReadonlyArray<readonly [ChartFixtureOptions["demo"], string]> = [
  ["bar", '[data-slot="chart-bar"]'],
  ["line", '[data-slot="chart-tooltip-positioner"][data-side] [data-slot="chart-tooltip"][data-open]'],
];

/**
 * The tooltip parts a bar chart draws before its first open, with their counts: the popup, its
 * label, the items of both series with their swatches, names and values, and the gap's bridge.
 */
const CLOSED_POPUP: ReadonlyArray<readonly [string, number]> = [
  ["chart-tooltip-positioner", 1],
  ["chart-tooltip", 1],
  ["chart-tooltip-bridge", 1],
  ["chart-tooltip-label", 1],
  ["chart-tooltip-items", 1],
  ["chart-tooltip-item", 2],
  ["chart-tooltip-value", 2],
];

/** Why the closed popup's parts show only in Effect. */
const CLOSED_POPUP_CAUSE =
  "Effect UI's tooltip draws its closed popup, empty of any point, from the first render; React Fuse mounts its portal on the first open and keeps it mounted after, with the same closed content";

/** Why Effect UI's marks carry descriptor markers. */
const DESCRIPTOR =
  "Effect UI's parts write private descriptor markers that its Root scans from the DOM to learn its marks; React Fuse registers its marks through context";

/** Each descriptor marker the cases' marks write, by the part and its place among its kind. */
const DESCRIPTORS: ReadonlyArray<string> = [
  'chart/bar chart-bar-group: data-chart-desc="bar-group"',
  'chart/bar chart-bar-group: data-chart-owner="root"',
  ...[
    ["#1", "day", "0 2"],
    ["#2", "night", "1 2"],
  ].flatMap(([nth, key, sub]) => [
    `chart/bar chart-bar-series ${nth}: data-chart-desc="bar"`,
    `chart/bar chart-bar-series ${nth}: data-chart-key="${key}"`,
    `chart/bar chart-bar-series ${nth}: data-chart-owner="root"`,
    `chart/bar chart-bar-series ${nth}: data-chart-sub="${sub}"`,
  ]),
  ...[
    ["chart-active-dot", "active-dot", "day"],
    ["chart-crosshair", "crosshair", "line"],
    ["chart-line-series", "line", "day"],
  ].flatMap(([slot, desc, key]) => [
    `chart/line ${slot}: data-chart-desc="${desc}"`,
    `chart/line ${slot}: data-chart-key="${key}"`,
    `chart/line ${slot}: data-chart-owner="root"`,
  ]),
  'chart/line chart-line-series: data-chart-curve="monotone"',
];

/** Each bar's month, in the order the two series draw them. */
const BAR_MARKS = [...CHART_ROWS, ...CHART_ROWS].map(({ month }) => month);

/** Why a mark's elements sit in a group of Effect UI's own. */
const MARK_GROUP =
  "Effect UI's marks draw each series in a group the view keys, whose `data-mark` names the drawn element `DrawPlot` writes; a Line draws no outgoing copy, as it runs no crossfade";

/** Why the tooltip's Base UI parts differ. */
const BASE_UI_POPUP =
  "Base UI's portal container and its own state attributes on the positioner and popup, which no Fuse recipe selects; Effect UI's positioner is a popover inside the figure, which carries its anchor for the placement to read";

/** Two animation frames, after which each renderer's measure and first draw have landed. */
const frames = async (): Promise<void> => {
  for (const _ of [1, 2]) await new Promise((resolve) => requestAnimationFrame(resolve));
};

/** The bar chart with its legend, tooltip and table, and the line chart at its default point. */
export const parity: ParityModule = {
  order: 1000,
  cases: DEMOS.map(([demo, ready]) =>
    differenceCase(`Chart ${demo}`, `chart/${demo}`, async (compare) => {
      const { host: oracle } = renderChartOracle({ demo });
      const { host: effect } = mountChart({ demo });
      await vi.waitFor(() => {
        expect(oracle.querySelector(ready)).not.toBeNull();
        expect(effect.querySelector(ready)).not.toBeNull();
      });
      await frames();
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {
    ...Object.fromEntries(
      CLOSED_POPUP.map(([slot, count]) => [
        `chart/bar ${slot}: 0 in React, ${String(count)} in Effect`,
        CLOSED_POPUP_CAUSE,
      ])
    ),
    // The legend's two entries, and the closed popup's two items.
    "chart/bar chart-series-label: 2 in React, 4 in Effect": CLOSED_POPUP_CAUSE,
    "chart/bar chart-swatch: 2 in React, 4 in Effect": CLOSED_POPUP_CAUSE,
  },
  recorded: {
    ...Object.fromEntries(DESCRIPTORS.map((line) => [`${line} only in Effect`, DESCRIPTOR])),
    ...Object.fromEntries(
      BAR_MARKS.map((month, index) => [
        `chart/bar chart-bar #${String(index + 1)}: data-mark="${month}" only in Effect`,
        MARK_GROUP,
      ])
    ),
    "chart/bar chart-bar-series > g: 0 in React, 2 in Effect": MARK_GROUP,
    'chart/line chart-line-series > g #2: data-mark="line" only in Effect': MARK_GROUP,
    'chart/line chart-line-series > g #2: data-part="outgoing" only in React': MARK_GROUP,
    "chart/line chart-line-series > g: 2 in React, 3 in Effect": MARK_GROUP,
    ...Object.fromEntries(
      ["bar", "line"].map((demo) => [
        `chart/${demo} chart: data-intro="none" only in React`,
        "React Fuse takes the entrance as the figure's `data-intro`; Effect UI takes it as the `intro` prop, which the figure does not carry",
      ])
    ),
    "chart/line chart-frame > div: 1 in React, 0 in Effect": BASE_UI_POPUP,
    'chart/line chart-tooltip-positioner: data-align="center" only in React': BASE_UI_POPUP,
    'chart/line chart-tooltip-positioner: data-anchor="point" only in Effect': BASE_UI_POPUP,
    'chart/line chart-tooltip-positioner: data-open="" only in React': BASE_UI_POPUP,
    'chart/line chart-tooltip: data-align="center" only in React': BASE_UI_POPUP,
    'chart/line chart-tooltip: data-base-ui-focusable="" only in React': BASE_UI_POPUP,
  },
  idReferences: [],
  gatedData: TABLE_GATED_DATA,
};
