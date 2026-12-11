// The cartesian chart's layer-3 parts in Chromium: the crossfade copies, the path-form bars, areas,
// dots, references, thresholds and the figure's decorations. Expectations come from React Fuse's
// rules for each part and the data each scene draws: above 100 slots a Bar draws one path per paint
// step, a column's height is its value over the layout's value span, and a stacked column starts
// where the one below it ends.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import { nextFrames, pollFrames } from "../../fuse/test/animation-frames";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { BarChart, LineChart } from "../src/chart";
import type { ChartConfig } from "../src/chart";
import { mountEffect } from "./mount";
import { tabIntoPlot } from "./plot-tab";

const Row = Schema.Struct({ name: Schema.String, a: Schema.Finite, b: Schema.Finite });
type Row = typeof Row.Type;

/** Rows k1… holding `values` in a, and in b the values `b` picks. */
const rowsOf = (values: readonly number[], b: (index: number) => number = () => 0): Row[] =>
  values.map((a, index) => ({ name: `k${String(index + 1)}`, a, b: b(index) }));

const ONE = { a: { label: "A", color: "chart-1" } } as const satisfies ChartConfig;
const THRESHOLD = {
  a: {
    label: "A",
    color: {
      threshold: 2,
      below: { color: "chart-1", label: "Low" },
      above: { color: "chart-2", label: "High" },
    },
  },
} as const satisfies ChartConfig;
/** Two threshold series whose keys differ only in punctuation, a space against an underscore. */
const PUNCTUATED = {
  "a b": {
    label: "A",
    color: {
      threshold: 2,
      below: { color: "chart-1", label: "Low A" },
      above: { color: "chart-2", label: "High A" },
    },
  },
  a_b: {
    label: "B",
    color: {
      threshold: 2,
      below: { color: "chart-3", label: "Low B" },
      above: { color: "chart-4", label: "High B" },
    },
  },
} as const satisfies ChartConfig;
const STACKED = {
  a: { label: "A", color: "chart-1", stack: "s" },
  b: { label: "B", color: "chart-2", stack: "s" },
} as const satisfies ChartConfig;

const Scene = Schema.Literals([
  "line",
  "grid",
  "threshold",
  "punctuated-thresholds",
  "references",
  "values",
  "line-values",
  "value-alone",
  "line-dot",
  "late-dot",
  "label-element",
  "fallback-value",
  "two-values",
  "ping-dot",
  "threshold-ping",
  "max-marker",
  "line-variant",
  "rekeyed-crosshair",
  "area-dot",
  "stacked-area",
  "reveal",
  "points",
  "columns",
  "stacked-columns",
  "columns-intro",
]);
type Scene = typeof Scene.Type;

const SceneMessage = UiSchema.TaggedEnum({ Replaced: { rows: Schema.Array(Row) }, Toggled: {} });

/**
 * A chart on 400 × 240 px whose scene the props pick, a button that replaces its data and one
 * that toggles the scene's optional part.
 */
