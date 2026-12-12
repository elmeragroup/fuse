// The cartesian chart's runtime in Chromium: Panels, stacks, data and range updates, resizes, parts
// added and removed, re-keyed elements, nested charts, and what a slot step or a selection leaves
// alone. Expectations come from the data each scene draws: a bar's drawn height is its value over
// its layout's value span, a Panel's line spans its own domain, and a stacked bar starts where the
// one below it ends.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames, pollFrames, useFakeFrames } from "../../fuse/test/animation-frames";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { BarChart } from "../src/chart";
import type { ChartConfig } from "../src/chart";
import { mountEffect } from "./mount";
import { tabIntoPlot } from "./plot-tab";

const Row = Schema.Struct({ name: Schema.String, a: Schema.Finite, b: Schema.Finite, c: Schema.Finite });
type Row = typeof Row.Type;

/** Rows k1… holding `values` in a, half of them in b and a constant 1 in c. */
const rowsOf = (values: readonly number[], prefix = "k"): Row[] =>
  values.map((a, index) => ({ name: `${prefix}${String(index + 1)}`, a, b: a / 2, c: 1 }));

const PLAIN = {
  a: { label: "A", color: "chart-1" },
  b: { label: "B", color: "chart-2" },
  c: { label: "C", color: "chart-3" },
} as const satisfies ChartConfig;

const STACKED = {
  a: { label: "A", color: "chart-1", stack: "s" },
  b: { label: "B", color: "chart-2", stack: "s" },
  c: { label: "C", color: "chart-3" },
} as const satisfies ChartConfig;

const Scene = Schema.Literals([
  "plain",
  "panels",
  "panel-delimiters",
  "stacked",
  "nested",
  "twice",
  "outside",
]);

const SceneMessage = UiSchema.TaggedEnum({
  Replaced: { rows: Schema.Array(Row) },
  ReplacedWithLine: { rows: Schema.Array(Row) },
  ToggledLine: {},
  ToggledBarB: {},
  Rekeyed: {},
  Shifted: {},
  Selected: { key: Schema.NullOr(Schema.String) },
});

const SceneModel = Schema.Struct({
  rows: Schema.NullOr(Schema.Array(Row)),
  line: Schema.Boolean,
  barB: Schema.Boolean,
  barKey: Schema.String,
  shifted: Schema.Boolean,
  selected: Schema.NullOr(Schema.String),
});

