import type * as Html from "effect/ui/html/Html";

import { Chart, GaugeChart, GaugeChartSkeleton, Sparkline, SparklineHover } from "../../src/chart";
import type { ChartConfig, ChartPanel } from "../../src/chart";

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