const SceneFixture = Html.component({
  name: "ChartPartsScene",
  props: Schema.Struct({ scene: Scene, rows: Schema.Array(Row), next: Schema.Array(Row) }),
  model: Schema.Struct({ rows: Schema.NullOr(Schema.Array(Row)), extra: Schema.Boolean }),
  message: SceneMessage,
}).make({
  init: () => ({ rows: null, extra: false }),
  update: {
    Replaced: ($, { rows }) => $.evolve({ rows }),
    Toggled: ($) => $.evolve({ extra: (extra) => !extra }),
  },
  view: (h, model) => {
    const { scene } = h.props;
    const rows = model.rows ?? h.props.rows;
    const figure = h.figure.style({ width: "400px", height: "240px" });
    const base = { data: rows, xKey: "name", selectedKey: null, locale: "en-US" } as const;
    const chart = (() => {
      switch (scene) {
        case "line":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) => chart.root(figure, chart.line({ dataKey: "a", curve: "linear" })),
          });
        case "grid":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.grid({ orientation: "both" }),
                chart.yAxis(),
                chart.xAxis(),
                chart.line({ dataKey: "a", curve: "linear" })
              ),
          });
        case "threshold":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: THRESHOLD, intro: "none" },
            view: (chart) => chart.root(figure, chart.line({ dataKey: "a", curve: "linear" })),
          });
        case "punctuated-thresholds":
          return LineChart(h, {
            label: "Parts",
            props: {
              ...base,
              data: rows.map(({ name, a, b }) => ({ name, "a b": a, a_b: b })),
              config: PUNCTUATED,
              intro: "none",
            },
            view: (chart) =>
              chart.root(
                figure,
                chart.line({ dataKey: "a b", curve: "linear" }),
                chart.line({ dataKey: "a_b", curve: "linear" })
              ),
          });
        case "references":
          return BarChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.yAxis(),
                chart.xAxis(),
                chart.bar({ dataKey: "a" }),
                chart.referenceLine({ y: 2, label: "Cap" }),
                chart.referenceLine({ y: 2.1, label: "Cap+" }),
                chart.referenceArea({ x1: "k2", x2: "k3", label: "Band" })
              ),
          });
        case "values":
          return BarChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.bar({ dataKey: "a" }),
                chart.activeValue({ dataKey: "a" }),
                chart.activeValueLine({ dataKey: "a", valueLabel: {} })
              ),
          });
        case "line-values":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.yAxis(),
                chart.xAxis(),
                chart.line({ dataKey: "a", curve: "linear" }),
                chart.activeValue({ dataKey: "a" })
              ),
          });
        case "value-alone":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(figure, chart.yAxis(), chart.xAxis(), chart.activeValue({ dataKey: "a" })),
          });
        case "line-dot":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.line({ dataKey: "a", curve: "linear" }),
                chart.activeDot({ dataKey: "a" })
              ),
          });
        case "late-dot":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.line({ dataKey: "a", curve: "linear" }),
                ...(model.extra ? [chart.activeDot({ dataKey: "a" })] : [])
              ),
          });
        case "label-element":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.line({ dataKey: "a", curve: "linear" }),
                chart.slotLabel({ element: h.div.key(model.extra ? "late" : "early") })
              ),
          });
        case "fallback-value":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.line({ dataKey: "a", curve: "linear" }),
                chart.activeValue({ dataKey: "a", fallback: model.extra ? "max" : "first" })
              ),
          });
        case "two-values":
          return BarChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.bar({ dataKey: "a" }),
                chart.activeValue({ dataKey: "a", fallback: "first" }),
                chart.activeValue({ dataKey: "a", fallback: "last" })
              ),
          });
        case "ping-dot":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.line({ dataKey: "a", curve: "linear" }),
                chart.activeDot({ dataKey: "a", variant: model.extra ? "ping" : "default" })
              ),
          });
        case "threshold-ping":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: THRESHOLD, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.line({ dataKey: "a", curve: "linear" }),
                chart.activeDot({ dataKey: "a", variant: model.extra ? "ping" : "default" })
              ),
          });
        case "line-variant":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(
                // A 4 px default stroke, an even width the quiet look's 1 px replaces.
                h.figure.attr("style", "width:400px;height:240px;--chart-stroke:4px"),
                chart.line({ dataKey: "a", curve: "linear", variant: model.extra ? "quiet" : "default" })
              ),
          });
        case "max-marker":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.line({ dataKey: "a", curve: "linear" }),
                chart.marker({ dataKey: "a", at: "max" })
              ),
          });
        case "rekeyed-crosshair":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.line({ dataKey: "a", curve: "linear" }),
                chart.crosshair({ element: h.svg.key(model.extra ? "late" : "early") })
              ),
          });
        case "area-dot":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.area({ dataKey: "a", curve: "linear", variant: "solid" }),
                chart.activeDot({ dataKey: "a" })
              ),
          });
        case "points":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.line({ dataKey: "a", curve: "linear" }),
                chart.dots({ dataKey: "a" }),
                chart.marker({ dataKey: "a", at: "min", valueLabel: {} })
              ),
          });
        case "reveal":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: "none" },
            view: (chart) =>
              chart.root(figure, chart.reveal().children(chart.line({ dataKey: "a", curve: "linear" }))),
          });
        case "stacked-area":
          return LineChart(h, {
            label: "Parts",
            props: { ...base, config: STACKED, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.area({ dataKey: "a", curve: "linear", variant: "solid" }),
                chart.area({ dataKey: "b", curve: "linear", variant: "solid" })
              ),
          });
        case "columns":
        case "columns-intro":
          return BarChart(h, {
            label: "Parts",
            props: { ...base, config: ONE, intro: scene === "columns" ? "none" : "left" },
            view: (chart) => chart.root(figure, chart.bar({ dataKey: "a" })),
          });
        case "stacked-columns":
          return BarChart(h, {
            label: "Parts",
            props: { ...base, config: STACKED, intro: "none" },
            view: (chart) =>
              chart.root(
                figure,
                chart.barGroup({ series: ["a", "b"] }, (group) => [
                  group.bar({ dataKey: "a" }),
                  group.bar({ dataKey: "b" }),
                ])
              ),
          });
      }
    })();
    return h.div.children(
      h.button
        .attrs({ type: "button", id: "next" })
        .on("click", SceneMessage.Replaced({ rows: h.props.next }))
        .children("next"),
      chart,
      h.button.attrs({ type: "button", id: "toggle" }).on("click", SceneMessage.Toggled()).children("toggle")
    );
  },
});

const mountScene = async (scene: Scene, rows: readonly Row[], next: readonly Row[] = rows) => {
  mountEffect((container, key) => BrowserHost.mount(SceneFixture, { scene, rows, next }, container, { key }));
  await nextFrames(2);
};

const solidOf = (root: ParentNode) =>
  root.querySelector('[data-slot="chart-line"][data-part="solid"]')?.getAttribute("d") ?? null;

/** The fill path of a path-form series, by series index. */
const fillPath = (series = 0) =>
  document.querySelector<SVGPathElement>(
    `[data-slot="chart-bar-series"][data-series="${String(series)}"] [data-slot="chart-bar-path"][data-part="fill"]`
  );

const plotBox = () => document.querySelector('[data-slot="chart-plot"]')?.getBoundingClientRect();

/** 120 slots of 1 to 8, so the value domain is 0 to 8 and the Bar draws its path form. */
const MANY = Array.from({ length: 120 }, (_, index) => 1 + (index % 8));

