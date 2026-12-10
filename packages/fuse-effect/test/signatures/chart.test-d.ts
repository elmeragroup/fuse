import type * as Html from "effect/ui/html/Html";

import {
  Chart,
  ClockChart,
  ClockChartSkeleton,
  GaugeChart,
  GaugeChartSkeleton,
  LiveLineChart,
  PieChart,
  PieChartSkeleton,
  RadarChart,
  RadarChartSkeleton,
  RadialChart,
  RadialChartSkeleton,
  ScatterChart,
  ScatterChartSkeleton,
  Sparkline,
  SparklineHover,
} from "../../src/chart";
import type {
  ChartConfig,
  ChartPanel,
  LiveLineChartCurve,
  PolarTooltipContent,
  RadialChartParts,
} from "../../src/chart";

type Msg = "selected";

declare const h: Html.H<Msg>;

const rows = [{ month: "Jan", day: 1531, night: 881, note: "cold" }];

const config = {
  day: { label: "Day", color: "chart-1" },
  night: { label: "Night", color: "chart-2" },
} as const satisfies ChartConfig;

const props = { data: rows, config, xKey: "month", selectedKey: null } as const;

// A mark, the legend's keys and the selected key name the config's series.
Chart(h, {
  label: "Consumption",
  props: { ...props, selectedKey: "night" },
  view: (chart) =>
    chart.root(
      h.figure,
      chart.bar({ dataKey: "day" }),
      chart.line({ dataKey: "night" }),
      chart.activeDot({ dataKey: "night" })
    ),
});

Chart(h, {
  label: "Consumption",
  props,
  // @ts-expect-error -- "note" is a row key, not one of the config's series.
  view: (chart) => chart.root(h.figure, chart.bar({ dataKey: "note" })),
});

Chart(h, {
  label: "Consumption",
  // @ts-expect-error -- "evening" is not one of the config's series.
  props: { ...props, selectedKey: "evening" },
  view: (chart) => chart.root(h.figure),
});

Chart(h, {
  label: "Consumption",
  // @ts-expect-error -- "year" is not a key of the rows.
  props: { ...props, xKey: "year" },
  view: (chart) => chart.root(h.figure),
});

// A BarGroup's body draws only the series it lists.
Chart(h, {
  label: "Consumption",
  props,
  view: (chart) =>
    chart.root(
      h.figure,
      chart.barGroup({ series: ["day"] }, (group) => [
        group.bar({ dataKey: "day" }),
        // @ts-expect-error -- "night" is a series the group does not list.
        group.bar({ dataKey: "night" }),
      ])
    ),
});

// A Panel is named by a declared key, and its body draws only that Panel's series.
Chart(h, {
  label: "Consumption",
  props: {
    ...props,
    panels: [
      { key: "top", series: ["day"] },
      { key: "bottom", series: ["night"] },
    ],
  },
  view: (chart) =>
    chart.root(
      h.figure,
      chart.panel("top", h.div, (panel) => [
        panel.bar({ dataKey: "day" }),
        // @ts-expect-error -- "night" draws in the bottom Panel, not this one.
        panel.bar({ dataKey: "night" }),
      ]),
      // @ts-expect-error -- "middle" is not a declared Panel.
      chart.panel("middle", h.div, () => [])
    ),
});

// The chart takes a name: its label, or the id of an element that names it.
Chart(h, { labelledBy: "heading", props, view: (chart) => chart.root(h.figure) });

// @ts-expect-error -- a chart with neither `label` nor `labelledBy` has no name.
Chart(h, { props, view: (chart) => chart.root(h.figure) });

// Every series part names one of the config's series, and the plot's decorations sit beside them.
Chart(h, {
  label: "Consumption",
  props,
  view: (chart) =>
    chart.root(
      h.figure,
      chart.headline().children(chart.headlineValue({ dataKey: "day" })),
      chart.grid(),
      chart.background(),
      chart.area({ dataKey: "day" }),
      chart.dots({ dataKey: "day" }),
      chart.marker({ dataKey: "day", at: "max", valueLabel: {} }),
      chart.referenceLine({ y: 1000, label: "Cap" }),
      chart.referenceArea({ x1: "Jan", x2: "Jan" }),
      chart.activeValue({ dataKey: "night" }),
      chart.activeValueLine({ dataKey: "night", valueLabel: {} }),
      chart.crosshair(),
      chart.slotLabel(),
      chart.empty(),
      chart.glow().children(chart.line({ dataKey: "night" }))
    ),
});

