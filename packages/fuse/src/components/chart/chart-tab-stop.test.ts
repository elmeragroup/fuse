// Unit under test: the plot's keyboard options in each chart family's server markup. Oracle: the
// rule that a plot takes its tab stop with its first measured draw. The server measures nothing, so
// it writes every family's option, and no element of the plot's surface, the surface included,
// takes Tab. A gauge and a Sparkline have no option to write.
import { createElement } from "react";
import type { ReactElement } from "react";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LocaleProvider } from "../../intl/locale-context";
import { Chart } from "./chart-namespace";
import { ClockChart } from "./clock-chart-namespace";
import { LiveLineChart } from "./live-line-chart-namespace";
import { PieChart } from "./pie-chart-namespace";
import { RadarChart } from "./radar-chart-namespace";
import { RadialChart } from "./radial-chart-namespace";
import { ScatterChart } from "./scatter-chart-namespace";

const HOUR = 3_600_000;

/** Oslo midnight on 16 October 2026, under summer time. */
const DAY = Date.UTC(2026, 9, 15, 22);

const KWH = { kwh: { label: "kWh", color: "chart-1" } } as const;

const SHARES = {
  energy: { label: "Energi", color: "chart-1" },
  grid: { label: "Nett", color: "chart-2" },
} as const;

/** One chart of each family that has keyboard options. */
const FAMILIES: readonly { readonly family: string; readonly chart: () => ReactElement }[] = [
  {
    family: "cartesian",
    chart: () =>
      createElement(
        Chart.Root,
        {
          data: [
            { month: "Jan", kwh: 3 },
            { month: "Feb", kwh: 5 },
          ],
          config: KWH,
          xKey: "month",
          "aria-label": "Forbruk",
        },
        createElement(Chart.Bar, { dataKey: "kwh" })
      ),
  },
  {
    family: "pie",
    chart: () =>
      createElement(
        PieChart.Root,
        {
          data: [
            { part: "energy", kr: 60 },
            { part: "grid", kr: 40 },
          ],
          config: SHARES,
          nameKey: "part",
          valueKey: "kr",
          "aria-label": "Regning",
        },
        createElement(PieChart.Pie)
      ),
  },
  {
    family: "radial",
    chart: () =>
      createElement(
        RadialChart.Root,
        {
          data: [
            { budget: "energy", kwh: 412, limit: 500 },
            { budget: "grid", kwh: 168, limit: 200 },
          ],
          config: SHARES,
          nameKey: "budget",
          valueKey: "kwh",
          maxKey: "limit",
          "aria-label": "Budsjett",
        },
        createElement(RadialChart.Bar)
      ),
  },
  {
    family: "radar",
    chart: () =>
      createElement(RadarChart.Root, {
        data: [
          { zone: "NO1", kwh: 3 },
          { zone: "NO2", kwh: 1.5 },
          { zone: "NO3", kwh: 7 },
        ],
        config: KWH,
        nameKey: "zone",
        "aria-label": "Forbruk per sone",
      }),
  },
  {
    family: "clock",
    chart: () =>
      createElement(
        ClockChart.Root,
        {
          data: Array.from({ length: 24 }, (_, hour) => ({ start: DAY + hour * HOUR, kwh: 1 + (hour % 4) })),
          config: KWH,
          xKey: "start",
          cycle: "day",
          interval: "hour",
          "aria-label": "Døgn",
        },
        createElement(ClockChart.Column, { dataKey: "kwh" })
      ),
  },
  {
    family: "scatter",
    chart: () =>
      createElement(
        ScatterChart.Root,
        {
          data: [
            { t: -2, kwh: 20, s: "kwh" },
            { t: 18, kwh: 160, s: "kwh" },
          ],
          config: KWH,
          xKey: "t",
          yKey: "kwh",
          seriesKey: "s",
          "aria-label": "Forbruk mot temperatur",
        },
        createElement(ScatterChart.Points, { dataKey: "kwh" })
      ),
  },
  {
    family: "live line",
    chart: () =>
      createElement(
        LiveLineChart.Root,
        {
          data: [
            { time: DAY, value: 0 },
            { time: DAY + 10_000, value: 50 },
          ],
          "aria-label": "Spotpris nå",
        },
        createElement(LiveLineChart.Line)
      ),
  },
];

/** The elements that never close. */
const VOID = /^<(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)\b/u;

/**
 * The opening tags of the plot's surface and of every element inside it, read from the markup.
 * Elements that never close, such as `br`, take no depth.
 */
function surfaceTags(markup: string): string[] {
  const tags = markup.match(/<\/?[a-z][^>]*>/gu) ?? [];
  const start = tags.findIndex((tag) => !tag.startsWith("</") && tag.includes('data-slot="chart-surface"'));
  if (start === -1) return [];
  const opened: string[] = [];
  let depth = 0;
  for (const tag of tags.slice(start)) {
    if (tag.startsWith("</")) depth -= 1;
    else {
      opened.push(tag);
      if (!tag.endsWith("/>") && !VOID.test(tag)) depth += 1;
    }
    if (depth === 0) break;
  }
  return opened;
}

describe("a chart's server markup", () => {
  it.each(FAMILIES)("writes the $family plot's option with no tab stop", ({ chart }) => {
    const markup = renderToStaticMarkup(
      createElement(LocaleProvider, { locale: "nb-NO", timeZone: "Europe/Oslo", children: chart() })
    );
    const surface = surfaceTags(markup);
    expect(surface.filter((tag) => /\srole="option"/u.test(tag))).toHaveLength(1);
    expect(surface.filter((tag) => /\stabindex="0"/u.test(tag))).toEqual([]);
  });
});
