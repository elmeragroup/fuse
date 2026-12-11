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
  "chart-grid",
  "chart-grid-line",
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
  "chart-area-series",
  "chart-area",
  "chart-dots",
  "chart-marker",
  "chart-value-label",
  "chart-series-label",
  "chart-reference-line",
  "chart-reference-area",
  "chart-reference-label",
  "chart-reference-text",
  "chart-headline",
  "chart-active-value",
  "chart-active-value-line",
  "chart-active-value-rule",
  "chart-takeaway",
  "chart-background",
  "chart-empty",
  "empty",
  "empty-description",
  "chart-skeleton",
  "chart-skeleton-mark",
  "loader",
  "chart-crosshair",
  "chart-crosshair-mark",
  "chart-slot-label",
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
  ["area", '[data-slot="chart-active-dot"][data-value] [data-slot="chart-dot"][cx]'],
  ["points", '[data-slot="chart-marker"] [data-slot="chart-value-label"]'],
  ["figure", '[data-slot="chart-line"][d]:not([d=""])'],
  ["empty", '[data-slot="chart-empty"]'],
  ["skeleton", '[data-slot="loader"]'],
  ["references", '[data-slot="chart-reference-line"] + [data-slot="chart-reference-line"] [data-stack]'],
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
  ...["day", "night"].flatMap((key, index) => [
    `chart/area chart-area-series #${String(index + 1)}: data-chart-curve="monotone"`,
    `chart/area chart-area-series #${String(index + 1)}: data-chart-desc="area"`,
    `chart/area chart-area-series #${String(index + 1)}: data-chart-key="${key}"`,
    `chart/area chart-area-series #${String(index + 1)}: data-chart-owner="root"`,
  ]),
  'chart/points chart-dots: data-chart-desc="dots"',
  'chart/points chart-dots: data-chart-key="day"',
  'chart/points chart-dots: data-chart-owner="root"',
  'chart/points chart-marker: data-chart-at=""min""',
  'chart/points chart-marker: data-chart-desc="marker"',
  'chart/points chart-marker: data-chart-key="day"',
  'chart/points chart-marker: data-chart-owner="root"',
  'chart/points chart-line-series: data-chart-curve="monotone"',
  'chart/points chart-line-series: data-chart-desc="line"',
  'chart/points chart-line-series: data-chart-key="day"',
  'chart/points chart-line-series: data-chart-owner="root"',
  'chart/references chart-bar-series: data-chart-desc="bar"',
  'chart/references chart-bar-series: data-chart-key="day"',
  'chart/references chart-bar-series: data-chart-owner="root"',
  ...[
    ["chart-reference-line #1", "0", '{"kind":"line","y":1000}'],
    ["chart-reference-line #2", "1", '{"kind":"line","y":1050}'],
    ["chart-reference-area", "2", '{"kind":"area","x1":"Feb","x2":"Mar"}'],
  ].flatMap(([part, key, subject]) => [
    `chart/references ${part}: data-chart-desc="reference"`,
    `chart/references ${part}: data-chart-key="${key}"`,
    `chart/references ${part}: data-chart-labelled=""`,
    `chart/references ${part}: data-chart-owner="root"`,
    `chart/references ${part}: data-chart-ref="${subject}"`,
  ]),
  'chart/line chart-slot-label: data-chart-desc="slot-label"',
  'chart/line chart-slot-label: data-chart-format="null"',
  'chart/line chart-slot-label: data-chart-key="0"',
  'chart/line chart-slot-label: data-chart-owner="root"',
  'chart/references chart-active-value: data-chart-at="last"',
  'chart/references chart-active-value: data-chart-desc="active-value"',
  'chart/references chart-active-value: data-chart-key="day"',
  'chart/references chart-active-value: data-chart-owner="root"',
  'chart/references chart-active-value-line: data-chart-desc="active-value-line"',
  'chart/references chart-active-value-line: data-chart-key="day"',
  'chart/references chart-active-value-line: data-chart-owner="root"',
  'chart/figure chart-line-series: data-chart-curve="monotone"',
  'chart/figure chart-line-series: data-chart-desc="line"',
  'chart/figure chart-line-series: data-chart-key="night"',
  'chart/figure chart-line-series: data-chart-owner="root"',
  'chart/area chart-active-dot: data-chart-desc="active-dot"',
  'chart/area chart-active-dot: data-chart-key="night"',
  'chart/area chart-active-dot: data-chart-owner="root"',
];

/** Each bar's month, in the order the two series draw them. */
const BAR_MARKS = [...CHART_ROWS, ...CHART_ROWS].map(({ month }) => month);