Chart(h, {
  label: "Consumption",
  props,
  view: (chart) =>
    chart.root(
      h.figure,
      // @ts-expect-error -- "note" is a row key, not one of the config's series.
      chart.area({ dataKey: "note" }),
      // @ts-expect-error -- "note" is a row key, not one of the config's series.
      chart.dots({ dataKey: "note" }),
      // @ts-expect-error -- "note" is a row key, not one of the config's series.
      chart.marker({ dataKey: "note", at: "max" }),
      // @ts-expect-error -- "note" is a row key, not one of the config's series.
      chart.activeValue({ dataKey: "note" }),
      // @ts-expect-error -- "note" is a row key, not one of the config's series.
      chart.activeValueLine({ dataKey: "note" })
    ),
});

// Panels listed at run time take any declared key, and each body draws the list's series.
declare const listedPanels: readonly ChartPanel<"day">[];
Chart(h, {
  label: "Consumption",
  props: { ...props, panels: listedPanels },
  view: (chart) =>
    chart.root(
      h.figure,
      chart.panel("top", h.div, (panel) => [
        panel.bar({ dataKey: "day" }),
        // @ts-expect-error -- "night" is a series no listed Panel draws.
        panel.bar({ dataKey: "night" }),
      ])
    ),
});

// A Panel's value parts name only that Panel's series.
Chart(h, {
  label: "Consumption",
  props: { ...props, panels: [{ key: "top", series: ["day"] }] },
  view: (chart) =>
    chart.root(
      h.figure,
      chart.panel("top", h.div, (panel) => [
        panel.activeValue({ dataKey: "day" }),
        // @ts-expect-error -- "night" is not one of the Panel's series.
        panel.activeValue({ dataKey: "night" }),
      ])
    ),
});

// A Sparkline names its range sentence's slots with all of `start`, `interval` and `timeZone`.
Sparkline(h, { label: "Spot", data: [1, 2], locale: "en-US" });
Sparkline(h, {
  label: "Spot",
  data: [1, 2],
  locale: "en-US",
  start: 0,
  interval: "hour",
  timeZone: "Europe/Oslo",
});
// @ts-expect-error -- `start` needs `interval` and `timeZone`.
Sparkline(h, { label: "Spot", data: [1, 2], locale: "en-US", start: 0 });

// A Sparkline has no current slot, so its emphasis takes no "now".
// @ts-expect-error -- "now" names no value of a Sparkline.
Sparkline(h, { label: "Spot", data: [1, 2], locale: "en-US", emphasis: "now" });
Sparkline(h, { label: "Spot", data: [1, 2], locale: "en-US", emphasis: "last" });

// SparklineHover takes any HTML element, and no svg.
SparklineHover(h, { element: h.section });
// @ts-expect-error -- the wrapper is an HTML element around the Sparklines.
SparklineHover(h, { element: h.svg });

// A gauge is named by a label or a heading's id, and draws its parts inside its figure.
GaugeChart(h, {
  label: "Consumption this hour",
  props: { value: 3.9, max: 5 },
  view: (gauge) =>
    gauge.root(
      h.figure,
      gauge.track({ variant: "solid" }),
      gauge.fill({ color: "chart-2" }),
      gauge.zone({ from: 4, to: 5, color: "chart-sentiment-negative" }),
      gauge.ruler({ element: h.div.class("ruler"), variant: "outside" }),
      gauge.center(h.div, gauge.centerValue(), gauge.centerLabel(h.span).children("kWh")),
      gauge.empty()
    ),
});
GaugeChart(h, { labelledBy: "peak", props: { value: null, max: 5 }, view: (gauge) => gauge.root(h.figure) });
// @ts-expect-error -- a gauge needs a name.
GaugeChart(h, { props: { value: 1, max: 5 }, view: (gauge) => gauge.root(h.figure) });
GaugeChart(h, {
  label: "Gauge",
  props: { value: 1, max: 5 },
  view: (gauge) =>
    gauge.root(
      h.figure,
      // @ts-expect-error -- a Zone needs its range and its color role.
      gauge.zone({ from: 4 }),
      // @ts-expect-error -- the Track draws notches or a solid band.
      gauge.track({ variant: "dashed" }),
      // @ts-expect-error -- a color is a gauge role, such as `chart-1`.
      gauge.fill({ color: "red" })
    ),
});
GaugeChart(h, {
  label: "Gauge",
  props: { value: 1, max: 5 },
  // @ts-expect-error -- the gauge's root is a figure.
  view: (gauge) => gauge.root(h.div),
});
GaugeChart(h, {
  label: "Gauge",
  props: { value: 1, max: 5 },
  // @ts-expect-error -- the dial layers are svgs.
  view: (gauge) => gauge.root(h.figure, gauge.needle({ element: h.div })),
});
GaugeChartSkeleton(h, { startAngle: -90, endAngle: 90 });

