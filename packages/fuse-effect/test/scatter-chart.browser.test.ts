// ScatterChart in Chromium, over its markup and chart.css. Units under test: the scatter core, its
// surface mount and its Root runtime, with the Points, Line, ActiveDot, Tooltip and Table parts.
// Oracles, written by hand as React Fuse's scatter-chart.browser.test.tsx writes them: pixels on a
// 200 by 140 px plot over x [−2, 18] and y [20 000, 160 000], where x = 2 sits 40 px from the left
// and y = 90 000 sits 70 px from the top; option names, positions and set sizes from the rows; row
// orders sorted by hand; and the MutationObserver's record of what a step writes.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames } from "../../fuse/test/animation-frames";
import { popup } from "../../fuse/test/chart/marks";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { BarChart, ScatterChart } from "../src/chart";
import type { ChartConfig } from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";
import { expectShadowTooltip } from "./chart-shadow";
import { mountEffect } from "./mount";
import { tabIntoPlot } from "./plot-tab";

const NBSP = " ";

const CONFIG = {
  now: { label: "Forbruk 2026", color: "chart-1" },
  last: { label: "Forbruk 2025", color: "chart-4" },
  normal: { label: "Normalforbruk", color: "chart-2" },
} as const satisfies ChartConfig;

type Row = { readonly t: number; readonly kwh: number; readonly s: string };

/**
 * The walk, by x, then y, then series in config order: now(−2, 20 000), normal(−2, 20 000),
 * last(1, 140 000), now(2, 90 000), last(2, 100 000), normal(18, 160 000). The extents nice to
 * [−2, 18] and [20 000, 160 000].
 */
const ROWS: readonly Row[] = [
  { t: 2, kwh: 90_000, s: "now" },
  { t: -2, kwh: 20_000, s: "now" },
  { t: 1, kwh: 140_000, s: "last" },
  { t: 2, kwh: 100_000, s: "last" },
  { t: 18, kwh: 160_000, s: "normal" },
  { t: -2, kwh: 20_000, s: "normal" },
];

/** now(−2, 20 000) at (0, 140), now(8, 90 000) at (100, 70) and now(18, 160 000) at (200, 0). */
const THREE: readonly Row[] = [
  { t: -2, kwh: 20_000, s: "now" },
  { t: 8, kwh: 90_000, s: "now" },
  { t: 18, kwh: 160_000, s: "now" },
];

/** THREE and now(13, 125 000), which sorts before now(18, 160 000) and moves its id from 2 to 3. */
const THREE_MOVED: readonly Row[] = [...THREE, { t: 13, kwh: 125_000, s: "now" }];

/**
 * THREE and now(28, 160 000), which sorts after every point. x widens to [−2, 28], so once the
 * domains have glided there now(18, 160 000) sits at (133.3, 0).
 */
const THREE_WIDER: readonly Row[] = [...THREE, { t: 28, kwh: 160_000, s: "now" }];

/** 2,000 points of one series on a rising line, x 0 to 1,999. */
const MANY: readonly Row[] = Array.from({ length: 2000 }, (_, index) => ({
  t: index,
  kwh: 20_000 + index * 10,
  s: "now",
}));

/** 6,000 points on the same line, past the 5,000 above which a data update snaps. */
const HUGE: readonly Row[] = Array.from({ length: 6000 }, (_, index) => ({
  t: index,
  kwh: 20_000 + index * 10,
  s: "now",
}));

/** HUGE with x doubled, so the x domain doubles. */
const HUGE_WIDER: readonly Row[] = HUGE.map((row) => ({ ...row, t: row.t * 2 }));

/** MANY with x doubled, so the x domain doubles. */
const MANY_WIDER: readonly Row[] = MANY.map((row) => ({ ...row, t: row.t * 2 }));

const DATA = {
  rows: ROWS,
  three: THREE,
  moved: THREE_MOVED,
  wider: THREE_WIDER,
  many: MANY,
  manyWider: MANY_WIDER,
  huge: HUGE,
  hugeWider: HUGE_WIDER,
  empty: [],
} as const;
const Data = Schema.Literals([
  "rows",
  "three",
  "moved",
  "wider",
  "many",
  "manyWider",
  "huge",
  "hugeWider",
  "empty",
]);
type Data = typeof Data.Type;