/** A chart on 400 × 240 px whose scene the props pick, and buttons that change it. */
const SceneFixture = Html.component({
  name: "ChartRuntimeScene",
  props: Schema.Struct({ scene: Scene, values: Schema.Array(Schema.Finite), events: Schema.Boolean }),
  model: SceneModel,
  message: SceneMessage,
}).make({
  init: () => ({ rows: null, line: false, barB: false, barKey: "one", shifted: false, selected: null }),
  update: {
    Replaced: ($, { rows }) => $.evolve({ rows }),
    ReplacedWithLine: ($, { rows }) => $.evolve({ rows, line: true }),
    ToggledLine: ($) => $.evolve({ line: (line) => !line }),
    ToggledBarB: ($) => $.evolve({ barB: (shown) => !shown }),
    Rekeyed: ($) => $.evolve({ barKey: (key) => (key === "one" ? "two" : "one") }),
    Shifted: ($) => $.evolve({ shifted: true }),
    Selected: ($, { key }) => $.evolve({ selected: key }),
  },
  view: (h, model) => {
    const { scene, events } = h.props;
    const rows = model.rows ?? rowsOf(h.props.values);
    const selectedKey = model.selected === "a" || model.selected === "b" ? model.selected : null;
    const onEmit = events
      ? {
          RequestedSelectedKey: ({ key }: { readonly key: string | null }) => SceneMessage.Selected({ key }),
          ChangedActivePoint: () => undefined,
        }
      : undefined;
    const button = (id: string, message: typeof SceneMessage.Type) =>
      h.button.attrs({ type: "button", id }).on("click", message).children(id);
    const chart = (() => {
      switch (scene) {
        case "panel-delimiters":
          return BarChart(h, {
            label: "Panels with colons",
            props: {
              data: rows.map(({ name, a, b }) => ({ name, "line:reading": a, reading: b })),
              config: { "line:reading": PLAIN.a, reading: PLAIN.b },
              xKey: "name",
              selectedKey: null,
              locale: "en-US",
              intro: "none",
              panels: [
                { key: "root", series: ["line:reading"] },
                { key: "root:line", series: ["reading"] },
              ],
            },
            fallback: () => h.output.attr("data-invalid-chart", "").children("chart failed"),
            view: (chart) =>
              chart.root(
                h.figure.style({ width: "400px", height: "320px" }),
                chart.panel("root", h.div, (panel) => [
                  panel.line({ dataKey: "line:reading", curve: "linear" }),
                  panel.bar({ dataKey: "line:reading" }),
                  panel.activeDot({ dataKey: "line:reading" }),
                ]),
                chart.panel("root:line", h.div, (panel) => [
                  panel.line({ dataKey: "reading", curve: "linear" }),
                  panel.bar({ dataKey: "reading" }),
                  panel.activeDot({ dataKey: "reading" }),
                ])
              ),
          });
        case "panels":
          return BarChart(h, {
            label: "Panels",
            props: {
              data: rows.map((row, index) => ({ ...row, c: 100 + ([0, 20, 5, 10][index % 4] ?? 0) })),
              config: PLAIN,
              xKey: "name",
              selectedKey: null,
              locale: "en-US",
              intro: "none",
              panels: [
                { key: "energy", series: ["a", "b"] },
                { key: "price", series: ["c"], yBaseline: "none" },
              ],
            },
            view: (chart) =>
              chart.root(
                h.figure.style({ width: "400px", height: "320px" }),
                chart.panel("energy", h.div, (panel) => [panel.yAxis(), panel.bar({ dataKey: "a" })]),
                chart.panel("price", h.div, (panel) => [
                  panel.yAxis(),
                  panel.line({ dataKey: "c", curve: "linear" }),
                  panel.xAxis(),
                ])
              ),
          });
        case "stacked":
          return BarChart(h, {
            label: "Stacked",
            props: {
              data: rows,
              config: STACKED,
              xKey: "name",
              selectedKey: null,
              locale: "en-US",
              intro: "none",
            },
            view: (chart) =>
              chart.root(
                h.figure.style({ width: "400px", height: "240px" }),
                chart.barGroup({ series: ["a", "b", "c"] }, (group) => [
                  group.bar({ dataKey: "a" }),
                  group.bar({ dataKey: "b" }),
                  group.bar({ dataKey: "c" }),
                ])
              ),
          });
        case "nested":
          return BarChart(h, {
            label: "Outer",
            props: {
              data: rows,
              config: PLAIN,
              xKey: "name",
              selectedKey: null,
              locale: "en-US",
              intro: "none",
            },
            view: (outer) =>
              outer.root(
                h.figure.attr("id", "outer").style({ width: "400px", height: "240px" }),
                outer.bar({ dataKey: "a" }),
                h.div.style({ position: "absolute", top: "260px", width: "300px", height: "160px" }).children(
                  BarChart(h, {
                    label: "Inner",
                    props: {
                      data: rowsOf([2, 1, 4]),
                      config: PLAIN,
                      xKey: "name",
                      selectedKey: null,
                      locale: "en-US",
                      intro: "none",
                    },
                    view: (inner) =>
                      inner.root(
                        h.figure.attr("id", "inner").style({ width: "300px", height: "160px" }),
                        inner.bar({ dataKey: "a" })
                      ),
                  })
                )
              ),
          });
        case "twice":
          return BarChart(h, {
            label: "Twice",
            fallback: () => h.p.attr("id", "fallback").children("failed"),
            props: { data: rows, config: PLAIN, xKey: "name", selectedKey: null, locale: "en-US" },
            view: (chart) => chart.root(h.figure, chart.bar({ dataKey: "a" }), chart.bar({ dataKey: "a" })),
          });
        case "outside":
          return BarChart(h, {
            label: "Outside",
            fallback: () => h.p.attr("id", "fallback").children("failed"),
            props: {
              data: rows,
              config: PLAIN,
              xKey: "name",
              selectedKey: null,
              locale: "en-US",
              panels: [{ key: "all", series: ["a", "b", "c"] }],
            },
            view: (chart) => chart.root(h.figure, chart.bar({ dataKey: "a" })),
          });
        case "plain":
          return BarChart(h, {
            label: "Plain",
            props: {
              data: rows,
              config: PLAIN,
              xKey: "name",
              selectedKey,
              locale: "en-US",
              intro: "none",
              xRange: model.shifted ? ["k3", "k6"] : ["k1", "k4"],
            },
            onEmit,
            view: (chart) =>
              chart.root(
                h.figure.style({ width: "400px", height: "240px" }),
                chart.bar({
                  element: h.div.key(model.barKey).attr("id", `bar-${model.barKey}`),
                  dataKey: "a",
                }),
                model.barB ? chart.bar({ dataKey: "b" }) : null,
                model.line ? chart.line({ dataKey: "a", curve: "linear" }) : null,
                chart.legendToggleGroup(),
                chart.table()
              ),
          });
      }
    })();
    return h.div.children(
      h.button.attrs({ type: "button", id: "before" }).children("before"),
      chart,
      button("replace", SceneMessage.Replaced({ rows: rowsOf([4, 1, 2, 4, 3, 1]) })),
      button("disjoint", SceneMessage.Replaced({ rows: rowsOf([2, 4, 1, 3], "m") })),
      button("replace-line", SceneMessage.ReplacedWithLine({ rows: rowsOf([4, 1, 2, 4, 3, 1]) })),
      button("line", SceneMessage.ToggledLine()),
      button("bar-b", SceneMessage.ToggledBarB()),
      button("rekey", SceneMessage.Rekeyed()),
      button("shift", SceneMessage.Shifted())
    );
  },
});