// A pie names its categories by its config, and draws its parts inside its figure.
const bill = [
  { part: "strom", kr: 612 },
  { part: "nettleie", kr: 438 },
];
const billConfig = {
  strom: { label: "Strøm", color: "chart-1" },
  nettleie: { label: "Nettleie", color: "chart-2" },
} as const satisfies ChartConfig;
const pieProps = { data: bill, config: billConfig, nameKey: "part", valueKey: "kr" } as const;
PieChart(h, {
  label: "Bill",
  props: { ...pieProps, selectedKey: "strom", defaultActiveKey: "nettleie" },
  view: (pie) =>
    pie.root(
      h.figure,
      pie.background({ variant: "grid" }),
      pie.glow({ dataKey: "strom" }),
      pie.pie({ cornerRadius: 4 }),
      pie.labels({ position: "outside", content: (entry) => [entry.label(), " ", entry.share()] }),
      pie.center(h.div, pie.centerValue(), pie.centerShare(), pie.centerName({ text: "Total" })),
      pie.legend({ series: ["strom"] }),
      pie.legendToggleGroup(),
      pie.table(),
      pie.tooltip({
        variant: "frosted",
        content: (tooltip) => [tooltip.label(), tooltip.items({ row: (row) => [row.label(), row.share()] })],
      }),
      pie.empty()
    ),
});
declare const polarTooltip: PolarTooltipContent<never>;
// @ts-expect-error -- a polar tooltip draws no stack total.
void polarTooltip.total;
PieChart(h, {
  label: "Bill",
  // @ts-expect-error -- the selected key names a config category.
  props: { ...pieProps, selectedKey: "vann" },
  view: (pie) => pie.root(h.figure),
});
PieChart(h, {
  label: "Bill",
  // @ts-expect-error -- the value key names a numeric field of the rows.
  props: { ...pieProps, valueKey: "part" },
  view: (pie) => pie.root(h.figure),
});
// @ts-expect-error -- a pie needs a name.
PieChart(h, { props: pieProps, view: (pie) => pie.root(h.figure) });
PieChart(h, {
  label: "Bill",
  props: pieProps,
  // @ts-expect-error -- the pie's root is a figure.
  view: (pie) => pie.root(h.div),
});
PieChart(h, {
  label: "Bill",
  props: pieProps,
  // @ts-expect-error -- the center is an HTML element in the hole.
  view: (pie) => pie.root(h.figure, pie.center(h.svg)),
});
PieChart(h, {
  label: "Bill",
  props: pieProps,
  // @ts-expect-error -- a label sits inside its slice or outside the dial.
  view: (pie) => pie.root(h.figure, pie.labels({ position: "center" })),
});
PieChart(h, {
  label: "Bill",
  props: pieProps,
  // @ts-expect-error -- a glow names the category it glows behind.
  view: (pie) => pie.root(h.figure, pie.glow({})),
});
PieChartSkeleton(h, { label: "Loading the bill", innerRadius: 0.62 });
// @ts-expect-error -- a pie's skeleton sketches the pie alone.
PieChartSkeleton(h, { variant: "bar" });