/** Why a mark's elements sit in a group of Effect UI's own. */
const MARK_GROUP =
  "Effect UI's marks draw each series in a group the view keys, whose `data-mark` names the drawn element `DrawPlot` writes, before the outgoing group its crossfade copy fades out in";

/** Why an attached mark's outgoing element names its mark. */
const OUTGOING_FOR =
  "An Effect UI part returns one builder, so each layout draws its attached marks' outgoing elements after its parts, each naming its mark; React Fuse draws each beside its mark";

/** Why the tooltip's Base UI parts differ. */
const BASE_UI_POPUP =
  "Base UI's portal container and its own state attributes on the positioner and popup, which no Fuse recipe selects; Effect UI's positioner is a popover inside the figure, which carries its anchor for the placement to read";

/** Two animation frames, after which each renderer's measure and first draw have landed. */
const frames = async (): Promise<void> => {
  for (const _ of [1, 2]) await new Promise((resolve) => requestAnimationFrame(resolve));
};

/** The bar chart with its legend, tooltip and table, and the line and area charts at their default point. */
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
    ...Object.fromEntries(
      CHART_ROWS.map(({ month }, index) => [
        `chart/references chart-bar #${String(index + 1)}: data-mark="${month}" only in Effect`,
        MARK_GROUP,
      ])
    ),
    "chart/references chart-bar-series > g: 0 in React, 1 in Effect": MARK_GROUP,
    'chart/line chart-line-series > g #2: data-mark="line" only in Effect': MARK_GROUP,
    'chart/line chart-line-series > g #2: data-part="outgoing" only in React': MARK_GROUP,
    "chart/line chart-line-series > g: 2 in React, 3 in Effect": MARK_GROUP,
    'chart/area chart-area-series > g #2: data-mark="area" only in Effect': MARK_GROUP,
    'chart/area chart-area-series > g #2: data-part="outgoing" only in React': MARK_GROUP,
    'chart/area chart-area-series > g #3: data-part="outgoing" only in Effect': MARK_GROUP,
    'chart/area chart-area-series > g #4: data-part="outgoing" only in React': MARK_GROUP,
    "chart/area chart-area-series > g: 4 in React, 6 in Effect": MARK_GROUP,
    'chart/line chart-frame > div: data-outgoing-for="active-dot:root:day" only in Effect': OUTGOING_FOR,
    'chart/area chart-frame > div: data-outgoing-for="active-dot:root:night" only in Effect': OUTGOING_FOR,
    'chart/points chart-frame > div: data-outgoing-for="marker:root:day:"min"" only in Effect': OUTGOING_FOR,
    'chart/references chart-frame > div #1: data-outgoing-for="active-value:root:day" only in Effect':
      OUTGOING_FOR,
    'chart/references chart-frame > div #2: data-outgoing-for="active-value-line:root:day" only in Effect':
      OUTGOING_FOR,
    'chart/points chart-dots > g #1: data-mark="dots" only in Effect': MARK_GROUP,
    'chart/figure chart-line-series > g #2: data-mark="line" only in Effect': MARK_GROUP,
    'chart/figure chart-line-series > g #2: data-part="outgoing" only in React': MARK_GROUP,
    "chart/figure chart-line-series > g: 2 in React, 3 in Effect": MARK_GROUP,
    'chart/points chart-line-series > g #2: data-mark="line" only in Effect': MARK_GROUP,
    'chart/points chart-line-series > g #2: data-part="outgoing" only in React': MARK_GROUP,
    "chart/points chart-line-series > g: 2 in React, 3 in Effect": MARK_GROUP,
    ...Object.fromEntries(
      ["bar", "line", "area", "points", "references", "figure", "empty"].map((demo) => [
        `chart/${demo} chart: data-intro="none" only in React`,
        "React Fuse takes the entrance as the figure's `data-intro`; Effect UI takes it as the `intro` prop, which the figure does not carry",
      ])
    ),
    'chart/line chart-tooltip-positioner: data-align="center" only in React': BASE_UI_POPUP,
    'chart/line chart-tooltip-positioner: data-anchor="point" only in Effect': BASE_UI_POPUP,
    'chart/line chart-tooltip-positioner: data-open="" only in React': BASE_UI_POPUP,
    'chart/line chart-tooltip: data-align="center" only in React': BASE_UI_POPUP,
    'chart/line chart-tooltip: data-base-ui-focusable="" only in React': BASE_UI_POPUP,
  },
  idReferences: [],
  gatedData: TABLE_GATED_DATA,
};