const mountScene = async (
  scene: typeof Scene.Type,
  values: readonly number[] = [1, 3, 3, 2, 4, 2],
  events = true
) => {
  mountEffect((container, key) =>
    BrowserHost.mount(SceneFixture, { scene, values, events }, container, { key })
  );
  await nextFrames(2);
};

/**
 * Click and sample in the same frame. Effect flushes the render in the microtasks between
 * callbacks, before a later browser task can fill in marks missing from the first paint.
 */
const atFirstFrame = <T>(id: string, read: () => T): Promise<T> =>
  new Promise<T>((resolve) => {
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`#${id}`)?.click());
    requestAnimationFrame(() => resolve(read()));
  });

const barsIn = (root: ParentNode, key = "a") =>
  Array.from(
    root.querySelectorAll<SVGGraphicsElement>(
      `[data-slot="chart-bar-series"][data-series="${String(Object.keys(PLAIN).indexOf(key))}"] [data-slot="chart-bar"]`
    )
  );
const heightsOf = (bars: readonly SVGGraphicsElement[]) =>
  bars.map((bar) => Math.round(bar.getBBox().height * 10) / 10);
const boxesOf = (bars: readonly SVGGraphicsElement[]) => bars.map((bar) => bar.getBBox());

/** The vertices of a line's solid path, which a linear curve draws as `M x,y L x,y …`. */
const verticesIn = (root: ParentNode) => {
  const d = root.querySelector('[data-slot="chart-line"][data-part="solid"]')?.getAttribute("d") ?? "";
  return Array.from(d.matchAll(/[ML]\s*(-?[\d.]+)[,\s]+(-?[\d.]+)/gu), (match) => [
    Number(match[1]),
    Number(match[2]),
  ]);
};

/** The plot height of the layout a bar series draws in: its plot's content box. */
const plotHeight = (plot: Element | null) => plot?.getBoundingClientRect().height ?? 0;