// A radial chart takes one maximum or a column of maxima, not both, and draws rings.
const budgets = [{ budget: "heating", kwh: 412, limit: 500 }];
const budgetConfig = { heating: { label: "Heating", color: "chart-1" } } as const satisfies ChartConfig;
const radialProps = { data: budgets, config: budgetConfig, nameKey: "budget", valueKey: "kwh" } as const;
RadialChart(h, {
  label: "Budgets",
  props: { ...radialProps, maxKey: "limit", selectedKey: "heating" },
  view: (radial) =>
    radial.root(
      h.figure,
      radial.track(),
      radial.glow({ dataKey: "heating" }),
      radial.bar({ variant: "dotted" }),
      radial.center(h.div, radial.centerValue(), radial.centerMax()),
      radial.legend(),
      radial.table(),
      radial.tooltip()
    ),
});
RadialChart(h, {
  label: "Budgets",
  props: { ...radialProps, max: 500 },
  view: (radial) => radial.root(h.figure),
});
RadialChart(h, {
  label: "Budgets",
  // @ts-expect-error -- one maximum or a column of maxima, not both.
  props: { ...radialProps, max: 500, maxKey: "limit" },
  view: (radial) => radial.root(h.figure),
});
RadialChart(h, {
  label: "Budgets",
  props: radialProps,
  // @ts-expect-error -- a ring is the default look or dotted.
  view: (radial) => radial.root(h.figure, radial.bar({ variant: "dashed" })),
});
// @ts-expect-error -- a radial chart draws no slice labels.
export const radialLabels: keyof RadialChartParts<Msg> = "labels";
RadialChartSkeleton(h, { innerRadius: 0.3 });

// A radar draws its series by config key, names its spokes by a column, and selects a config key.
const spokes = [{ area: "Kitchen", now: 3, last: 2 }];
const spokeConfig = {
  now: { label: "This year", color: "chart-1" },
  last: { label: "Last year", color: "chart-2" },
} as const satisfies ChartConfig;
const radarProps = { data: spokes, config: spokeConfig, nameKey: "area" } as const;
RadarChart(h, {
  label: "Rooms",
  props: { ...radarProps, max: 5, selectedKey: "now", defaultActiveName: "Kitchen" },
  view: (radar) =>
    radar.root(
      h.figure,
      radar.background(),
      radar.grid({ variant: "circle" }),
      radar.angleAxis(),
      radar.radiusAxis({ format: { maximumFractionDigits: 0 } }),
      radar.glow(h.div, radar.area({ dataKey: "now" }), radar.line({ dataKey: "last", variant: "quiet" })),
      radar.dots({ dataKey: "now", variant: "ring" }),
      radar.activeDot({ dataKey: "now" }),
      radar.legend(),
      radar.legendToggleGroup(),
      radar.table(),
      radar.tooltip({ variant: "frosted" }),
      radar.empty(),
      radar.headline(),
      radar.takeaway({ text: "Kitchen leads." })
    ),
});
RadarChart(h, {
  label: "Rooms",
  // @ts-expect-error -- the selected key names a config key.
  props: { ...radarProps, selectedKey: "next" },
  view: (radar) => radar.root(h.figure),
});
RadarChart(h, {
  label: "Rooms",
  // @ts-expect-error -- the spokes are named by a column of the rows.
  props: { ...radarProps, nameKey: "room" },
  view: (radar) => radar.root(h.figure),
});
RadarChart(h, {
  label: "Rooms",
  props: radarProps,
  // @ts-expect-error -- a line is the default look, dashed or quiet.
  view: (radar) => radar.root(h.figure, radar.line({ dataKey: "now", variant: "ring" })),
});
RadarChart(h, {
  label: "Rooms",
  props: radarProps,
  // @ts-expect-error -- a series layer names its series.
  view: (radar) => radar.root(h.figure, radar.area({})),
});
RadarChartSkeleton(h, { label: "Loading rooms" });
// @ts-expect-error -- a radar's skeleton sketches the radar alone.
RadarChartSkeleton(h, { variant: "bar" });

