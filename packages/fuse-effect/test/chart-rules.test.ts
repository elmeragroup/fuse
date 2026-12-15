// The cartesian chart's composition rules in production, rendered on the server in Node, where
// `NODE_ENV` is the process's own. Oracles: React Fuse's rules, which throw in production too
// (`chart/chart-root.tsx`, `chart/chart-panel.tsx`), the error code each rule names, and the charts
// React Fuse renders without one.
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ChartCompositionError,
  isChartDevelopment,
} from "@elmeragroup/fuse-core/components/chart/layout/errors";

import { BarChart, LineChart } from "../src/chart";
import type { ChartConfig } from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";

const CONFIG = {
  a: { label: "A", color: "chart-1" },
  b: { label: "B", color: "chart-2" },
} as const satisfies ChartConfig;

const DATA = [
  { name: "k1", a: 1, b: 2 },
  { name: "k2", a: 3, b: 1 },
];

const Case = Schema.Literals([
  "twice",
  "outside",
  "split-stack",
  "two-panels",
  "linear-bar",
  "point-bar",
  "linear-in-zone",
  "root-panel",
]);

/** One chart per case, which breaks the rule its case names, or none for a chart that passes. */
const RuleFixture = Html.component({
  name: "ChartRuleFixture",
  props: Schema.Struct({ rule: Case }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    switch (h.props.rule) {
      case "twice":
        return BarChart(h, {
          label: "Twice",
          props: { data: DATA, config: CONFIG, xKey: "name", selectedKey: null },
          view: (chart) => chart.root(h.figure, chart.bar({ dataKey: "a" }), chart.bar({ dataKey: "a" })),
        });
      case "outside":
        return BarChart(h, {
          label: "Outside",
          props: {
            data: DATA,
            config: CONFIG,
            xKey: "name",
            selectedKey: null,
            panels: [{ key: "all", series: ["a", "b"] }],
          },
          view: (chart) => chart.root(h.figure, chart.bar({ dataKey: "a" })),
        });
      case "split-stack":
        return BarChart(h, {
          label: "Split stack",
          props: {
            data: DATA,
            config: { a: { ...CONFIG.a, stack: "s" }, b: { ...CONFIG.b, stack: "s" } },
            xKey: "name",
            selectedKey: null,
            panels: [
              { key: "one", series: ["a"] },
              { key: "two", series: ["b"] },
            ],
          },
          view: (chart) => chart.root(h.figure),
        });
      case "two-panels":
        return BarChart(h, {
          label: "Two Panels",
          props: {
            data: DATA,
            config: CONFIG,
            xKey: "name",
            selectedKey: null,
            panels: [
              { key: "one", series: ["a", "b"] },
              { key: "two", series: ["b"] },
            ],
          },
          view: (chart) => chart.root(h.figure),
        });
      case "linear-bar":
        return BarChart(h, {
          label: "Linear bar",
          props: {
            data: [
              { x: 1, a: 1 },
              { x: 2, a: 2 },
            ],
            config: { a: CONFIG.a },
            xKey: "x",
            xScale: "linear",
            selectedKey: null,
          },
          view: (chart) => chart.root(h.figure, chart.bar({ dataKey: "a" })),
        });
      case "point-bar":
        return BarChart(h, {
          label: "Point bar",
          props: { data: DATA, config: CONFIG, xKey: "name", xScale: "point", selectedKey: null },
          view: (chart) => chart.root(h.figure, chart.bar({ dataKey: "a" })),
        });
      case "linear-in-zone":
        // A provider's zone is for the time axes under it, so a linear chart that names none passes.
        return LocaleProvider(h, {
          props: { locale: "en-US", timeZone: "Europe/Oslo" },
          view: () =>
            LineChart(h, {
              label: "Linear",
              props: {
                data: [
                  { x: 1, a: 1 },
                  { x: 2, a: 2 },
                ],
                config: { a: CONFIG.a },
                xKey: "x",
                xScale: "linear",
                selectedKey: null,
              },
              view: (chart) => chart.root(h.figure, chart.line({ dataKey: "a" })),
            }),
        });
      case "root-panel":
        return BarChart(h, {
          label: "Root Panel",
          props: {
            data: DATA,
            config: CONFIG,
            xKey: "name",
            selectedKey: null,
            panels: [{ key: "root", series: ["a", "b"] }],
          },
          view: (chart) =>
            chart.root(
              h.figure,
              chart.panel("root", h.div, (panel) => [panel.bar({ dataKey: "a" })])
            ),
        });
    }
  },
});

/** The composition rules a server render of the case fails with. */
const rulesOf = async (rule: typeof Case.Type): Promise<readonly string[]> => {
  const rendered = await Effect.runPromise(HtmlServer.renderToHtml(RuleFixture, { rule }));
  return rendered.failures.flatMap((failure) => {
    const error = Cause.squash(failure.cause);
    return error instanceof ChartCompositionError ? [error.rule] : [];
  });
};

describe("the chart's composition rules in production", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["twice", "series-drawn-twice"],
    ["outside", "part-outside-panel"],
    ["split-stack", "stack-across-panels"],
    ["two-panels", "series-in-two-panels"],
    ["linear-bar", "bar-on-linear-axis"],
    ["point-bar", "bar-needs-band"],
  ] as const)("fail the %s chart with %s", async (rule, code) => {
    vi.stubEnv("NODE_ENV", "production");
    expect(isChartDevelopment()).toBe(false);
    expect(await rulesOf(rule)).toEqual([code]);
  });

  it.each(["linear-in-zone", "root-panel"] as const)("pass the %s chart", async (rule) => {
    expect(await rulesOf(rule)).toEqual([]);
  });
});
