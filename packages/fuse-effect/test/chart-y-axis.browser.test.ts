// A yAxis whose own format prints coarser steps than its series, as React Fuse's
// chart-y-axis.browser.test.tsx and live-line-chart.browser.test.tsx test it. Units under test:
// LineChart, BarChart and LiveLineChart with their yAxis parts. Oracles: whole øre and tenths written by hand,
// from one whole step past the neighbours of a flat −0.5 øre in a cartesian chart and two whole steps
// either side of it in a live one, and, for an axis no coarser than its series, the same chart drawn
// with no axis format, whose domain no axis moves.
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it, onTestFinished } from "vitest";

import { bars } from "../../fuse/test/chart/marks";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { BarChart, LineChart, LiveLineChart } from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";
import { mountEffect } from "./mount";

/** A price in øre with one fraction digit, the unit-price preset's own. */
const ORE = { preset: "unit-price", currency: "NOK", minor: true, vat: "included" } as const;
/** The same price in whole øre. */
const WHOLE_ORE = { ...ORE, maximumFractionDigits: 0 } as const;
/** Øre to two fraction digits, finer than the series. */
const HUNDREDTHS = { ...ORE, maximumFractionDigits: 2 } as const;
const FLAT = Array.from({ length: 4 }, (_, index) => ({ name: `R${String(index)}`, price: -0.5 }));
const PRICES = [0.42, 0.47, 0.44].map((price, index) => ({ name: `R${String(index)}`, price }));
const CONFIG = { price: { label: "Pris", color: "chart-1", format: ORE } } as const;
/** The labels print the unit after a no-break space. */
const ore = (value: string) => `${value}\u00a0øre/kWh`;

/** Values in whole numbers. */
const WHOLE = { maximumFractionDigits: 0 } as const;
/** Values in tenths, with the tenth always written. */
const TENTHS = { minimumFractionDigits: 1, maximumFractionDigits: 1 } as const;

const Scene = Schema.Literals(["root", "panel", "plain", "finer", "live", "two", "tenths"]);

const Fixture = Html.component({
  name: "YAxisFixture",
  props: Schema.Struct({ scene: Scene }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const { scene } = h.props;
    const figure = h.figure.style({ width: "400px", height: "240px" });
    const chart = () => {
      switch (scene) {
        case "root":
          return LineChart(h, {
            label: "Pris",
            props: { data: FLAT, config: CONFIG, xKey: "name", selectedKey: null, yBaseline: "none" },
            view: (parts) =>
              parts.root(
                figure,
                parts.grid(),
                parts.yAxis({ format: WHOLE_ORE }),
                parts.line({ dataKey: "price" })
              ),
          });
        case "panel":
          return LineChart(h, {
            label: "Pris",
            props: {
              data: FLAT,
              config: CONFIG,
              xKey: "name",
              selectedKey: null,
              panels: [{ key: "price", series: ["price"], yBaseline: "none" }],
            },
            view: (parts) =>
              parts.root(
                figure,
                parts.panel("price", h.div, (panel) => [
                  panel.yAxis({ format: WHOLE_ORE }),
                  panel.line({ dataKey: "price" }),
                ])
              ),
          });
        case "plain":
        case "finer":
          return BarChart(h, {
            label: "Pris",
            props: { data: PRICES, config: CONFIG, xKey: "name", selectedKey: null, intro: "none" },
            view: (parts) =>
              parts.root(
                figure,
                parts.yAxis(scene === "finer" ? { format: HUNDREDTHS } : {}),
                parts.bar({ dataKey: "price" })
              ),
          });
        case "live":
          return LiveLineChart(h, {
            label: "Pris",
            props: {
              data: [{ time: Date.now() - 2_000, value: -0.5 }],
              label: "Pris",
              valueFormat: ORE,
              paused: true,
              windowMs: 30_000,
            },
            view: (live) =>
              live.root(
                h.figure.attr("style", "--chart-plot-height:124px"),
                live.yAxis({ format: WHOLE_ORE })
              ),
          });
        case "two":
        case "tenths":
          // A whole-number axis at the start, in scene "two" alone, and Root's tenths at the end.
          return LiveLineChart(h, {
            label: "Pris",
            props: {
              data: [{ time: Date.now() - 2_000, value: 0.2 }],
              label: "Pris",
              valueFormat: TENTHS,
              paused: true,
              windowMs: 30_000,
            },
            view: (live) =>
              live.root(
                h.figure.attr("style", "--chart-plot-height:124px"),
                scene === "two" ? live.yAxis({ format: WHOLE }) : null,
                live.yAxis({ side: "end" })
              ),
          });
      }
    };
    return LocaleProvider(h, {
      props: { locale: "nb-NO", timeZone: "Europe/Oslo" },
      view: () => h.div.attr("style", "width:400px").children(chart()),
    });
  },
});

const mount = (scene: typeof Scene.Type): HTMLElement => {
  const scope = document.createElement("div");
  stampTheme(scope, fkasPrivate);
  document.body.append(scope);
  onTestFinished(() => scope.remove());
  mountEffect((container, key) => BrowserHost.mount(Fixture, { scene }, container, { key }), scope);
  return scope;
};

