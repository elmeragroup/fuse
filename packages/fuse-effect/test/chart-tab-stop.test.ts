// Unit under test: the plot's keyboard options in each chart family's server HTML. Oracle: the rule
// React Fuse keeps, that a plot takes its tab stop with its first measured draw. The server
// measures nothing. Its listbox stays inert and hidden from assistive technology, with no keyboard
// instructions. A gauge and a Sparkline have no option to write.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { describe, expect, it } from "vitest";

import {
  BarChart,
  ClockChart,
  LiveLineChart,
  PieChart,
  RadarChart,
  RadialChart,
  ScatterChart,
} from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";

const Family = Schema.Literals(["cartesian", "pie", "radial", "radar", "clock", "scatter", "live line"]);

const HOUR = 3_600_000;

/** Oslo midnight on 16 October 2026, under summer time. */
const DAY = Date.UTC(2026, 9, 15, 22);

const KWH = { kwh: { label: "kWh", color: "chart-1" } } as const;

const SHARES = {
  energy: { label: "Energi", color: "chart-1" },
  grid: { label: "Nett", color: "chart-2" },
} as const;

/** One chart of the family its prop names. */
const FamilyPage = Html.component({
  name: "ChartTabStopPage",
  props: Schema.Struct({ family: Family }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    LocaleProvider(h, {
      props: { locale: "nb-NO", timeZone: "Europe/Oslo" },
      view: () => {
        switch (h.props.family) {
          case "cartesian":
            return BarChart(h, {
              label: "Forbruk",
              props: {
                data: [
                  { month: "Jan", kwh: 3 },
                  { month: "Feb", kwh: 5 },
                ],
                config: KWH,
                xKey: "month",
                selectedKey: null,
              },
              view: (chart) => chart.root(h.figure, chart.bar({ dataKey: "kwh" })),
            });
          case "pie":
            return PieChart(h, {
              label: "Regning",
              props: {
                data: [
                  { part: "energy", kr: 60 },
                  { part: "grid", kr: 40 },
                ],
                config: SHARES,
                nameKey: "part",
                valueKey: "kr",
              },
              view: (pie) => pie.root(h.figure, pie.pie()),
            });
          case "radial":
            return RadialChart(h, {
              label: "Budsjett",
              props: {
                data: [
                  { budget: "energy", kwh: 412, limit: 500 },
                  { budget: "grid", kwh: 168, limit: 200 },
                ],
                config: SHARES,
                nameKey: "budget",
                valueKey: "kwh",
                maxKey: "limit",
              },
              view: (radial) => radial.root(h.figure, radial.bar()),
            });
          case "radar":
            return RadarChart(h, {
              label: "Forbruk per sone",
              props: {
                data: [
                  { zone: "NO1", kwh: 3 },
                  { zone: "NO2", kwh: 1.5 },
                  { zone: "NO3", kwh: 7 },
                ],
                config: KWH,
                nameKey: "zone",
              },
              view: (radar) => radar.root(h.figure, radar.line({ dataKey: "kwh" })),
            });
          case "clock":
            return ClockChart(h, {
              label: "Døgn",
              props: {
                data: Array.from({ length: 24 }, (_, hour) => ({
                  start: DAY + hour * HOUR,
                  kwh: 1 + (hour % 4),
                })),
                config: KWH,
                xKey: "start",
                cycle: "day",
                interval: "hour",
              },
              view: (clock) => clock.root(h.figure, clock.line({ dataKey: "kwh" })),
            });
          case "scatter":
            return ScatterChart(h, {
              label: "Forbruk mot temperatur",
              props: {
                data: [
                  { t: -2, kwh: 20, s: "kwh" },
                  { t: 18, kwh: 160, s: "kwh" },
                ],
                config: KWH,
                xKey: "t",
                yKey: "kwh",
                seriesKey: "s",
              },
              view: (scatter) => scatter.root(h.figure, scatter.points({ dataKey: "kwh" })),
            });
          case "live line":
            return LiveLineChart(h, {
              label: "Spotpris nå",
              props: {
                data: [
                  { time: DAY, value: 0 },
                  { time: DAY + 10_000, value: 50 },
                ],
              },
              view: (live) => live.root(h.figure, live.line()),
            });
        }
      },
    }),
});

/** The elements that never close. */
const VOID = /^<(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)\b/u;

/**
 * The opening tags of the plot's surface and of every element inside it, read from the markup.
 * Elements that never close, such as `br`, take no depth.
 */
const surfaceTags = (html: string): string[] => {
  const tags = html.match(/<\/?[a-z][^>]*>/gu) ?? [];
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
};

describe("a chart's server HTML", () => {
  it.each(Family.literals)("keeps the %s plot inert and withholds keyboard instructions", async (family) => {
    const rendered = await Effect.runPromise(HtmlServer.renderToHtml(FamilyPage, { family }));
    expect(rendered.failures).toEqual([]);
    const surface = surfaceTags(rendered.html);
    expect(surface[0]).toMatch(/\sinert(?:[=> ]|$)/u);
    expect(surface[0]).toContain('aria-hidden="true"');
    expect(surface.some((tag) => tag.includes("aria-describedby="))).toBe(false);
    expect(rendered.html).toMatch(/<p(?=[^>]*data-slot="chart-instructions")[^>]*\shidden[ =>]/u);
    expect(surface.filter((tag) => /\srole="option"/u.test(tag))).toHaveLength(1);
    expect(surface.filter((tag) => /\stabindex="0"/u.test(tag))).toEqual([]);
  });
});