const Body = Schema.Literals(["marks", "table", "axes"]);
type Body = typeof Body.Type;

const Scene = UiSchema.TaggedEnum({ SetData: { data: Data } });

const SceneProps = Schema.Struct({ body: Body, swaps: Schema.Array(Data), data: Data });
type SceneProps = typeof SceneProps.Type;

/** A scatter chart in a 200 px box with a 140 px plot, in Bokmål, and buttons that change its data. */
const ScatterScene = Html.component({
  name: "ScatterScene",
  props: SceneProps,
  model: Schema.Struct({ data: Data }),
  message: Scene,
}).make({
  init: ({ props }) => ({ data: props.data }),
  update: { SetData: ($, { data }) => $.evolve({ data }) },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("før"),
      ...h.props.swaps.map((data) =>
        h.button
          .key(data)
          .attrs({ type: "button", id: `data-${data}` })
          .on("click", Scene.SetData({ data }))
          .children(data)
      ),
      LocaleProvider(h, {
        props: { locale: "nb-NO" },
        view: () =>
          h.div.attr("style", "width:200px").children(
            ScatterChart(h, {
              label: "Forbruk mot temperatur",
              props: {
                data: DATA[model.data],
                config: CONFIG,
                xKey: "t",
                yKey: "kwh",
                seriesKey: "s",
                xFormat: { maximumFractionDigits: 1 },
                valueFormat: { maximumFractionDigits: 0 },
                xLabel: "Temperatur",
                yLabel: "Forbruk",
                intro: "none",
              },
              view: (scatter) =>
                scatter.root(
                  h.figure.attr("style", "--chart-plot-height:140px"),
                  scatter.points({ dataKey: "now", size: "md" }),
                  scatter.points({ dataKey: "last", size: "sm", variant: "quiet" }),
                  scatter.line({ dataKey: "normal" }),
                  scatter.activeDot(),
                  scatter.tooltip(),
                  h.props.body === "table" ? scatter.table() : null,
                  h.props.body === "axes" ? scatter.xAxis() : null
                ),
            })
          ),
      })
    ),
});

const mountScatter = (scene: Partial<SceneProps> = {}, parent?: ParentNode) => {
  const props: SceneProps = { body: "marks", swaps: [], data: "rows", ...scene };
  const { host } = mountEffect(
    (container, key) => BrowserHost.mount(ScatterScene, props, container, { key }),
    parent
  );
  return host;
};

/** Swaps the data without moving focus, as a data update from elsewhere does. */
const swap = (data: Data) => {
  document.getElementById(`data-${data}`)?.click();
};

/** The focused option's name, position and set size. */
const focused = (): readonly [string | null, string | null, string | null] => {
  const element = document.activeElement;
  return [
    element?.getAttribute("aria-label") ?? null,
    element?.getAttribute("aria-posinset") ?? null,
    element?.getAttribute("aria-setsize") ?? null,
  ];
};

const enterChart = async () => {
  await userEvent.click(page.getByRole("button", { name: "før" }));
  await tabIntoPlot();
};

/** The tooltip's text, or null while it is closed. */
const tooltipText = (): string | null => popup()?.textContent ?? null;

/** The active ring's center and radius, or null while no point is active. */
const ring = (): readonly [string | null, string | null, string | null] | null => {
  // The active dot is aria-hidden plot output, so its slot is the only locator.
  const dot = document.querySelector('[data-slot="chart-active-dot"][data-value] [data-slot="chart-dot"]');
  return dot === null ? null : [dot.getAttribute("cx"), dot.getAttribute("cy"), dot.getAttribute("r")];
};

it("anchors the tooltip in a shadow root and keeps the option focused across a window switch", async () => {
  await expectShadowTooltip((box) => {
    mountScatter({}, box);
  });
});