/**
 * Mounts a live chart with a whole-number axis beside Root's tenths axis. `drop` rerenders it with
 * the tenths axis alone.
 */
const mountTwoAxes = () => {
  const scope = document.createElement("div");
  stampTheme(scope, fkasPrivate);
  document.body.append(scope);
  onTestFinished(() => scope.remove());
  let rescene: ((scene: typeof Scene.Type) => void) | undefined;
  mountEffect(
    (container, key) =>
      Layer.effectDiscard(
        BrowserHost.mountEffect(Fixture, { scene: "two" }, container, { key }).pipe(
          Effect.map((root) => {
            rescene = (scene) => root.setProps({ scene });
          })
        )
      ),
    scope
  );
  return {
    host: scope,
    drop: (): void => {
      if (rescene === undefined) throw new Error("Expected the chart to be mounted");
      rescene("tenths");
    },
  };
};

/** Each value axis's staying labels, in document order. */
const axisLabels = (host: HTMLElement) =>
  [...host.querySelectorAll('[data-slot="chart-y-axis"]')].map((axis) =>
    [...axis.querySelectorAll('[data-slot="chart-y-tick"]:not([data-leaving])')].map(
      (tick) => tick.textContent
    )
  );

/** The staying value labels whose text reaches past either side of their axis's column. */
const clippedLabels = (host: HTMLElement) =>
  [...host.querySelectorAll('[data-slot="chart-y-axis"]')].flatMap((axis) => {
    const column = axis.getBoundingClientRect();
    return [...axis.querySelectorAll('[data-slot="chart-y-tick"]:not([data-leaving])')].flatMap((tick) => {
      const range = document.createRange();
      range.selectNodeContents(tick);
      const text = range.getBoundingClientRect();
      return text.left < column.left - 0.5 || text.right > column.right + 0.5 ? [tick.textContent] : [];
    });
  });

/** A live axis's hidden sizer labels. */
const axisSizer = (host: HTMLElement) =>
  [...host.querySelectorAll('[data-slot="chart-y-axis"] [data-slot="chart-axis-sizer"] > *')].map(
    (label) => label.textContent
  );

/** The labels of the value ticks still in the axis's list, as a live axis marks one leaving. */
const labelsOf = (host: HTMLElement) =>
  [...host.querySelectorAll('[data-slot="chart-y-tick"]:not([data-leaving])')].map(
    (tick) => tick.textContent
  );

describe("yAxis coarser than its series", () => {
  it.each(["root", "panel"] as const)(
    "leaves whole øre either side of a flat −0.5 øre line in the %s layout",
    async (scene) => {
      const host = mount(scene);
      await expect.poll(() => labelsOf(host)).toEqual(["−2", "−1", "0", "1"].map(ore));
    }
  );

  it("labels whole øre around a flat −0.5 øre when the live axis prints whole øre", async () => {
    // Root's tenths of an øre alone leave no whole øre in the domain. Two whole steps either side
    // widen it to −2.5 to 1.5, where −2 and 1 sit in the 16 px fades of the 124 px plot.
    const host = mount("live");
    await expect.poll(() => labelsOf(host).toSorted()).toEqual(["0", "−1"].map(ore));
  });

  it("sizes a tenths axis beside a whole-number axis from the labels the widened domain draws", async () => {
    // A flat 0.2 with a whole-number axis widens the domain by two whole steps, to −1.8 to 2.2, so
    // the tenths axis draws −1,0 to 1,0 and 2,0 rests in the fade. Its column fits −1,0.
    const { host } = mountTwoAxes();
    await expect
      .poll(() => axisLabels(host))
      .toEqual([
        ["−1", "0", "1"],
        ["−1,0", "0,0", "1,0"],
      ]);
    expect(clippedLabels(host)).toEqual([]);
  });

  it("returns a tenths axis to its own steps when the whole-number axis beside it unmounts", async () => {
    // Alone, the tenths axis widens a flat 0.2 by two tenths either side, to 0 to 0.4, whose ends
    // rest in the fades.
    const { host, drop } = mountTwoAxes();
    await expect
      .poll(() => axisLabels(host))
      .toEqual([
        ["−1", "0", "1"],
        ["−1,0", "0,0", "1,0"],
      ]);
    drop();
    await expect.poll(() => axisLabels(host)).toEqual([["0,1", "0,2", "0,3"]]);
    // The sizer keeps the widest label it printed, −1,0, so the column holds its width.
    await expect.poll(() => axisSizer(host)).toEqual(["0,0", "0,1", "0,2", "0,3", "0,4", "−1,0"]);
  });

  it("keeps the ticks and bars of an axis no coarser than its series", async () => {
    const plain = mount("plain");
    const finer = mount("finer");
    await expect.poll(() => bars(plain)).toHaveLength(PRICES.length);
    await expect.poll(() => bars(finer)).toHaveLength(PRICES.length);
    expect(labelsOf(plain)).toEqual(["0", "0,1", "0,2", "0,3", "0,4", "0,5"].map(ore));
    expect(labelsOf(finer)).toHaveLength(6);
    const heights = (host: HTMLElement) => bars(host).map((bar) => bar.getBoundingClientRect().height);
    expect(heights(finer)).toEqual(heights(plain));
  });
});