// A clock draws a cycle of instant rows, whose slot length nests in the cycle.
const hours = [{ start: Date.UTC(2025, 9, 25), kwh: 1, cabin: 2, note: "cold" }];
const hourConfig = {
  kwh: { label: "Home", color: "chart-1", stack: "home" },
  cabin: { label: "Cabin", color: "chart-2", stack: "home" },
} as const satisfies ChartConfig;
const clockProps = {
  data: hours,
  config: hourConfig,
  xKey: "start",
  cycle: "day",
  interval: "hour",
} as const;
ClockChart(h, {
  label: "Day",
  props: { ...clockProps, now: Date.UTC(2025, 9, 25, 12), selectedKey: "kwh", fade: "past", intro: "none" },
  view: (clock) =>
    clock.root(
      h.figure,
      clock.grid({ variant: "dashed" }),
      clock.angleAxis(),
      clock.radiusAxis(),
      clock.glow(
        h.div,
        clock.column({ dataKey: "kwh", emphasis: "max" }),
        clock.column({ dataKey: "cabin" })
      ),
      clock.line({ dataKey: "kwh", variant: "flowing" }),
      clock.area({ dataKey: "kwh", variant: "hatched" }),
      clock.dots({ dataKey: "kwh", variant: "ring" }),
      clock.marker({ dataKey: "kwh", at: "max", variant: "ping" }),
      clock.valueLabel({ dataKey: "kwh", at: "max" }),
      clock.activeDot({ dataKey: "kwh" }),
      clock.scrubber({ variant: "band" }),
      clock.now(),
      clock.center(h.div, clock.activeValue({ dataKey: "kwh" })),
      clock.headlineValue({ dataKey: "kwh" }),
      clock.referenceLine({ y: 2, variant: "dashed" }),
      clock.referenceArea({ x1: Date.UTC(2025, 9, 25, 6), x2: Date.UTC(2025, 9, 25, 9) }),
      clock.tooltip({ content: (tip) => tip.stacks.map((stack) => tip.total({ stack })) }),
      clock.table()
    ),
});
ClockChart(h, {
  label: "Day",
  // @ts-expect-error -- a day's slots are hours or quarter hours.
  props: { ...clockProps, interval: "month" },
  view: (clock) => clock.root(h.figure),
});
ClockChart(h, {
  label: "Day",
  // @ts-expect-error -- the slots start at an instant column.
  props: { ...clockProps, xKey: "note" },
  view: (clock) => clock.root(h.figure),
});
ClockChart(h, {
  label: "Day",
  // @ts-expect-error -- the selected key names a config key.
  props: { ...clockProps, selectedKey: "garage" },
  view: (clock) => clock.root(h.figure),
});
ClockChart(h, {
  label: "Day",
  props: clockProps,
  // @ts-expect-error -- a reference line sits at a value or at an instant, not both.
  view: (clock) => clock.root(h.figure, clock.referenceLine({ y: 2, x: Date.UTC(2025, 9, 25) })),
});
ClockChart(h, {
  label: "Day",
  props: clockProps,
  // @ts-expect-error -- a marker names the slots it marks.
  view: (clock) => clock.root(h.figure, clock.marker({ dataKey: "kwh" })),
});
ClockChartSkeleton(h, { label: "Loading the day" });
// @ts-expect-error -- a clock's skeleton sketches the dial alone.
ClockChartSkeleton(h, { variant: "bar" });