describe("the marks", () => {
  it("draws each series' points as one path at the measured plot, and joins a Line's in x order", async () => {
    const host = mountScatter({ data: "three" });
    // The points are aria-hidden plot output, so their slot is the only locator.
    await expect
      .poll(() => host.querySelector('[data-slot="chart-points-path"]')?.getAttribute("d"))
      .toBe("M0 140h0M100 70h0M200 0h0");
    // "last" and "normal" have no point here: no path for the empty series, no line either.
    expect(host.querySelectorAll('[data-slot="chart-points-path"]')).toHaveLength(2);
    expect(host.querySelector('[data-slot="chart-line"]')).toBeNull();
  });

  it("places the x ticks at their shares of the domain", async () => {
    const host = mountScatter({ data: "three", body: "axes" });
    await nextFrames(2);
    // x [−2, 18] ticks every 2 from −2, each at its distance from −2 over 20.
    const ticks = [...host.querySelectorAll<HTMLElement>('[data-slot="chart-x-tick"]')];
    expect(ticks.map((tick) => [tick.textContent, tick.style.getPropertyValue("--chart-at")])).toEqual([
      ["\u22122", "0"],
      ["0", "0.1"],
      ["2", "0.2"],
      ["4", "0.3"],
      ["6", "0.4"],
      ["8", "0.5"],
      ["10", "0.6"],
      ["12", "0.7"],
      ["14", "0.8"],
      ["16", "0.9"],
      ["18", "1"],
    ]);
  });
});

describe("the keyboard walk", () => {
  it("walks the points with ArrowRight, End and Home from the one option", async () => {
    mountScatter();
    await enterChart();
    expect(
      page.getByRole("listbox", { name: "Forbruk mot temperatur, datapunkter" }).element()
    ).not.toBeNull();
    expect(focused()).toEqual([`Forbruk 2026, Temperatur: minus${NBSP}2, Forbruk: 20${NBSP}000`, "1", "6"]);
    await userEvent.keyboard("{ArrowRight}");
    expect(focused()).toEqual([`Normalforbruk, Temperatur: minus${NBSP}2, Forbruk: 20${NBSP}000`, "2", "6"]);
    await userEvent.keyboard("{ArrowRight}");
    expect(focused()).toEqual([`Forbruk 2025, Temperatur: 1, Forbruk: 140${NBSP}000`, "3", "6"]);
    await userEvent.keyboard("{End}");
    expect(focused()).toEqual([`Normalforbruk, Temperatur: 18, Forbruk: 160${NBSP}000`, "6", "6"]);
    // The walk stops at its ends.
    await userEvent.keyboard("{ArrowRight}");
    expect(focused()[1]).toBe("6");
    await userEvent.keyboard("{Home}");
    expect(focused()[1]).toBe("1");
    // The listbox holds exactly one option once a step settles.
    await expect.poll(() => page.getByRole("option").all().length).toBe(1);
  });

  it("cycles the series focus with Up and Down, all series first, and walks the focused one", async () => {
    mountScatter();
    await enterChart();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    // From last(1, 140 000), Down focuses "now", whose nearest x is 2.
    await userEvent.keyboard("{ArrowDown}");
    expect(focused()).toEqual([`Forbruk 2026, Temperatur: 2, Forbruk: 90${NBSP}000`, "2", "2"]);
    await userEvent.keyboard("{ArrowLeft}");
    expect(focused()).toEqual([`Forbruk 2026, Temperatur: minus${NBSP}2, Forbruk: 20${NBSP}000`, "1", "2"]);
    // Down focuses "last", then "normal", and a further Down stays on the last series.
    await userEvent.keyboard("{ArrowDown}");
    expect(focused()).toEqual([`Forbruk 2025, Temperatur: 1, Forbruk: 140${NBSP}000`, "1", "2"]);
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(focused()).toEqual([`Normalforbruk, Temperatur: minus${NBSP}2, Forbruk: 20${NBSP}000`, "1", "2"]);
    // Up walks back to all series, which keeps now(2, 90 000), the fourth in the whole walk.
    await userEvent.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}");
    expect(focused()).toEqual([`Forbruk 2026, Temperatur: 2, Forbruk: 90${NBSP}000`, "4", "6"]);
  });

  it("shows the tooltip and the ring on the focused point, and Escape closes them", async () => {
    const host = mountScatter();
    await enterChart();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    await expect.poll(tooltipText).toBe(`Forbruk 2026Temperatur2Forbruk90${NBSP}000`);
    // now(2, 90 000) sits at (40, 70), an 8 px dot, so the ring's radius is 4 + 3.
    expect(ring()).toEqual(["40", "70", "7"]);
    await userEvent.keyboard("{Escape}");
    await expect.poll(tooltipText).toBeNull();
    // Root's active state is the attribute the CSS reads.
    expect(host.querySelector('[data-slot="chart"]')?.hasAttribute("data-active")).toBe(false);
  });
});