describe("Chart runtime", () => {
  it("draws both lines under panels and series whose keys contain colons", async () => {
    // Oracle: one vertex per row for each Line, whatever its Panel and series keys hold.
    await mountScene("panel-delimiters", [1, 2, 3, 4]);
    await pollFrames(
      () =>
        [...document.querySelectorAll('[data-slot="chart-panel"]')].map((panel) => verticesIn(panel).length),
      [4, 4]
    );
  });

  it("highlights each Panel's bar and dot at the focused slot under keys that contain colons", async () => {
    // Oracle: each Panel draws its own series' active bar and ActiveDot at the active slot.
    await mountScene("panel-delimiters", [1, 2, 3, 4]);
    document.querySelector<HTMLButtonElement>("#before")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowRight}");
    await pollFrames(
      () =>
        [...document.querySelectorAll('[data-slot="chart-panel"]')].map((panel) => [
          panel.querySelector('[data-slot="chart-bar-active"]')?.getAttribute("visibility"),
          panel.querySelector('[data-slot="chart-active-dot"]')?.hasAttribute("data-value"),
        ]),
      [
        ["visible", true],
        ["visible", true],
      ]
    );
  });

  it("tweens each Panel's bar from its old value to its new one under keys that contain colons", async () => {
    // Oracle: the data update's tween, whose middle frame draws a rising bar between its two heights.
    await mountScene("panel-delimiters", [1, 2, 3, 4, 3, 1]);
    const firstPerPanel = () =>
      [...document.querySelectorAll('[data-slot="chart-panel"]')].map(
        (panel) => panel.querySelector<SVGGraphicsElement>('[data-slot="chart-bar"]')?.getBBox().height ?? 0
      );
    await pollFrames(() => firstPerPanel().filter((height) => height > 0).length, 2);
    const initial = firstPerPanel();
    useFakeFrames();
    document.querySelector<HTMLButtonElement>("#replace")?.click();
    await vi.advanceTimersByTimeAsync(0);
    for (let frame = 0; frame < 7; frame += 1) await vi.advanceTimersByTimeAsync(16);
    const middle = firstPerPanel();
    await vi.advanceTimersByTimeAsync(16 * 40);
    const final = firstPerPanel();
    expect(
      middle.map((height, index) => height > (initial[index] ?? 0) && height < (final[index] ?? 0)),
      JSON.stringify({ initial, middle, final })
    ).toEqual([true, true]);
  });

  it("draws each Panel on its own value domain", async () => {
    await mountScene("panels", [1, 2, 3, 4]);
    await pollFrames(() => barsIn(document).length, 4);
    const [energy, price] = document.querySelectorAll('[data-slot="chart-panel"]');
    const energyTicks = Array.from(
      energy?.querySelectorAll('[data-slot="chart-y-axis"] span') ?? [],
      (tick) => tick.textContent
    );
    const priceTicks = Array.from(
      price?.querySelectorAll('[data-slot="chart-y-axis"] span') ?? [],
      (tick) => tick.textContent
    );
    // The energy Panel starts at zero; the price Panel's own domain runs from 100 to 120.
    expect(energyTicks).toContain("0");
    expect(priceTicks).not.toContain("0");
    expect(priceTicks).toContain("120");
    // Bars stand in the ratio of their values on the energy Panel's zero baseline.
    const [one = 0, two = 0, , four = 0] = heightsOf(barsIn(energy ?? document));
    expect(two / one).toBeCloseTo(2, 1);
    expect(four / one).toBeCloseTo(4, 1);
    // The price line spans the price plot: 120 at its top and 100 at its bottom.
    const vertices = verticesIn(price ?? document);
    const height = plotHeight(price?.querySelector('[data-slot="chart-plot"]') ?? null);
    expect(vertices).toHaveLength(4);
    expect(vertices[1]?.[1]).toBeCloseTo(0, 0);
    expect(vertices[0]?.[1]).toBeCloseTo(height, 0);
  });

  it("stacks the bars of one stack in one sub-band, each starting where the one below ends", async () => {
    await mountScene("stacked", [1, 3, 3, 2]);
    await pollFrames(() => barsIn(document, "c").length, 4);
    const [a] = boxesOf(barsIn(document, "a"));
    const [b] = boxesOf(barsIn(document, "b"));
    const [c] = boxesOf(barsIn(document, "c"));
    // a and b share the stack's sub-band, and c takes the next one.
    expect(b?.x).toBeCloseTo(a?.x ?? -1, 1);
    expect(c?.x).toBeGreaterThan((a?.x ?? 0) + (a?.width ?? 0) - 0.5);
    // b, half of a, stands on top of a, whose inner end stops one seam short of it.
    const seam = Number.parseFloat(
      getComputedStyle(document.querySelector('[data-slot="chart"]') ?? document.body).getPropertyValue(
        "--chart-bar-seam"
      )
    );
    expect(seam).toBeGreaterThan(0);
    expect((a?.y ?? 0) - ((b?.y ?? 0) + (b?.height ?? 0))).toBeCloseTo(seam, 0);
    expect((b?.height ?? 0) / ((a?.height ?? 0) + seam)).toBeCloseTo(0.5, 1);
  });

  it("lands a data update at the new size when the chart resizes mid-tween", async () => {
    await mountScene("plain", [1, 3, 3, 2, 4, 2]);
    await pollFrames(() => barsIn(document).length, 4);
    document.querySelector<HTMLButtonElement>("#replace")?.click();
    await nextFrames(3);
    const figure = document.querySelector<HTMLElement>('[data-slot="chart"]');
    figure?.style.setProperty("height", "320px");
    await nextFrames(60);
    // The window k1 to k4 reads 4, 1, 2, 4, so the tallest bars fill the resized plot.
    const heights = heightsOf(barsIn(document));
    const height = plotHeight(document.querySelector('[data-slot="chart-plot"]'));
    expect(heights[0]).toBeCloseTo(height, 0);
    expect((heights[1] ?? 0) / (heights[0] ?? 1)).toBeCloseTo(0.25, 1);
    expect((heights[2] ?? 0) / (heights[0] ?? 1)).toBeCloseTo(0.5, 1);
  });

  it("snaps a change of xRange alone in the first frame", async () => {
    await mountScene("plain", [1, 3, 3, 2, 4, 2]);
    await pollFrames(() => barsIn(document).length, 4);
    // The window moves from k1–k4 to k3–k6, which read 3, 2, 4 and 2.
    const heights = await atFirstFrame("shift", () => heightsOf(barsIn(document)));
    const [first = 0, second = 0, third = 0, fourth = 0] = heights;
    expect(third / second).toBeCloseTo(2, 1);
    expect(first / fourth).toBeCloseTo(1.5, 1);
  });

  it("moves to an update whose slots share none with the old ones and drops the old bars", async () => {
    await mountScene("plain", [1, 3, 3, 2]);
    await pollFrames(() => barsIn(document).length, 4);
    document.querySelector<HTMLButtonElement>("#disjoint")?.click();
    await nextFrames(60);
    // m1 to m4 read 2, 4, 1, 3.
    const bars = barsIn(document);
    expect(bars).toHaveLength(4);
    const [two = 0, four = 0, one = 0, three = 0] = heightsOf(bars);
    expect(four / one).toBeCloseTo(4, 1);
    expect(two / one).toBeCloseTo(2, 1);
    expect(three / one).toBeCloseTo(3, 1);
    expect(document.querySelectorAll("[data-outgoing]")).toHaveLength(0);
  });

  it("draws a Line added in the frame it is added, and removes it in the frame it is removed", async () => {
    await mountScene("plain", [1, 3, 3, 2]);
    await pollFrames(() => barsIn(document).length, 4);
    const added = await atFirstFrame("line", () => verticesIn(document).length);
    expect(added).toBe(4);
    const removed = await atFirstFrame("line", () =>
      document.querySelector('[data-slot="chart-line-series"]')
    );
    expect(removed).toBeNull();
    expect(barsIn(document)).toHaveLength(4);
  });

  it("records one commit when data and a part change in one render", async () => {
    await mountScene("plain", [1, 3, 3, 2]);
    await pollFrames(() => barsIn(document).length, 4);
    const frames: number[][] = [];
    let sampling = true;
    const sample = () => {
      frames.push(heightsOf(barsIn(document)));
      if (sampling) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    document.querySelector<HTMLButtonElement>("#replace-line")?.click();
    await nextFrames(40);
    sampling = false;
    // One commit tweens the first bar once, from a third of the plot (1 of 3) to all of it (4 of 4):
    // a second commit would restart it.
    const first = frames.map((heights) => heights[0] ?? 0);
    expect(first.every((height, index) => index === 0 || height >= (first[index - 1] ?? 0) - 0.1)).toBe(true);
    expect((first.at(-1) ?? 0) / (first[0] ?? 1)).toBeCloseTo(3, 1);
    expect(verticesIn(document)).toHaveLength(4);
  });

  it("keeps drawing a Bar whose element the consumer re-keys", async () => {
    await mountScene("plain", [1, 3, 3, 2]);
    await pollFrames(() => barsIn(document).length, 4);
    const before = heightsOf(barsIn(document));
    document.querySelector<HTMLButtonElement>("#rekey")?.click();
    await pollFrames(() => document.querySelector("#bar-two") !== null, true);
    await nextFrames(2);
    expect(heightsOf(barsIn(document.querySelector("#bar-two") ?? document))).toEqual(before);
  });

  it("draws a Bar a render adds before the frame paints", async () => {
    await mountScene("plain", [1, 3, 3, 2]);
    await pollFrames(() => barsIn(document).length, 4);
    // The new Bar's placement needs the parts snapshot, which its mount sends after the render.
    const drawn = await atFirstFrame("bar-b", () => barsIn(document, "b").length);
    expect(drawn).toBe(4);
  });

  it("mutates no mark and no table row on a slot step", async () => {
    await mountScene("plain", [1, 3, 3, 2]);
    await pollFrames(() => barsIn(document).length, 4);
    const records: MutationRecord[] = [];
    const observer = new MutationObserver((list) => records.push(...list));
    const marks = document.querySelector('[data-slot="chart-bar-series"] > svg');
    const rows = document.querySelector('[data-slot="chart-table-content"] tbody');
    for (const target of [marks, rows])
      if (target !== null)
        observer.observe(target, { subtree: true, childList: true, attributes: true, characterData: true });
    document.querySelector<HTMLButtonElement>("#before")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{ArrowRight}");
    await pollFrames(() => document.activeElement?.getAttribute("aria-label")?.startsWith("k3"), true);
    await nextFrames(2);
    observer.disconnect();
    expect(marks).not.toBeNull();
    expect(rows).not.toBeNull();
    expect(records).toHaveLength(0);
  });

  it("re-renders no mark and no table row when the selected series changes", async () => {
    await mountScene("plain", [1, 3, 3, 2]);
    await pollFrames(() => barsIn(document).length, 4);
    const records: MutationRecord[] = [];
    const observer = new MutationObserver((list) => records.push(...list));
    const marks = document.querySelector('[data-slot="chart-bar-series"] > svg');
    const rows = document.querySelector('[data-slot="chart-table-content"] tbody');
    for (const target of [marks, rows])
      if (target !== null)
        observer.observe(target, { subtree: true, childList: true, attributes: true, characterData: true });
    await userEvent.click(page.getByRole("button", { name: "B" }));
    await pollFrames(
      () => document.querySelector('[data-slot="chart"]')?.hasAttribute("data-selected"),
      true
    );
    await nextFrames(2);
    observer.disconnect();
    expect(records).toHaveLength(0);
  });

  it("leaves a nested chart's parts and marks to the nested chart", async () => {
    await mountScene("nested", [1, 3, 3, 2]);
    const outer = document.querySelector("#outer");
    const inner = document.querySelector("#inner");
    await pollFrames(() => barsIn(inner ?? document).length, 3);
    // The outer chart's own bars, outside the inner figure.
    const outerBars = () => barsIn(outer ?? document).filter((bar) => !(inner?.contains(bar) ?? false));
    await pollFrames(() => outerBars().length, 4);
    const [one = 0, three = 0] = heightsOf(outerBars());
    expect(three / one).toBeCloseTo(3, 1);
    // The inner chart reads 2, 1, 4 on its own axis.
    const [two = 0, single = 0, four = 0] = heightsOf(barsIn(inner ?? document));
    expect(four / single).toBeCloseTo(4, 1);
    expect(two / single).toBeCloseTo(2, 1);
    // Each chart lists its own slots.
    expect(outer?.querySelectorAll(':scope [data-slot="chart-surface"]').length).toBe(2);
    expect(inner?.querySelector('[data-slot="chart-point"]')?.getAttribute("aria-setsize")).toBe("3");
    // An outer data update leaves the inner bars where they are.
    const innerBefore = heightsOf(barsIn(inner ?? document));
    document.querySelector<HTMLButtonElement>("#replace")?.click();
    await nextFrames(40);
    expect(heightsOf(barsIn(inner ?? document))).toEqual(innerBefore);
  });

  it("steps slots with no consumer render and claims each series once per render", async () => {
    await mountScene("plain", [1, 3, 3, 2], false);
    await pollFrames(() => barsIn(document).length, 4);
    document.querySelector<HTMLButtonElement>("#before")?.focus();
    await tabIntoPlot();
    for (const _ of [1, 2, 3]) await userEvent.keyboard("{ArrowRight}");
    await pollFrames(() => document.activeElement?.getAttribute("aria-label")?.startsWith("k4"), true);
    expect(document.querySelector('[data-slot="chart"]')).not.toBeNull();
    expect(barsIn(document)).toHaveLength(4);
  });

  it("fails the chart to its fallback when a series is drawn twice", async () => {
    await mountScene("twice", [1, 3, 3, 2]);
    await pollFrames(() => document.querySelector("#fallback")?.textContent, "failed");
    expect(document.querySelector('[data-slot="chart"]')).toBeNull();
  });

  it("fails the chart to its fallback when a plot part sits outside its Panels", async () => {
    await mountScene("outside", [1, 3, 3, 2]);
    await pollFrames(() => document.querySelector("#fallback")?.textContent, "failed");
    expect(document.querySelector('[data-slot="chart"]')).toBeNull();
  });
});