describe("Chart parts", () => {
  it("crossfades a Line whose update drops the window's last slot, fading out a copy of the old line", async () => {
    const rows = rowsOf([1, 3, 3, 2, 4, 2]);
    await mountScene("line", rows, rows.slice(0, 5));
    const live = document.querySelector('[data-slot="chart-line-series"]');
    await pollFrames(() => solidOf(live ?? document) !== null && solidOf(live ?? document) !== "", true);
    const before = solidOf(live ?? document);
    document.querySelector<HTMLButtonElement>("#next")?.click();
    await nextFrames(1);
    const outgoing = live?.querySelector('[data-part="outgoing"]');
    const copy = outgoing?.querySelector("[data-outgoing]");
    // The copy draws the old line, and the live line draws the new one at rest.
    expect(copy === null || copy === undefined ? null : solidOf(copy)).toBe(before);
    expect(solidOf(live?.querySelector('[data-mark="line"]') ?? document)).not.toBe(before);
    // The copy leaves once its 150 ms fade ends.
    await pollFrames(() => outgoing?.children.length, 0);
  });

  it("draws a Grid's value lines at the y axis's ticks and its slot lines between the x axis's", async () => {
    await mountScene("grid", rowsOf([1, 3, 3, 2, 4, 2]));
    const lines = (axis: string) => [
      ...document.querySelectorAll(`[data-slot="chart-grid-line"][data-axis="${axis}"]`),
    ];
    await pollFrames(() => lines("value").length > 0, true);
    const middle = (node: Element, side: "x" | "y") => {
      const box = node.getBoundingClientRect();
      return side === "y" ? box.top + box.height / 2 : box.left + box.width / 2;
    };
    // The y axis prints each tick's value, so each value line sits level with one tick's label.
    const yTicks = [...document.querySelectorAll('[data-slot="chart-y-tick"]')].map((tick) =>
      middle(tick, "y")
    );
    expect(lines("value").map((line) => middle(line, "y"))).toHaveLength(yTicks.length);
    for (const [index, line] of lines("value").entries()) {
      expect(Math.abs(middle(line, "y") - (yTicks[index] ?? 0))).toBeLessThan(1.5);
    }
    // Six slots draw five lines, each halfway between two neighbouring x ticks.
    const xTicks = [...document.querySelectorAll('[data-slot="chart-x-tick"]')].map((tick) =>
      middle(tick, "x")
    );
    expect(lines("slot")).toHaveLength(5);
    for (const [index, line] of lines("slot").entries()) {
      const between = ((xTicks[index] ?? 0) + (xTicks[index + 1] ?? 0)) / 2;
      expect(Math.abs(middle(line, "x") - between)).toBeLessThan(1.5);
    }
  });

  it("splits a threshold Line's paint at the threshold's height, the upper side above it", async () => {
    // The values run 0 to 4, so the domain is 0 to 4 and the threshold 2 sits halfway up the plot.
    await mountScene("threshold", rowsOf([0, 1, 4, 3, 2, 4]));
    const gradient = () => document.querySelector('[data-slot="chart-line-series"] linearGradient');
    await pollFrames(() => (gradient()?.children.length ?? 0) > 0, true);
    const height = plotBox()?.height ?? 0;
    // The gradient runs down the plot in its user space, so an offset is a share of its height.
    expect(Math.abs(Number(gradient()?.getAttribute("y2")) - height)).toBeLessThan(1.5);
    const stops = [...(gradient()?.children ?? [])].map((stop) => ({
      offset: Number(stop.getAttribute("offset")),
      paint: getComputedStyle(stop).getPropertyValue("stop-color"),
    }));
    const switches = stops.filter((stop, index) => index > 0 && stop.paint !== stops[index - 1]?.paint);
    expect(switches.map((stop) => Math.round(stop.offset * 100))).toEqual([50]);
    // The config paints the upper side chart-2 and the lower side chart-1.
    const role = (stop: Element | undefined) => /chart-\d/.exec(stop?.getAttribute("style") ?? "")?.[0];
    expect(role(gradient()?.firstElementChild ?? undefined)).toBe("chart-2");
    expect(role(gradient()?.lastElementChild ?? undefined)).toBe("chart-1");
  });

  it("points each threshold Line at its own paint server when the series keys differ in punctuation", async () => {
    await mountScene(
      "punctuated-thresholds",
      rowsOf([0, 1, 4, 3], (index) => 4 - index)
    );
    const lines = () => [...document.querySelectorAll<HTMLElement>('[data-slot="chart-line-series"]')];
    // Each line's paint server is the one its own series drew, which its `url()` names by id.
    const ownPaint = (line: HTMLElement) => {
      const id = /url\(#([^)]+)\)/u.exec(line.style.getPropertyValue("--_paint-server"))?.[1];
      const server = id === undefined ? null : document.getElementById(id);
      return server !== null && line.contains(server);
    };
    await pollFrames(() => lines().map(ownPaint), [true, true]);
  });

  it("draws a ReferenceLine level with its value's tick and speaks its label with the value", async () => {
    await mountScene("references", rowsOf([1, 3, 3, 2, 4, 2]));
    const [cap] = document.querySelectorAll('[data-slot="chart-reference-line"]');
    const rule = () => cap?.querySelector("line") ?? null;
    await pollFrames(() => rule() !== null, true);
    // The y axis prints 2 at the value the line marks.
    const two = [...document.querySelectorAll('[data-slot="chart-y-tick"]')].find(
      (tick) => tick.textContent.trim() === "2"
    );
    const middle = (node: Element | null | undefined) => {
      const box = node?.getBoundingClientRect();
      return (box?.top ?? 0) + (box?.height ?? 0) / 2;
    };
    expect(Math.abs(middle(rule()) - middle(two))).toBeLessThan(1.5);
    // A label without `{value}` leads the sentence, and the value follows it.
    expect(cap?.querySelector('[data-slot="chart-reference-text"]')?.textContent).toBe("Cap: 2");
  });

  it("moves a ReferenceLine to its value in the new domain and keeps the styles its writer draws", async () => {
    // The update doubles the values, so the domain grows from 0–4 to 0–8 and 2 sits a quarter up.
    const rows = rowsOf([1, 3, 3, 2, 4, 2]);
    await mountScene(
      "references",
      rows,
      rows.map((row) => ({ ...row, a: row.a * 2 }))
    );
    const [cap] = document.querySelectorAll<HTMLElement>('[data-slot="chart-reference-line"]');
    await pollFrames(() => cap?.querySelector("line") !== null, true);
    document.querySelector<HTMLButtonElement>("#next")?.click();
    const plot = () => plotBox();
    const ruleY = () => cap?.querySelector("line")?.getBoundingClientRect().top ?? 0;
    await pollFrames(
      () => Math.abs(ruleY() - ((plot()?.top ?? 0) + (plot()?.height ?? 0) * 0.75)) < 1.5,
      true
    );
    // The view's restyle on the update kept the writer's rule width, and its share is the drawn one.
    expect(cap?.style.getPropertyValue("--_rule-width")).toMatch(/^\d+(\.\d+)?px$/);
    // The drawn share is the snapped rule's, within a device pixel of 75 % down the plot.
    const pixel = 100 / (plot()?.height ?? 1);
    expect(
      Math.abs(Number.parseFloat(cap?.style.getPropertyValue("--chart-at") ?? "") - 75)
    ).toBeLessThanOrEqual(pixel + 0.01);
  });

  it("stacks two ReferenceLine labels that would overlap, one below the other", async () => {
    // 2 and 2.1 lie 5 px apart on a 0–4 domain over 240 px, closer than a label is tall.
    await mountScene("references", rowsOf([1, 3, 3, 2, 4, 2]));
    const labels = () => [
      ...document.querySelectorAll('[data-slot="chart-reference-line"] [data-slot="chart-reference-label"]'),
    ];
    await pollFrames(() => labels().every((label) => label.hasAttribute("data-stack")), true);
    const [low, high] = labels().map((label) => label.getBoundingClientRect());
    const overlap = Math.min(low?.bottom ?? 0, high?.bottom ?? 0) - Math.max(low?.top ?? 0, high?.top ?? 0);
    expect(overlap).toBeLessThanOrEqual(0.5);
  });

  it("draws a slot ReferenceArea over its slots' bands, the plot's full height", async () => {
    await mountScene("references", rowsOf([1, 3, 3, 2, 4, 2]));
    const band = () => document.querySelector('[data-slot="chart-reference-area"] rect');
    await pollFrames(() => band() !== null, true);
    const box = band()?.getBoundingClientRect();
    const plot = plotBox();
    // k2 and k3 are the second and third of six equal slots.
    expect(Math.abs((box?.left ?? 0) - ((plot?.left ?? 0) + (plot?.width ?? 0) / 6))).toBeLessThan(1.5);
    expect(Math.abs((box?.width ?? 0) - (plot?.width ?? 0) / 3)).toBeLessThan(1.5);
    expect(Math.abs((box?.height ?? 0) - (plot?.height ?? 0))).toBeLessThan(1.5);
  });

  it("draws a Bar above 100 slots as one path per paint step, its tallest column the plot's height", async () => {
    await mountScene("columns", rowsOf(MANY));
    await pollFrames(() => (fillPath()?.getAttribute("d") ?? "") !== "", true);
    expect(document.querySelectorAll('[data-slot="chart-bar"]')).toHaveLength(0);
    // The values reach 8, the top of the 0-to-8 domain, so the columns span the plot's height.
    const box = fillPath()?.getBBox();
    expect(Math.abs((box?.height ?? 0) - (plotBox()?.height ?? 0))).toBeLessThan(1.5);
  });

  it("starts each stacked column of the path form where the one below it ends", async () => {
    // a holds 4 everywhere and b 1 to 4 on top of it, so the domain is 0 to 8 and every b column
    // starts at half the plot's height.
    await mountScene(
      "stacked-columns",
      rowsOf(
        Array.from({ length: 120 }, () => 4),
        (index) => 1 + (index % 4)
      )
    );
    await pollFrames(() => (fillPath(1)?.getAttribute("d") ?? "") !== "", true);
    const height = plotBox()?.height ?? 0;
    const lower = fillPath(0)?.getBBox();
    const upper = fillPath(1)?.getBBox();
    expect(Math.abs((lower?.height ?? 0) - height / 2)).toBeLessThan(1.5);
    expect(Math.abs((upper?.y ?? 0) + (upper?.height ?? 0) - (lower?.y ?? 0))).toBeLessThan(1.5);
  });

  it("draws the active overlay over the column under the active slot", async () => {
    await mountScene("columns", rowsOf(MANY));
    await pollFrames(() => (fillPath()?.getAttribute("d") ?? "") !== "", true);
    document.querySelector<HTMLButtonElement>("#next")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{Home}");
    const overlay = document.querySelector<SVGPolygonElement>('[data-slot="chart-bar-active"]');
    await pollFrames(() => overlay?.getAttribute("visibility"), "visible");
    // The first slot holds 1 of the domain's 8.
    await pollFrames(
      () => Math.abs((overlay?.getBBox().height ?? 0) - (plotBox()?.height ?? 0) / 8) < 1.5,
      true
    );
  });

  it("grows the path form from the zero line in the entrance, then drops the transform", async () => {
    const transforms: (string | null)[] = [];
    const observer = new MutationObserver((records) => {
      for (const record of records)
        if (record.target instanceof Element && record.target.matches('[data-mark="columns"]'))
          transforms.push(record.target.getAttribute("transform"));
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ["transform"], subtree: true });
    await mountScene("columns-intro", rowsOf(MANY));
    await pollFrames(() => transforms.at(-1) === null && transforms.length > 1, true, 120);
    observer.disconnect();
    expect(transforms.some((transform) => transform?.includes("scale(1 ") === true)).toBe(true);
  });

  it("crossfades the path form when an update drops the window's last slot", async () => {
    const rows = rowsOf(MANY);
    await mountScene("columns", rows, rows.slice(0, 119));
    await pollFrames(() => (fillPath()?.getAttribute("d") ?? "") !== "", true);
    const before = fillPath()?.getAttribute("d");
    document.querySelector<HTMLButtonElement>("#next")?.click();
    await nextFrames(1);
    const copy = document.querySelector(
      '[data-slot="chart-bar-series"] [data-part="outgoing"] [data-outgoing]'
    );
    expect(copy?.querySelector('[data-slot="chart-bar-path"][data-part="fill"]')?.getAttribute("d")).toBe(
      before
    );
  });

  it("shows the last reading above its bar at rest, and the active slot's above its own", async () => {
    // Readings 1 3 3 2 4 2 on a 0 to 4 domain: the last bar's tip sits halfway down, the fifth's at
    // the top.
    await mountScene("values", rowsOf([1, 3, 3, 2, 4, 2]));
    const value = document.querySelector<HTMLElement>('[data-slot="chart-active-value"]');
    const plot = plotBox();
    if (value === null || plot === undefined) throw new Error("no value");
    const pixel = 100 / plot.height;
    const top = () => Number.parseFloat(value.style.getPropertyValue("--chart-value-top"));
    const at = () => Number(value.style.getPropertyValue("--chart-value-at"));
    await pollFrames(() => Math.abs(top() - 50) <= pixel, true);
    expect(value.textContent.trim()).toBe("2");
    // Its center along the plot is the last bar's.
    const centerOfBar = (index: number) => {
      const bar = document.querySelectorAll('[data-slot="chart-bar"]')[index]?.getBoundingClientRect();
      return bar === undefined ? Number.NaN : (bar.x + bar.width / 2 - plot.x) / plot.width;
    };
    const across = 1 / plot.width;
    expect(Math.abs(at() - centerOfBar(5))).toBeLessThanOrEqual(across);
    const surface = document.querySelector('[data-slot="chart-surface"]');
    const box = surface?.getBoundingClientRect();
    if (surface === null || box === undefined) throw new Error("no surface");
    await userEvent.hover(surface, { position: { x: (box.width * 4.5) / 6, y: box.height / 2 } });
    await pollFrames(() => value.textContent.trim(), "4");
    await pollFrames(() => Math.abs(top()) <= pixel && Math.abs(at() - centerOfBar(4)) <= across, true, 120);
  });

  it("shows a Line's reading above its vertex, at rest and on the active slot", async () => {
    // Oracle: the y axis's ticks for the height and the line's own vertices along the plot.
    await mountScene("line-values", rowsOf([1, 3, 3, 2, 4, 2]));
    const value = document.querySelector<HTMLElement>('[data-slot="chart-active-value"]');
    const plot = plotBox();
    if (value === null || plot === undefined) throw new Error("no value");
    const tickMiddle = (text: string) => {
      const box = [...document.querySelectorAll('[data-slot="chart-y-tick"]')]
        .find((tick) => tick.textContent.trim() === text)
        ?.getBoundingClientRect();
      return (box?.top ?? Number.NaN) + (box?.height ?? 0) / 2;
    };
    const vertexX = (index: number) => {
      const numbers = (solidOf(document) ?? "").match(/-?[\d.]+/gu)?.map(Number) ?? [];
      return numbers[index * 2] ?? Number.NaN;
    };
    const top = () =>
      plot.top + (Number.parseFloat(value.style.getPropertyValue("--chart-value-top")) / 100) * plot.height;
    const x = () => Number(value.style.getPropertyValue("--chart-value-at")) * plot.width;
    await pollFrames(() => Math.abs(top() - tickMiddle("2")) < 1.5 && Math.abs(x() - vertexX(5)) < 1, true);
    const surface = document.querySelector('[data-slot="chart-surface"]');
    const box = surface?.getBoundingClientRect();
    if (surface === null || box === undefined) throw new Error("no surface");
    await userEvent.hover(surface, { position: { x: vertexX(1) + plot.left - box.left, y: box.height / 2 } });
    await pollFrames(() => value.textContent.trim(), "3");
    await pollFrames(
      () => Math.abs(top() - tickMiddle("3")) < 1.5 && Math.abs(x() - vertexX(1)) < 1,
      true,
      120
    );
  });

  it("places an ActiveValue that no mark joins at its slot's center and its reading's height", async () => {
    // Oracle: the x axis's tick for the slot and the y axis's tick for the reading.
    await mountScene("value-alone", rowsOf([1, 3, 3, 2, 4, 2]));
    const value = document.querySelector<HTMLElement>('[data-slot="chart-active-value"]');
    const plot = plotBox();
    if (value === null || plot === undefined) throw new Error("no value");
    const middleOf = (slot: string, text: string) => {
      const box = [...document.querySelectorAll(`[data-slot="${slot}"]`)]
        .find((tick) => tick.textContent.trim() === text)
        ?.getBoundingClientRect();
      return box === undefined
        ? Number.NaN
        : slot === "chart-y-tick"
          ? box.top + box.height / 2
          : box.left + box.width / 2;
    };
    const top = () =>
      plot.top + (Number.parseFloat(value.style.getPropertyValue("--chart-value-top")) / 100) * plot.height;
    const x = () => plot.left + Number(value.style.getPropertyValue("--chart-value-at")) * plot.width;
    await pollFrames(
      () =>
        Math.abs(top() - middleOf("chart-y-tick", "2")) < 1.5 &&
        Math.abs(x() - middleOf("chart-x-tick", "k6")) < 1.5,
      true
    );
    expect(value.textContent.trim()).toBe("2");
  });

  it("draws an ActiveValueLine at the active slot's reading, its pill showing that reading", async () => {
    await mountScene("values", rowsOf([1, 3, 3, 2, 4, 2]));
    const line = document.querySelector<HTMLElement>('[data-slot="chart-active-value-line"]');
    const plot = plotBox();
    if (line === null || plot === undefined) throw new Error("no line");
    // Nothing is active, so the line shows no value.
    expect(line.hasAttribute("data-value")).toBe(false);
    const surface = document.querySelector('[data-slot="chart-surface"]');
    const box = surface?.getBoundingClientRect();
    if (surface === null || box === undefined) throw new Error("no surface");
    await userEvent.hover(surface, { position: { x: (box.width * 1.5) / 6, y: box.height / 2 } });
    await pollFrames(() => line.hasAttribute("data-value"), true);
    // The second reading, 3, sits a quarter of the way down a 0 to 4 domain.
    const pixel = 100 / plot.height;
    await pollFrames(
      () => Math.abs(Number.parseFloat(line.style.getPropertyValue("--chart-line-top")) - 25) <= pixel,
      true,
      120
    );
    const rule = line.querySelector('[data-slot="chart-active-value-rule"]');
    const y = Number(rule?.getAttribute("y1"));
    expect(Math.abs(y - plot.height / 4)).toBeLessThanOrEqual(1);
    expect(line.querySelector('[data-slot="chart-value-label"]')?.textContent.trim()).toBe("3");
  });

  it("rides an ActiveDot along its line on a pointer step", async () => {
    await mountScene("line-dot", rowsOf([1, 3, 3, 2, 4, 2]));
    const surface = document.querySelector('[data-slot="chart-surface"]');
    const box = surface?.getBoundingClientRect();
    if (surface === null || box === undefined) throw new Error("no surface");
    const dot = document.querySelector('[data-slot="chart-active-dot"]');
    const move = async (slot: number) => {
      await userEvent.hover(surface, {
        position: { x: (box.width * (slot + 0.5)) / 6, y: box.height / 2 },
      });
    };
    const rides = () =>
      dot
        ?.getAnimations()
        .some((animation) => !(animation instanceof CSSTransition) && !(animation instanceof CSSAnimation)) ??
      false;
    await move(1);
    await pollFrames(() => dot?.hasAttribute("data-value"), true);
    await nextFrames(30);
    // A pointer step from one reading to another rides the drawn line.
    await move(4);
    await pollFrames(rides, true);
    await pollFrames(rides, false, 120);
  });

  it("draws an ActiveDot that arrives under a held keyboard slot, its data unchanged", async () => {
    await mountScene("late-dot", rowsOf([1, 3, 3, 2, 4, 2]));
    document.querySelector<HTMLButtonElement>("#next")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{Home}{ArrowRight}");
    await nextFrames(4);
    // The click is the element's own, so focus and the keyboard slot stay on the chart.
    document.querySelector<HTMLButtonElement>("#toggle")?.click();
    await pollFrames(
      () => document.querySelector('[data-slot="chart-active-dot"]')?.hasAttribute("data-value") ?? false,
      true
    );
  });

  it("paints a SlotLabel the view draws as a new node under a held keyboard slot", async () => {
    await mountScene("label-element", rowsOf([1, 3, 3, 2, 4, 2]));
    document.querySelector<HTMLButtonElement>("#next")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{Home}{ArrowRight}");
    const label = () => document.querySelector('[data-slot="chart-slot-label"]');
    await pollFrames(() => label()?.hasAttribute("data-shown") ?? false, true);
    const first = label();
    // A new element key draws a new node; its part, Panel, key and format stay.
    document.querySelector<HTMLButtonElement>("#toggle")?.click();
    await pollFrames(() => [label() === first, label()?.hasAttribute("data-shown") ?? false], [false, true]);
  });

  it("places two ActiveValues of one series each at its own fallback's bar", async () => {
    // Readings 1 3 3 2 4 2: the first is 1 on the first bar and the last 2 on the sixth.
    await mountScene("two-values", rowsOf([1, 3, 3, 2, 4, 2]));
    const plot = plotBox();
    if (plot === undefined) throw new Error("no plot");
    const values = () => [...document.querySelectorAll<HTMLElement>('[data-slot="chart-active-value"]')];
    const centerOfBar = (index: number) => {
      const bar = document.querySelectorAll('[data-slot="chart-bar"]')[index]?.getBoundingClientRect();
      return bar === undefined ? Number.NaN : (bar.x + bar.width / 2 - plot.x) / plot.width;
    };
    const at = (value: HTMLElement) => Number(value.style.getPropertyValue("--chart-value-at"));
    const across = 1 / plot.width;
    await pollFrames(
      () => [
        values().map((value) => value.textContent.trim()),
        values().map((value, index) => Math.abs(at(value) - centerOfBar(index === 0 ? 0 : 5)) <= across),
      ],
      [
        ["1", "2"],
        [true, true],
      ]
    );
  });

  it("moves an ActiveValue to its new fallback's slot when the fallback changes on the same data", async () => {
    // Oracle: the line's own vertices along the plot, as the vertex test above reads them.
    await mountScene("fallback-value", rowsOf([1, 3, 3, 2, 4, 2]));
    const value = document.querySelector<HTMLElement>('[data-slot="chart-active-value"]');
    const plot = plotBox();
    if (value === null || plot === undefined) throw new Error("no value");
    const vertexX = (index: number) => {
      const numbers = (solidOf(document) ?? "").match(/-?[\d.]+/gu)?.map(Number) ?? [];
      return numbers[index * 2] ?? Number.NaN;
    };
    const x = () => Number(value.style.getPropertyValue("--chart-value-at")) * plot.width;
    await pollFrames(() => Math.abs(x() - vertexX(0)) < 1, true);
    document.querySelector<HTMLButtonElement>("#toggle")?.click();
    // The highest reading, 4, is the fifth.
    await pollFrames(() => [value.textContent.trim(), Math.abs(x() - vertexX(4)) < 1], ["4", true], 120);
  });

  it("paints a ping ActiveDot that replaces a default one under a held keyboard slot", async () => {
    await mountScene("ping-dot", rowsOf([1, 3, 3, 2, 4, 2]));
    document.querySelector<HTMLButtonElement>("#next")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{Home}{ArrowRight}");
    const centers = () =>
      [...document.querySelectorAll('[data-slot="chart-active-dot"] circle')].map((circle) =>
        circle.getAttribute("cx")
      );
    await pollFrames(() => centers()[0] !== null, true);
    const [cx] = centers();
    document.querySelector<HTMLButtonElement>("#toggle")?.click();
    // The ping and the dot both sit at the held reading.
    await pollFrames(centers, [cx, cx]);
  });

  it("paints both circles of a ping ActiveDot that replaces a default one in the held reading's paint", async () => {
    // The second reading, 3, sits above the threshold 2.
    await mountScene("threshold-ping", rowsOf([1, 3, 3, 2, 4, 2]));
    document.querySelector<HTMLButtonElement>("#next")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{Home}{ArrowRight}");
    const paints = () =>
      [...document.querySelectorAll<SVGElement>('[data-slot="chart-active-dot"] circle')].map((circle) =>
        circle.style.getPropertyValue("--chart-series-paint")
      );
    // The upper side's role, chart-2, under the series' own color.
    const above = "var(--chart-color-a, var(--chart-2))";
    await pollFrames(paints, [above]);
    document.querySelector<HTMLButtonElement>("#toggle")?.click();
    await pollFrames(paints, [above, above]);
  });

  it("fades in the dot a Marker gains when a data update ties its reading", async () => {
    await mountScene("max-marker", rowsOf([10, 5]), rowsOf([10, 10]));
    const dots = () => [...document.querySelectorAll('[data-slot="chart-marker"] [data-slot="chart-dot"]')];
    await pollFrames(() => dots().length, 1);
    document.querySelector<HTMLButtonElement>("#next")?.click();
    // The kept dot keeps its mount's mark, and the new one fades in on the update.
    await pollFrames(() => dots().map((dot) => dot.getAttribute("data-intro")), ["none", "fade"]);
  });

  it("snaps a Line to its new stroke when its variant changes on the same data", async () => {
    await mountScene("line-variant", rowsOf([1, 3, 3, 2, 4, 2]));
    await pollFrames(() => (solidOf(document) ?? "") !== "", true);
    const before = solidOf(document);
    document.querySelector<HTMLButtonElement>("#toggle")?.click();
    // The 4 px stroke rests on whole pixels, and the quiet look's 1 px on half pixels, x and y.
    expect(before).toBe("M35.5,150L101.5,50L167.5,50L233.5,100L299.5,0L365.5,100");
    await pollFrames(
      () => solidOf(document),
      "M35.5,150.5L101.5,50.5L167.5,50.5L233.5,100.5L299.5,0.5L365.5,100.5"
    );
  });

  it("draws a Crosshair the view draws as a new node under a held keyboard slot", async () => {
    await mountScene("rekeyed-crosshair", rowsOf([1, 3, 3, 2, 4, 2]));
    document.querySelector<HTMLButtonElement>("#next")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{Home}{ArrowRight}");
    const mark = () => document.querySelector<SVGRectElement>('[data-slot="chart-crosshair-mark"]');
    await pollFrames(() => (mark()?.getBBox().height ?? 0) > 0, true);
    const first = mark();
    document.querySelector<HTMLButtonElement>("#toggle")?.click();
    await pollFrames(() => [mark() === first, (mark()?.getBBox().height ?? 0) > 0], [false, true]);
  });

  it("fades out a copy of the ActiveDot beside it while its line crossfades", async () => {
    const rows = rowsOf([1, 3, 3, 2, 4, 2]);
    await mountScene("line-dot", rows, rows.slice(0, 5));
    document.querySelector<HTMLButtonElement>("#next")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{Home}");
    const dot = document.querySelector('[data-slot="chart-active-dot"]');
    await pollFrames(() => dot?.hasAttribute("data-value"), true);
    document.querySelector<HTMLButtonElement>("#next")?.click();
    await nextFrames(1);
    // The copy lies in the dot's own outgoing element, which the frame draws after its parts,
    // outside the dot's layer.
    const outgoing = dot?.parentElement?.querySelector(
      `:scope > [data-part="outgoing"][data-outgoing-for="${CSS.escape('["active-dot","root","a"]')}"]`
    );
    expect(outgoing?.querySelector('[data-outgoing][data-slot="chart-active-dot"]')).not.toBeNull();
    expect(dot?.querySelector("[data-outgoing]")).toBeNull();
    await pollFrames(() => outgoing?.children.length, 0);
  });

  it("fills an Area from its baseline up to its readings", async () => {
    // a holds 2 to 4, so the value domain is 0 to 4 and the fill spans the plot's height.
    await mountScene("area-dot", rowsOf([2, 4, 3, 2, 4, 3]));
    const area = () => document.querySelector<SVGPathElement>('[data-slot="chart-area"][data-part="solid"]');
    await pollFrames(() => (area()?.getAttribute("d") ?? "") !== "", true);
    const box = area()?.getBBox();
    const height = plotBox()?.height ?? 0;
    expect(Math.abs((box?.y ?? 0) + (box?.height ?? 0) - height)).toBeLessThan(1.5);
    expect(Math.abs(box?.y ?? Number.NaN)).toBeLessThan(1.5);
  });

  it("fills a stacked Area from the top of the one below it", async () => {
    // a holds 2 everywhere and b 2 on top of it, so the domain is 0 to 4 and b fills the upper half.
    await mountScene(
      "stacked-area",
      rowsOf([2, 2, 2, 2, 2, 2], () => 2)
    );
    const fill = (series: number) =>
      document.querySelector<SVGPathElement>(
        `[data-slot="chart-area"][data-part="solid"][data-series="${String(series)}"]`
      );
    await pollFrames(() => (fill(1)?.getAttribute("d") ?? "") !== "", true);
    const height = plotBox()?.height ?? 0;
    const upper = fill(1)?.getBBox();
    const lower = fill(0)?.getBBox();
    expect(Math.abs((upper?.height ?? 0) - height / 2)).toBeLessThan(1.5);
    expect(Math.abs((upper?.y ?? 0) + (upper?.height ?? 0) - (lower?.y ?? 0))).toBeLessThan(1.5);
  });

  it("rides an ActiveDot along an Area's top edge on a pointer step", async () => {
    await mountScene("area-dot", rowsOf([1, 3, 3, 2, 4, 2]));
    const surface = document.querySelector('[data-slot="chart-surface"]');
    const box = surface?.getBoundingClientRect();
    if (surface === null || box === undefined) throw new Error("no surface");
    const dot = document.querySelector('[data-slot="chart-active-dot"]');
    const move = async (slot: number) => {
      await userEvent.hover(surface, { position: { x: (box.width * (slot + 0.5)) / 6, y: box.height / 2 } });
    };
    await move(1);
    await pollFrames(() => dot?.hasAttribute("data-value"), true);
    await nextFrames(30);
    await move(4);
    await pollFrames(
      () =>
        dot
          ?.getAnimations()
          .some(
            (animation) => !(animation instanceof CSSTransition) && !(animation instanceof CSSAnimation)
          ) ?? false,
      true
    );
  });

  it("writes the active slot's place on each series a Reveal dims, and none with no slot active", async () => {
    await mountScene("reveal", rowsOf([1, 3, 3, 2, 4, 2]));
    const series = document.querySelector<SVGElement>(
      '[data-slot="chart-reveal"] > [data-slot="chart-line-series"]'
    );
    const at = () => series?.style.getPropertyValue("--chart-active-x") ?? "";
    expect(at()).toBe("");
    document.querySelector<HTMLButtonElement>("#next")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{Home}{ArrowRight}");
    // The edge sits at the middle of the focused option, which covers the active slot's columns.
    const option = document.activeElement?.getBoundingClientRect();
    const middle =
      option === undefined ? Number.NaN : (option.left + option.right) / 2 - (plotBox()?.left ?? 0);
    await pollFrames(() => Math.abs(Number.parseFloat(at()) - middle) < 1, true);
    document.querySelector<HTMLButtonElement>("#next")?.focus();
    await pollFrames(at, "");
  });

  it("draws a Dot on every vertex of its line, and a Marker with its value on the lowest reading", async () => {
    await mountScene("points", rowsOf([3, 1, 3, 2, 4, 2]));
    const dots = () => [...document.querySelectorAll('[data-slot="chart-dots"] [data-slot="chart-dot"]')];
    await pollFrames(() => dots().length, 6);
    const solid = document.querySelector<SVGPathElement>('[data-slot="chart-line"][data-part="solid"]');
    // Each dot sits on the line: the path passes within half a pixel of its center.
    for (const dot of dots()) {
      const cx = Number(dot.getAttribute("cx"));
      const cy = Number(dot.getAttribute("cy"));
      expect(solid?.isPointInStroke(new DOMPoint(cx, cy))).toBe(true);
    }
    // The minimum, 1, is the second reading, and its pill prints it beside the dot.
    const marker = document.querySelector('[data-slot="chart-marker"]');
    expect(marker?.querySelector('[data-slot="chart-value-label"]')?.textContent).toBe("1");
    expect(marker?.querySelector('[data-part="anchor"]')?.getAttribute("data-side")).toBe("beside");
    const markerDot = marker?.querySelector('[data-slot="chart-dot"]');
    expect(markerDot?.getAttribute("cx")).toBe(dots()[1]?.getAttribute("cx"));
    expect(markerDot?.getAttribute("cy")).toBe(dots()[1]?.getAttribute("cy"));
  });

  it("moves Dots and a Marker with their line on a data update", async () => {
    const rows = rowsOf([3, 1, 3, 2, 4, 2]);
    await mountScene("points", rows, rowsOf([3, 2, 3, 2, 4, 1]));
    const dot = (index: number) =>
      document.querySelectorAll('[data-slot="chart-dots"] [data-slot="chart-dot"]')[index];
    await pollFrames(() => dot(1) !== undefined, true);
    const from = Number(dot(1)?.getAttribute("cy"));
    document.querySelector<HTMLButtonElement>("#next")?.click();
    // The second reading rises from 1 to 2, and the dot tweens through the heights between.
    const seen: number[] = [];
    await pollFrames(
      () => {
        seen.push(Number(dot(1)?.getAttribute("cy")));
        return seen.length >= 30;
      },
      true,
      60
    );
    const to = seen.at(-1) ?? from;
    expect(to).toBeLessThan(from);
    expect(seen.some((cy) => cy < from - 1 && cy > to + 1)).toBe(true);
    // The marker moves to the new minimum, the last reading.
    const markerDot = document.querySelector('[data-slot="chart-marker"] [data-slot="chart-dot"]');
    expect(markerDot?.getAttribute("cx")).toBe(dot(5)?.getAttribute("cx"));
  });
});