describe("the pointer", () => {
  it("activates the nearest point within the hit radius, and nothing past it", async () => {
    mountScatter();
    const surface = page.getByRole("listbox");
    // 6 px right of now(2, 90 000) at (40, 70).
    await userEvent.hover(surface, { position: { x: 46, y: 70 } });
    await expect.poll(tooltipText).toBe(`Forbruk 2026Temperatur2Forbruk90${NBSP}000`);
    // (100, 120) lies more than 24 px from every point.
    await userEvent.hover(surface, { position: { x: 100, y: 120 }, force: true });
    await expect.poll(tooltipText).toBeNull();
  });

  it("pins a clicked point, and a second click on it dismisses the tooltip", async () => {
    mountScatter();
    const surface = page.getByRole("listbox");
    // last(2, 100 000) sits at (40, 60).
    await userEvent.click(surface, { position: { x: 40, y: 59 } });
    await expect.poll(tooltipText).toBe(`Forbruk 2025Temperatur2Forbruk100${NBSP}000`);
    await userEvent.hover(surface, { position: { x: 180, y: 10 }, force: true });
    expect(tooltipText()).toBe(`Forbruk 2025Temperatur2Forbruk100${NBSP}000`);
    await userEvent.click(surface, { position: { x: 40, y: 59 }, force: true });
    await expect.poll(tooltipText).toBeNull();
  });

  it("closes a pinned point's tooltip on a press outside the chart, and opens it on the return", async () => {
    // Oracle: React Fuse, which closes the pinned tooltip and opens it when the pointer comes back.
    mountScatter();
    const surface = page.getByRole("listbox");
    await userEvent.click(surface, { position: { x: 40, y: 59 } });
    await expect.poll(tooltipText).toBe(`Forbruk 2025Temperatur2Forbruk100${NBSP}000`);
    await userEvent.click(page.getByRole("button", { name: "før" }));
    await expect.poll(tooltipText).toBeNull();
    await userEvent.hover(surface, { position: { x: 40, y: 59 }, force: true });
    await expect.poll(tooltipText).toBe(`Forbruk 2025Temperatur2Forbruk100${NBSP}000`);
  });

  it("keeps a dismissed point closed under the pointer until the pointer moves to another point", async () => {
    mountScatter({ data: "three" });
    await enterChart();
    await userEvent.keyboard("{Escape}");
    await expect.poll(tooltipText).toBeNull();
    const surface = page.getByRole("listbox");
    await userEvent.hover(surface, { position: { x: 100, y: 70 }, force: true });
    await expect.poll(tooltipText).toBe(`Forbruk 2026Temperatur8Forbruk90${NBSP}000`);
    await userEvent.keyboard("{Escape}");
    await expect.poll(tooltipText).toBeNull();
    await userEvent.hover(surface, { position: { x: 101, y: 70 }, force: true });
    await nextFrames(3);
    expect(tooltipText()).toBeNull();
    await userEvent.hover(surface, { position: { x: 199, y: 1 }, force: true });
    await expect.poll(tooltipText).toBe(`Forbruk 2026Temperatur18Forbruk160${NBSP}000`);
    await userEvent.hover(surface, { position: { x: 100, y: 70 }, force: true });
    await expect.poll(tooltipText).toBe(`Forbruk 2026Temperatur8Forbruk90${NBSP}000`);
  });
});

