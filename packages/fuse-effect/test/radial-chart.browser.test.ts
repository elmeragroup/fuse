// RadialChart in Chromium, over its markup and chart.css. Units under test: the polar core's mounts
// with the radial marks, and the Bar, Track, Center, Legend and Table parts. Oracles, written by
// hand as React Fuse's radial-chart.browser.test.tsx writes them: three rings splitting the band
// from 0.3 to 1, each filling its value over its maximum and never lapping, so 412 of 500 fills
// 296.64°, 168 of 200 fills 302.4°, and 233 of 180 passes its maximum and fills 360°; the browser's
// own stroke test, which the pick must agree with; the center's 813 of 880 kWh, 92 %, and the
// second ring's 168 of 200 kWh, 84 %; and the category word that names the toggles.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames, pollFrames, useFakeFrames } from "../../fuse/test/animation-frames";
import {
  activeSlice,
  centerText,
  clientPoint,
  dialPoint,
  hoverAt,
  radialSvg,
  rings,
} from "../../fuse/test/chart/pie";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { RadialChart } from "../src/chart";
import type { ChartConfig, RadialChartParts } from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";
import { mountEffect } from "./mount";
import { tabIntoPlot } from "./plot-tab";

const BUDGETS = [
  { budget: "heating", kwh: 412, limit: 500 },
  { budget: "water", kwh: 168, limit: 200 },
  { budget: "car", kwh: 233, limit: 180 },
];

/** The same budgets with heating at 250 of 500, which fills 180°. */
const HALF_HEATING = BUDGETS.map((row) => (row.budget === "heating" ? { ...row, kwh: 250 } : row));

const energy = { preset: "energy", unit: "kWh", maximumFractionDigits: 0 } as const;

const BUDGET_CONFIG = {
  heating: { label: "Varme", color: "chart-1", format: energy },
  water: { label: "Varmtvann", color: "chart-2", format: energy },
  car: { label: "Elbil", color: "chart-3", format: energy },
} as const satisfies ChartConfig;

/** The rings' center lines: three bands of 0.7 / 3 from the rim inward. */
const RADII = [1 - 0.7 / 6, 1 - 0.7 / 2, 1 - (5 * 0.7) / 6];

/** The same budgets with heating at 125 of 500, which fills 90°, so its ray ends on the right. */
const QUARTER_HEATING = BUDGETS.map((row) => (row.budget === "heating" ? { ...row, kwh: 125 } : row));

const DATA = { budgets: BUDGETS, half: HALF_HEATING, quarter: QUARTER_HEATING } as const;
const Data = Schema.Literals(["budgets", "half", "quarter"]);

const Body = Schema.Literals(["bar", "dotted", "center", "track", "toggles", "table", "tooltip", "glow"]);
type Body = typeof Body.Type;

const body = <Msg>(radial: RadialChartParts<Msg>, h: Html.H<Msg>, parts: Body) => {
  switch (parts) {
    case "bar":
      return [radial.bar()];
    case "dotted":
      return [radial.bar({ variant: "dotted" })];
    case "center":
      return [
        radial.bar(),
        radial.center(h.div, radial.centerValue(), radial.centerShare(), radial.centerMax()),
      ];
    case "track":
      return [radial.track(), radial.bar()];
    case "toggles":
      return [radial.bar(), radial.legendToggleGroup()];
    case "table":
      return [radial.bar(), radial.table()];
    case "tooltip":
      return [radial.bar(), radial.tooltip()];
    case "glow":
      return [radial.glow({ dataKey: "heating" }), radial.bar()];
  }
};

const Scene = UiSchema.TaggedEnum({ SetData: { data: Data } });

const SceneProps = Schema.Struct({
  body: Body,
  swaps: Schema.Array(Data),
  data: Data,
  /** The chart's width in CSS pixels. */
  width: Schema.Finite,
});
type SceneProps = typeof SceneProps.Type;

/** Three budget rings in a 320 px box, in Bokmål, and the buttons that change their data. */
const RadialScene = Html.component({
  name: "RadialScene",
  props: SceneProps,
  model: Schema.Struct({ data: Data }),
  message: Scene,
}).make({
  init: ({ props }) => ({ data: props.data }),
  update: { SetData: ($, { data }) => $.evolve({ data }) },
  view: (h, model) =>
    h.div.children(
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
          h.div.attr("style", `width:${String(h.props.width)}px`).children(
            RadialChart(h, {
              label: "Budsjett",
              props: {
                data: DATA[model.data],
                config: BUDGET_CONFIG,
                nameKey: "budget",
                valueKey: "kwh",
                maxKey: "limit",
                intro: "none",
              },
              view: (radial) => radial.root(h.figure, ...body(radial, h, h.props.body)),
            })
          ),
      })
    ),
});