// A scatter reads x and y from number columns and the series from a string column, and its parts
// name the config's series.
const readings = [{ t: -2, kwh: 20_000, s: "now" }];
const readingConfig = {
  now: { label: "This year", color: "chart-1" },
  normal: { label: "Normal", color: "chart-2" },
} as const satisfies ChartConfig;
const scatterProps = {
  data: readings,
  config: readingConfig,
  xKey: "t",
  yKey: "kwh",
  seriesKey: "s",
} as const;
ScatterChart(h, {
  label: "Use against temperature",
  props: { ...scatterProps, xInclude: [0], xFormat: { maximumFractionDigits: 1 }, intro: "none" },
  view: (scatter) =>
    scatter.root(
      h.figure,
      scatter.background(),
      scatter.grid({ orientation: "horizontal", variant: "dashed" }),
      scatter.xAxis({ label: "Temperature", tick: "dot" }),
      scatter.yAxis({ side: "end" }),
      scatter.referenceLine({ y: 90_000, label: "Target {value}", tone: "muted" }),
      scatter.referenceLine({ from: [0, 20_000], to: [10, 90_000] }),
      scatter.points({ dataKey: "now", size: "lg", variant: "quiet" }),
      scatter.line({ dataKey: "normal", curve: "monotone", variant: "flowing" }),
      scatter.activeDot({ variant: "dot" }),
      scatter.tooltip({ content: (parts) => [parts.label(), parts.value({ axis: "y" })] }),
      scatter.legend({ series: ["normal", "now"] }),
      scatter.table({ caption: "Readings" }),
      scatter.empty(),
      scatter.headline(),
      scatter.takeaway({ text: "Colder weeks use more." })
    ),
});
ScatterChart(h, {
  label: "Use against temperature",
  // @ts-expect-error -- x reads a number column.
  props: { ...scatterProps, xKey: "s" },
  view: (scatter) => scatter.root(h.figure),
});
ScatterChart(h, {
  label: "Use against temperature",
  // @ts-expect-error -- the series column holds strings.
  props: { ...scatterProps, seriesKey: "kwh" },
  view: (scatter) => scatter.root(h.figure),
});
ScatterChart(h, {
  label: "Use against temperature",
  props: scatterProps,
  // @ts-expect-error -- a line takes one of d3's curves.
  view: (scatter) => scatter.root(h.figure, scatter.line({ dataKey: "normal", curve: "cubic" })),
});
ScatterChart(h, {
  label: "Use against temperature",
  props: scatterProps,
  // @ts-expect-error -- a reference line takes a y, an x, or a from and a to.
  view: (scatter) => scatter.root(h.figure, scatter.referenceLine({ x: 0, y: 90_000 })),
});
ScatterChart(h, {
  label: "Use against temperature",
  props: scatterProps,
  // @ts-expect-error -- the legend lists config keys.
  view: (scatter) => scatter.root(h.figure, scatter.legend({ series: ["last"] })),
});
ScatterChartSkeleton(h, { label: "Loading the readings" });
// @ts-expect-error -- a scatter's skeleton sketches dots alone.
ScatterChartSkeleton(h, { variant: "bar" });

// A live chart reads instants and values, prints a reading's time in a time preset or Intl
// options, and draws only the curves that stay between its readings, as React Fuse's does.
const live = [{ time: Date.UTC(2026, 9, 16, 12), value: 1.2 }];
const curves = [
  "monotone",
  "linear",
  "step",
  "step-before",
  "step-after",
  "bump",
  "basis",
] as const satisfies readonly LiveLineChartCurve[];
LiveLineChart(h, {
  label: "Spot price now",
  props: { data: live, timeFormat: "time", windowMs: 60_000, paused: true, timeZone: "Europe/Oslo" },
  view: (chart) =>
    chart.root(
      h.figure,
      chart.background(),
      chart.grid({ variant: "dashed" }),
      chart.xAxis({ format: { hour: "2-digit", minute: "2-digit" } }),
      chart.yAxis({ side: "start", format: { maximumFractionDigits: 1 } }),
      chart.area({ curve: "basis", variant: "solid" }),
      ...curves.map((curve) => chart.line({ curve })),
      chart.liveDot({ variant: "default" }),
      chart.badge(),
      chart.crosshair(),
      chart.tooltip({ variant: "frosted" }),
      chart.table({ caption: "Readings" }),
      chart.headline(),
      chart.takeaway({ text: "Prices rise toward evening." })
    ),
});
LiveLineChart(h, {
  label: "Spot price now",
  // @ts-expect-error -- "time-range" needs a slot of a minute or more, and a reading is an instant.
  props: { data: live, timeFormat: "time-range" },
  view: (chart) => chart.root(h.figure),
});
LiveLineChart(h, {
  label: "Spot price now",
  props: { data: live },
  // @ts-expect-error -- "hour-range" needs an hour's slot, and a tick is an instant.
  view: (chart) => chart.root(h.figure, chart.xAxis({ format: "hour-range" })),
});
LiveLineChart(h, {
  label: "Spot price now",
  props: { data: live },
  // @ts-expect-error -- a natural spline overshoots its readings, past the domain that holds them.
  view: (chart) => chart.root(h.figure, chart.line({ curve: "natural" })),
});
LiveLineChart(h, {
  label: "Spot price now",
  props: { data: live },
  // @ts-expect-error -- the Area draws the Line's curve, and natural is none of them.
  view: (chart) => chart.root(h.figure, chart.area({ curve: "natural" })),
});
// @ts-expect-error -- a live chart takes a label or a heading's id.
LiveLineChart(h, { props: { data: live }, view: (chart) => chart.root(h.figure) });