describe("a data update", () => {
  it("carries the pin to its point when the update moves the ids", async () => {
    mountScatter({ data: "three", swaps: ["moved"] });
    const surface = page.getByRole("listbox");
    await userEvent.click(surface, { position: { x: 100, y: 70 } });
    await expect.poll(tooltipText).toBe(`Forbruk 2026Temperatur8Forbruk90${NBSP}000`);
    swap("moved");
    await nextFrames(2);
    expect(tooltipText()).toBe(`Forbruk 2026Temperatur8Forbruk90${NBSP}000`);
    await userEvent.click(surface, { position: { x: 199, y: 1 }, force: true });
    await expect.poll(tooltipText).toBe(`Forbruk 2026Temperatur18Forbruk160${NBSP}000`);
    expect(ring()?.slice(0, 2)).toEqual(["200", "0"]);
  });

  it("glides the pinned ring to its new place when the domains widen", async () => {
    mountScatter({ data: "three", swaps: ["wider"] });
    const surface = page.getByRole("listbox");
    await userEvent.click(surface, { position: { x: 199, y: 1 } });
    await expect.poll(tooltipText).toBe(`Forbruk 2026Temperatur18Forbruk160${NBSP}000`);
    const seen = new Set<string>();
    swap("wider");
    // The glide passes through places between 200 and 133.3 before it lands, at a whole pixel.
    await expect
      .poll(() => {
        const x = ring()?.[0];
        if (x !== undefined && x !== null) seen.add(x);
        return x;
      })
      .toBe("133");
    expect([...seen].some((x) => Number(x) > 134 && Number(x) < 199)).toBe(true);
  });

  it("keeps the pinned point's popup centered over its ring in every frame of the glide", async () => {
    mountScatter({ data: "three", swaps: ["wider"] });
    const surface = page.getByRole("listbox");
    await userEvent.click(surface, { position: { x: 199, y: 1 } });
    await expect.poll(tooltipText).toBe(`Forbruk 2026Temperatur18Forbruk160${NBSP}000`);
    await nextFrames(2);
    const center = (node: Element | null | undefined) => {
      const box = node?.getBoundingClientRect();
      return box === undefined ? Number.NaN : (box.left + box.right) / 2;
    };
    const drift = () =>
      Math.abs(
        center(popup()) -
          center(document.querySelector('[data-slot="chart-active-dot"][data-value] [data-slot="chart-dot"]'))
      );
    swap("wider");
    const drifts: number[] = [];
    for (let frame = 0; frame < 120 && ring()?.[0] !== "133"; frame += 1) {
      await nextFrames(1);
      drifts.push(drift());
    }
    await nextFrames(1);
    drifts.push(drift());
    // The ring passes 200 to 133.3 over several frames, and the popup moves with it in each.
    expect(drifts.length).toBeGreaterThan(3);
    expect(Math.max(...drifts)).toBeLessThan(1);
  });

  it("snaps the domains at once above 5,000 points", async () => {
    const host = mountScatter({ data: "huge", swaps: ["hugeWider"], body: "axes" });
    await nextFrames(2);
    const last = () =>
      [...host.querySelectorAll<HTMLElement>('[data-slot="chart-x-tick"]')]
        .filter((tick) => tick.style.display !== "none")
        .map((tick) => tick.textContent)
        .at(-1);
    // x [0, 5 999] nices to [0, 6 000], ticked every 1 000.
    expect(last()).toBe(`6${NBSP}000`);
    swap("hugeWider");
    await nextFrames(1);
    // x [0, 11 998] nices to [0, 12 000], ticked every 2 000, drawn in the update's first frame.
    expect(last()).toBe(`12${NBSP}000`);
  });

  it("lets go of a pin when the chart empties", async () => {
    mountScatter({ data: "three", swaps: ["empty", "three"] });
    const surface = page.getByRole("listbox");
    await userEvent.click(surface, { position: { x: 100, y: 70 } });
    await expect.poll(tooltipText).toBe(`Forbruk 2026Temperatur8Forbruk90${NBSP}000`);
    swap("empty");
    await expect.poll(tooltipText).toBeNull();
    swap("three");
    await userEvent.hover(page.getByRole("listbox"), { position: { x: 199, y: 1 } });
    await expect.poll(tooltipText).toBe(`Forbruk 2026Temperatur18Forbruk160${NBSP}000`);
  });
});