const mountRadial = (scene: Partial<SceneProps> = {}) => {
  const props: SceneProps = { body: "bar", swaps: [], data: "budgets", width: 320, ...scene };
  const { host } = mountEffect((container, key) => BrowserHost.mount(RadialScene, props, container, { key }));
  return host;
};

/** How far a ring's dash reaches along its sweep, in degrees, its round caps included. */
const extent = (path: SVGPathElement): number => {
  const length = Number((path.getAttribute("stroke-dasharray") ?? "").split(" ")[0]);
  const start = -Number(path.getAttribute("stroke-dashoffset"));
  const cap = path.getAttribute("stroke-linecap") === "round" ? start : 0;
  return start + length + cap;
};

describe("the rings", () => {
  it("strokes each ring up to its value's angle, the third past its maximum all round, and picks the ring under the pointer", async () => {
    const host = mountRadial();
    await nextFrames(1);
    const drawn = rings(host);
    expect(drawn).toHaveLength(3);
    // Each ring holds the middle of its value on its center line, and no other ring does.
    [148, 151, 180].forEach((angle, index) => {
      const point = dialPoint(angle, RADII[index] ?? 0);
      expect(drawn.map((path) => path.isPointInStroke(point))).toEqual(
        drawn.map((_, other) => other === index)
      );
    });
    // Each ring's dash ends where its value does: 296.64°, 302.4° and the whole 360°.
    expect(drawn.map((path) => Math.round(extent(path) * 100) / 100)).toEqual([296.64, 302.4, 360]);
    // The ring group states data-over-max, which the stylesheet and consumers read.
    expect(
      [...host.querySelectorAll("[data-chart-ring]:not([data-chart-ring-track])")].map((ring) =>
        ring.hasAttribute("data-over-max")
      )
    ).toEqual([false, false, true]);
    const svg = radialSvg(host);
    let checked = 0;
    for (let row = 0; row < 13; row += 1) {
      for (let column = 0; column < 13; column += 1) {
        const point = new DOMPoint(
          Math.round((-0.96 + (column * 1.92) / 12) * 1e6) / 1e6,
          Math.round((-0.96 + (row * 1.92) / 12) * 1e6) / 1e6
        );
        const owner = drawn.findIndex((path) => path.isPointInStroke(point));
        if (owner === -1) continue;
        await hoverAt(...clientPoint(svg, point.x, point.y));
        await pollFrames(() => activeSlice(host), owner);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(20);
  });

  it("fills a dotted ring through its mask, and draws each ring's track all round behind it", async () => {
    const dotted = mountRadial({ body: "dotted" });
    await nextFrames(1);
    // The mask's path carries the dash in a dotted ring, and it fills whole dots of 9°: round(40 ·
    // 0.824) = 33 dots reach 297°, round(40 · 0.84) = 34 reach 306°, and the third fills all 40.
    const mask = [
      ...dotted.querySelectorAll<SVGPathElement>('[data-slot="radial-chart-ring"][data-part="mask"]'),
    ];
    expect(mask.map((path) => Math.round(extent(path) * 100) / 100)).toEqual([297, 306, 360]);
    const tracked = mountRadial({ body: "track" });
    await nextFrames(1);
    const tracks = [...tracked.querySelectorAll<SVGPathElement>("[data-chart-ring-track]")];
    expect(tracks.map((path) => Math.round(extent(path)))).toEqual([360, 360, 360]);
  });

  it("morphs a ring to its new value from where it shows", async () => {
    useFakeFrames();
    const host = mountRadial({ swaps: ["half"] });
    await vi.advanceTimersByTimeAsync(16);
    const heating = () => {
      const ring = rings(host)[0];
      if (ring === undefined) throw new Error("no heating ring");
      return extent(ring);
    };
    expect(Math.round(heating() * 100) / 100).toBe(296.64);
    document.querySelector<HTMLButtonElement>("#data-half")?.click();
    await vi.advanceTimersByTimeAsync(16 * 4);
    // Four frames into the 480 ms update the ring is mid-tween, well clear of both ends.
    const mid = heating();
    expect(mid).toBeLessThan(280);
    expect(mid).toBeGreaterThan(200);
    await vi.advanceTimersByTimeAsync(16 * 60);
    expect(Math.round(heating() * 100) / 100).toBe(180);
  });
});

describe("the glow", () => {
  it("paints its ring's dash in every frame of a morph", async () => {
    useFakeFrames();
    const host = mountRadial({ body: "glow", swaps: ["half"] });
    await vi.advanceTimersByTimeAsync(16);
    const glow = host.querySelector<SVGPathElement>('[data-slot="pie-chart-glow"]');
    const heating = () => {
      const ring = rings(host)[0];
      if (ring === undefined || glow === null) throw new Error("no heating ring or glow");
      return [extent(ring), extent(glow)];
    };
    document.querySelector<HTMLButtonElement>("#data-half")?.click();
    for (let frame = 0; frame < 4; frame += 1) {
      await vi.advanceTimersByTimeAsync(16);
      const [ring, halo] = heating();
      expect(halo).toBeCloseTo(ring ?? Number.NaN, 6);
    }
    // Four frames into the 480 ms update the ring is mid-tween, well clear of both ends.
    expect(heating()[0]).toBeGreaterThan(200);
    await vi.advanceTimersByTimeAsync(16 * 60);
    expect(heating().map((value) => Math.round(value * 100) / 100)).toEqual([180, 180]);
  });
});

describe("the radial center", () => {
  it("prints the sum of the values over the sum of the maxima, then the active ring's own", async () => {
    const host = mountRadial({ body: "center" });
    expect(centerText(host, "pie-chart-center-value")).toBe("813 kWh");
    expect(centerText(host, "pie-chart-center-share")).toBe("92 %");
    expect(centerText(host, "pie-chart-center-max")).toBe("880 kWh");
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowDown}");
    await pollFrames(() => centerText(host, "pie-chart-center-value"), "168 kWh");
    expect(centerText(host, "pie-chart-center-share")).toBe("84 %");
    expect(centerText(host, "pie-chart-center-max")).toBe("200 kWh");
  });
});

describe("the radial readouts", () => {
  it("names its toggles with the category word", () => {
    mountRadial({ body: "toggles" });
    expect(page.getByRole("group", { name: "Kategorier" }).elements()).toHaveLength(1);
    expect(
      page
        .getByRole("button")
        .elements()
        .map((button) => button.textContent)
    ).toEqual(["Varme", "Varmtvann", "Elbil"]);
  });

  it("lists every ring with its value and its maximum, the shared unit in the headers", () => {
    mountRadial({ body: "table" });
    const table = page.getByRole("table").element();
    // Each cell prints its text beside a hidden spoken twin, so the printed text is read.
    const printed = (cell: Element) =>
      cell.querySelector('[aria-hidden="true"]')?.textContent ?? cell.textContent;
    expect([...table.querySelectorAll("thead th")].map(printed)).toEqual([
      "Kategori",
      "Verdi (kWh)",
      "Maksimum (kWh)",
    ]);
    expect([...table.querySelectorAll("tbody tr")].map((row) => [...row.children].map(printed))).toEqual([
      ["Varme", "412", "500"],
      ["Varmtvann", "168", "200"],
      ["Elbil", "233", "180"],
    ]);
  });
});

describe("the radial chart's tooltip", () => {
  it("keeps the side lane it opened in when the next ring's value ends on the dial's other half", async () => {
    await page.viewport(1024, 768);
    onTestFinished(() => page.viewport(414, 896));
    const host = mountRadial({ body: "tooltip", data: "quarter", width: 800 });
    await nextFrames(1);
    // The popup is aria-hidden, so its slot is the only locator.
    const popup = () => document.querySelector<HTMLElement>('[data-slot="chart-tooltip"]');
    const side = () => popup()?.parentElement?.getAttribute("data-side") ?? null;
    const label = () => popup()?.querySelector('[data-slot="chart-tooltip-label"]')?.textContent ?? null;
    const svg = radialSvg(host);
    // Varme fills 125 of 500, so its ray ends at 90°, and its popup opens to the right.
    const [outer = 0, middle = 0] = RADII;
    const first = dialPoint(45, outer);
    await hoverAt(...clientPoint(svg, first.x, first.y));
    await pollFrames(label, "Varme");
    // The popup takes its lane once a measure sees it laid out, before it shows.
    const shown = () => {
      const node = popup();
      return node !== null && getComputedStyle(node).opacity === "1";
    };
    await pollFrames(shown, true);
    expect(side()).toBe("right");
    // Varmtvann's ray ends at 302.4°, deep in the left half, and the popup stays on the right.
    const next = dialPoint(150, middle);
    await hoverAt(...clientPoint(svg, next.x, next.y));
    await pollFrames(label, "Varmtvann");
    expect(side()).toBe("right");
  });
});