/**
 * Points at (1, −1) and (7, 1), one array in every render. At tenths, x ticks every 0.5 from 1 to 7
 * and y every 0.5 from −1 to 1.
 */
const SPAN: readonly Row[] = [
  { t: 1, kwh: -1, s: "now" },
  { t: 7, kwh: 1, s: "now" },
];

/**
 * Points at (−0.6, −0.6) and (0.6, 0.6), one array in every render, so only a format can change the
 * model. At tenths each axis spans −0.6 to 0.6, and at whole numbers −1 to 1.
 */
const NARROW: readonly Row[] = [
  { t: -0.6, kwh: -0.6, s: "now" },
  { t: 0.6, kwh: 0.6, s: "now" },
];

const FormatMessage = UiSchema.TaggedEnum({ SetWhole: { axis: Schema.Literals(["x", "y"]) } });

/**
 * A scatter chart whose Root prints tenths on both axes. Without `own`, it draws NARROW, and one
 * button switches `xFormat` to whole degrees and another `valueFormat` to whole kWh. With `own`, it
 * draws SPAN, and each axis part prints whole numbers instead.
 */
const FormatScene = Html.component({
  name: "FormatScene",
  props: Schema.Struct({ own: Schema.Boolean }),
  model: Schema.Struct({ xWhole: Schema.Boolean, yWhole: Schema.Boolean }),
  message: FormatMessage,
}).make({
  init: () => ({ xWhole: false, yWhole: false }),
  update: {
    SetWhole: ($, { axis }) =>
      axis === "x" ? $.evolve({ xWhole: () => true }) : $.evolve({ yWhole: () => true }),
  },
  view: (h, model) =>
    h.div.children(
      h.button
        .attr("type", "button")
        .on("click", FormatMessage.SetWhole({ axis: "x" }))
        .children("Hele grader"),
      h.button
        .attr("type", "button")
        .on("click", FormatMessage.SetWhole({ axis: "y" }))
        .children("Hele kWh"),
      LocaleProvider(h, {
        props: { locale: "nb-NO" },
        view: () =>
          h.div.attr("style", "width:200px").children(
            ScatterChart(h, {
              label: "Forbruk mot temperatur",
              props: {
                data: h.props.own ? SPAN : NARROW,
                config: CONFIG,
                xKey: "t",
                yKey: "kwh",
                seriesKey: "s",
                xFormat: { maximumFractionDigits: model.xWhole ? 0 : 1 },
                valueFormat: { maximumFractionDigits: model.yWhole ? 0 : 1 },
                intro: "none",
              },
              view: (scatter) => {
                const own = h.props.own ? { format: { maximumFractionDigits: 0 } } : {};
                return scatter.root(
                  h.figure.attr("style", "--chart-plot-height:140px"),
                  scatter.points({ dataKey: "now" }),
                  scatter.xAxis(own),
                  scatter.yAxis(own)
                );
              },
            })
          ),
      })
    ),
});

/** Each axis's tick texts, by slot, since the axes are aria-hidden plot output. */
const axisTexts = (host: HTMLElement) => () => {
  const texts = (slot: string) =>
    [...host.querySelectorAll(`[data-slot="${slot}"]`)].map((tick) => tick.textContent);
  return { x: texts("chart-x-tick"), y: texts("chart-y-tick") };
};

describe("the value format", () => {
  it("steps each axis by the last digit its changed Root format prints", async () => {
    const { host } = mountEffect((container, key) =>
      BrowserHost.mount(FormatScene, { own: false }, container, { key })
    );
    // At tenths x ticks every 0.1 and y every 0.2 over −0.6 to 0.6. At whole numbers each axis
    // widens to −1 to 1 and ticks every 1, so a model kept from tenths would show only 0.
    const tenthsY = ["\u22120,6", "\u22120,4", "\u22120,2", "0", "0,2", "0,4", "0,6"];
    await expect.poll(axisTexts(host)).toEqual({
      x: [
        "\u22120,6",
        "\u22120,5",
        "\u22120,4",
        "\u22120,3",
        "\u22120,2",
        "\u22120,1",
        "0",
        "0,1",
        "0,2",
        "0,3",
        "0,4",
        "0,5",
        "0,6",
      ],
      y: tenthsY,
    });
    await userEvent.click(page.getByRole("button", { name: "Hele grader" }));
    await expect.poll(axisTexts(host)).toEqual({ x: ["\u22121", "0", "1"], y: tenthsY });
    await userEvent.click(page.getByRole("button", { name: "Hele kWh" }));
    await expect.poll(axisTexts(host)).toEqual({ x: ["\u22121", "0", "1"], y: ["\u22121", "0", "1"] });
  });

  it("keeps the ticks an axis part's own whole-number format prints", async () => {
    const { host } = mountEffect((container, key) =>
      BrowserHost.mount(FormatScene, { own: true }, container, { key })
    );
    // Root's tenths tick every 0.5, which whole numbers print as repeats, so each axis keeps the
    // whole ticks of the same domain.
    await expect
      .poll(axisTexts(host))
      .toEqual({ x: ["1", "2", "3", "4", "5", "6", "7"], y: ["\u22121", "0", "1"] });
  });
});

describe("the table", () => {
  it("lists every point in the walk order, under the measures' names", async () => {
    mountScatter({ body: "table" });
    await userEvent.click(page.getByRole("button", { name: "Vis som tabell" }));
    const table = page.getByRole("table", { name: `Forbruk mot temperatur, 6${NBSP}punkter` });
    // A twin cell carries its spoken form beside the visual one, which is the aria-hidden part.
    const visible = (cell: Element): string =>
      cell.querySelector('[aria-hidden="true"]')?.textContent ?? cell.textContent;
    const rows = table
      .getByRole("row")
      .all()
      .map((row) => [...row.element().children].map(visible).join(" | "));
    expect(rows).toEqual([
      "Serie | Temperatur | Forbruk",
      `Forbruk 2026 | −2 | 20${NBSP}000`,
      `Normalforbruk | −2 | 20${NBSP}000`,
      `Forbruk 2025 | 1 | 140${NBSP}000`,
      `Forbruk 2026 | 2 | 90${NBSP}000`,
      `Forbruk 2025 | 2 | 100${NBSP}000`,
      `Normalforbruk | 18 | 160${NBSP}000`,
    ]);
  });
});

describe("a step's cost", () => {
  // The gate the plan sets for the runtime: a hover or a key step writes the active dot, the
  // option's place and the popup, and no series path and no table row.
  it("writes no path and no table row on a hover or a key step over 2,000 points", async () => {
    const host = mountScatter({ data: "many", body: "table" });
    await expect
      .poll(() => host.querySelector('[data-slot="chart-points-path"]')?.getAttribute("d") ?? "")
      .not.toBe("");
    const records: MutationRecord[] = [];
    const observer = new MutationObserver((batch) => records.push(...batch));
    observer.observe(host, { subtree: true, childList: true, attributes: true, characterData: true });
    const surface = page.getByRole("listbox");
    // x [0, 2 000] and y [20 000, 40 000]: (1 000, 30 000) sits at (100, 70), and (1 500, 35 000)
    // at (150, 35).
    await userEvent.hover(surface, { position: { x: 100, y: 70 } });
    await expect.poll(tooltipText).not.toBeNull();
    await userEvent.hover(surface, { position: { x: 150, y: 35 }, force: true });
    await enterChart();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{End}");
    await nextFrames(2);
    observer.disconnect();
    const paths = records.filter(
      (record) =>
        record.type === "attributes" &&
        record.attributeName === "d" &&
        record.target instanceof Element &&
        record.target.closest('[data-slot="chart-points"], [data-slot="chart-line"]') !== null
    );
    const rows = records.filter(
      (record) => record.target instanceof Element && record.target.closest("tbody") !== null
    );
    expect({ paths: paths.length, rows: rows.length }).toEqual({ paths: 0, rows: 0 });
  });

  it("redraws the path once per frame while the domains glide, and stops when they land", async () => {
    const host = mountScatter({ data: "many", swaps: ["manyWider"] });
    const path = () => host.querySelector('[data-slot="chart-points-path"]');
    await expect.poll(() => path()?.getAttribute("d") ?? "").not.toBe("");
    let writes = 0;
    const observer = new MutationObserver((batch) => {
      writes += batch.filter((record) => record.attributeName === "d").length;
    });
    const target = path();
    if (target !== null) observer.observe(target, { attributes: true, attributeFilter: ["d"] });
    swap("manyWider");
    await nextFrames(60);
    const landed = writes;
    await nextFrames(10);
    observer.disconnect();
    // Some frames of glide wrote the path, and once it landed nothing more did.
    expect(landed).toBeGreaterThan(3);
    expect(writes).toBe(landed);
  });
});

const NestedMessage = UiSchema.TaggedEnum({ AddedLine: {} });

/** A Bar chart whose tooltip shows a scatter chart, and a button that adds a Line to the scatter. */
const NestedScatterScene = Html.component({
  name: "NestedScatterScene",
  props: Schema.Struct({}),
  model: Schema.Struct({ line: Schema.Boolean }),
  message: NestedMessage,
}).make({
  init: () => ({ line: false }),
  update: { AddedLine: ($) => $.evolve({ line: () => true }) },
  view: (h, model) =>
    h.div.children(
      h.button.attrs({ type: "button", id: "add-line" }).on("click", NestedMessage.AddedLine()).children("+"),
      LocaleProvider(h, {
        props: { locale: "nb-NO" },
        view: () =>
          h.div.attr("style", "width:400px").children(
            BarChart(h, {
              label: "Forbruk",
              props: {
                data: [{ month: "jan", kwh: 3 }],
                config: { kwh: { label: "Forbruk", color: "chart-1" } },
                xKey: "month",
                intro: "none",
                selectedKey: null,
              },
              view: (chart) =>
                chart.root(
                  h.figure,
                  chart.bar({ dataKey: "kwh" }),
                  chart.tooltip({
                    content: () => [
                      h.div.attr("style", "width:200px").children(
                        ScatterChart(h, {
                          label: "Forbruk mot temperatur",
                          props: {
                            data: THREE,
                            config: CONFIG,
                            xKey: "t",
                            yKey: "kwh",
                            seriesKey: "s",
                            intro: "none",
                          },
                          view: (scatter) =>
                            scatter.root(
                              h.figure.attr("style", "--chart-plot-height:140px"),
                              scatter.points({ dataKey: "now" }),
                              model.line ? scatter.line({ dataKey: "now" }) : null
                            ),
                        })
                      ),
                    ],
                  })
                ),
            })
          ),
      })
    ),
});

describe("inside another chart's tooltip", () => {
  it("draws a Line added on the same data", async () => {
    const { host } = mountEffect((container, key) =>
      BrowserHost.mount(NestedScatterScene, {}, container, { key })
    );
    await nextFrames(2);
    // The outer chart's surface is the first tab stop past the button, and a key opens its tooltip.
    await userEvent.tab();
    await tabIntoPlot();
    const inner = () => host.querySelector('[data-slot="chart"] [data-slot="chart"]');
    await expect
      .poll(() => inner()?.querySelector('[data-slot="chart-points-path"]')?.getAttribute("d"))
      .toBe("M0 140h0M100 70h0M200 0h0");
    // The click moves no focus, so the tooltip stays open and the scatter's data stays.
    document.getElementById("add-line")?.click();
    // The Line joins THREE's points, which lie on one straight line, in x order.
    await expect
      .poll(() => inner()?.querySelector('[data-slot="chart-line"]')?.getAttribute("d"))
      .toBe("M0,140L100,70L200,0");
  });
});
