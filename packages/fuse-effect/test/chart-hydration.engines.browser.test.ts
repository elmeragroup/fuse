// The cartesian chart from server HTML, in Chromium and WebKit. Oracles: React Fuse's entrance rules
// in `fuse-core/src/dom/chart/chart-entrance.ts` and `chart.css`: the server writes no
// `data-entrance` and no marks, the plot holding its loader until measured; a hydrated chart out of
// view waits with `data-entrance="waiting"`; coming into view it writes `"played"` once and drops it
// when the wipe ends, and it never waits or plays again. React Fuse's tab stop rule: the hydrated
// plot's option takes Tab once the plot is measured, before the entrance plays. And
// `ValueGlowFilter`'s markup: a series a threshold paints glows inside a Glow through an SVG filter
// whose blur's deviation is PATH_GLOW's 9.5 px, which `chart.css` applies through `--_glow`. The
// server draws no mark before the plot is measured, so the hydrated chart builds the filter; Effect
// UI knows no `fe*` tag by name, so the case holds the primitives it builds to the SVG DOM,
// case-sensitive attributes included, in each engine. A Background draws on the server, so its
// pattern, mask and `feGaussianBlur` reach the engine as HTML text: React Fuse's `Chart.Background`
// blurs its fade mask by 25 px in user space, which the hydrated chart keeps without building the
// layer again.
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames } from "../../fuse/test/animation-frames";
import { clickHeld } from "../../fuse/test/clock-neutral-input";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { LineChart } from "../src/chart";
import type { ChartConfig } from "../src/chart";
import { serveAndHydrate } from "./hydrate";
import { tabIntoPlot } from "./plot-tab";

const CONFIG = { a: { label: "A", color: "chart-1" } } as const satisfies ChartConfig;

const DATA = [1, 3, 3, 2].map((a, index) => ({ name: `k${String(index + 1)}`, a }));

/** A line chart below the fold, under a spacer taller than the viewport. */
const Page = Html.component({
  name: "ChartHydrationPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      h.div.attr("id", "spacer").style({ height: "3000px" }),
      LineChart(h, {
        label: "Energy",
        props: {
          data: DATA,
          config: CONFIG,
          xKey: "name",
          selectedKey: null,
          intro: "left",
          locale: "en-US",
        },
        view: (chart) =>
          chart.root(h.figure.style({ width: "400px", height: "240px" }), chart.line({ dataKey: "a" })),
      })
    ),
});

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

/** A line a threshold paints, inside a Glow. */
const GlowPage = Html.component({
  name: "ChartGlowPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    LineChart(h, {
      label: "Energy",
      props: {
        data: DATA,
        config: THRESHOLD,
        xKey: "name",
        selectedKey: null,
        intro: "none",
        locale: "en-US",
      },
      view: (chart) =>
        chart.root(
          h.figure.style({ width: "400px", height: "240px" }),
          chart.glow().children(chart.line({ dataKey: "a" }))
        ),
    }),
});

describe("the chart's glow from server HTML", () => {
  it("glows a hydrated threshold line through an SVG blur of 9.5 px", async () => {
    const { host, rebuilt, stop } = await serveAndHydrate(
      (key) => HtmlServer.renderToHtml(GlowPage, {}, { key }),
      (container, state) => HtmlHydrate.hydrateEffect(GlowPage, {}, container, state)
    );
    expect(rebuilt().some((element) => element.matches('[data-slot="chart"]'))).toBe(false);
    const blur = () => host.querySelector('[data-slot="chart-line-series"] filter feGaussianBlur');
    await expect.poll(() => blur() !== null).toBe(true);
    const node = blur();
    expect(node instanceof SVGFEGaussianBlurElement).toBe(true);
    if (!(node instanceof SVGFEGaussianBlurElement)) throw new Error("no SVG blur");
    expect(node.stdDeviationX.baseVal).toBe(9.5);
    expect(node.parentElement instanceof SVGFilterElement).toBe(true);
    const series = host.querySelector('[data-slot="chart-line-series"]');
    expect(series?.getAttribute("data-paint")).toBe("value");
    const id = node.parentElement?.id ?? "";
    // The mark group glows through the series' own filter.
    const glowing = series?.querySelector(":scope > g");
    expect(glowing === null || glowing === undefined ? "" : getComputedStyle(glowing).filter).toContain(
      `#${id}`
    );
    await stop();
  });
});

/** A line over a Background, which the server draws in full. */
const BackgroundPage = Html.component({
  name: "ChartBackgroundPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    LineChart(h, {
      label: "Energy",
      props: { data: DATA, config: CONFIG, xKey: "name", selectedKey: null, intro: "none", locale: "en-US" },
      view: (chart) =>
        chart.root(
          h.figure.style({ width: "400px", height: "240px" }),
          chart.background({ variant: "grid" }),
          chart.line({ dataKey: "a" })
        ),
    }),
});

describe("the chart's background from server HTML", () => {
  it("parses the served pattern, mask and blur as SVG and keeps them through hydration", async () => {
    const { host, html, rebuilt, stop } = await serveAndHydrate(
      (key) => HtmlServer.renderToHtml(BackgroundPage, {}, { key }),
      (container, state) => HtmlHydrate.hydrateEffect(BackgroundPage, {}, container, state)
    );
    // The server writes the layer, its blur included.
    const served = new DOMParser().parseFromString(html, "text/html");
    expect(served.querySelector('[data-slot="chart-background"] filter > *')?.localName).toBe(
      "feGaussianBlur"
    );
    const layer = host.querySelector('[data-slot="chart-background"]');
    expect(rebuilt().some((element) => element.matches('[data-slot="chart-background"]'))).toBe(false);
    const blur = layer?.querySelector("filter > *");
    expect(blur instanceof SVGFEGaussianBlurElement).toBe(true);
    if (!(blur instanceof SVGFEGaussianBlurElement)) throw new Error("no SVG blur");
    expect(blur.stdDeviationX.baseVal).toBe(25);
    const pattern = layer?.querySelector("pattern");
    expect(pattern instanceof SVGPatternElement).toBe(true);
    if (!(pattern instanceof SVGPatternElement)) throw new Error("no SVG pattern");
    expect(pattern.patternUnits.baseVal).toBe(SVGUnitTypes.SVG_UNIT_TYPE_USERSPACEONUSE);
    expect(pattern.width.baseVal.value).toBe(24);
    const mask = layer?.querySelector("mask");
    expect(mask instanceof SVGMaskElement && mask.maskUnits.baseVal).toBe(
      SVGUnitTypes.SVG_UNIT_TYPE_USERSPACEONUSE
    );
    await nextFrames(2);
    // After hydration the same nodes stand, and the fill still names the served pattern.
    expect(layer?.querySelector("filter > *")).toBe(blur);
    expect(layer?.querySelector(":scope > rect")?.getAttribute("fill")).toBe(`url(#${pattern.id})`);
    await stop();
  });
});

describe("the chart's entrance from server HTML", () => {
  it("waits out of view after hydration, then plays once in view", async () => {
    const { host, html, rebuilt, stop } = await serveAndHydrate(
      (key) => HtmlServer.renderToHtml(Page, {}, { key }),
      (container, state) => HtmlHydrate.hydrateEffect(Page, {}, container, state)
    );
    // The server draws the figure and the plot's loader, and no entrance and no mark.
    const served = new DOMParser().parseFromString(html, "text/html");
    expect(served.querySelector('[data-slot="chart"]')?.hasAttribute("data-entrance")).toBe(false);
    expect(served.querySelector('[data-slot="chart-line"]')).toBeNull();
    expect(served.querySelector('[data-slot="chart-plot"]')?.children.length).toBeGreaterThan(0);

    const figure = host.querySelector<HTMLElement>('[data-slot="chart"]');
    // Hydration adopts the server's figure.
    expect(rebuilt().some((element) => element.matches('[data-slot="chart"]'))).toBe(false);
    await expect.poll(() => figure?.getAttribute("data-entrance")).toBe("waiting");
    // The measured plot's option takes Tab while the entrance still waits out of view.
    await expect.poll(() => host.querySelectorAll('[role="option"][tabindex="0"]').length).toBe(1);

    const entrances: (string | null)[] = [];
    const observer = new MutationObserver(() =>
      entrances.push(figure?.getAttribute("data-entrance") ?? null)
    );
    if (figure !== null) observer.observe(figure, { attributes: true, attributeFilter: ["data-entrance"] });
    figure?.scrollIntoView();
    await expect.poll(() => entrances, { timeout: 3000 }).toEqual(["played", null]);
    // The line drew once the plot was measured.
    expect(
      host.querySelector('[data-slot="chart-line"][data-part="solid"]')?.getAttribute("d") ?? ""
    ).not.toBe("");

    // Scrolled away and back, the chart neither waits nor plays again.
    document.querySelector("#spacer")?.scrollIntoView();
    // An intersection observer reports within the frames after a scroll.
    await nextFrames(10);
    figure?.scrollIntoView();
    await nextFrames(10);
    observer.disconnect();
    expect(entrances).toEqual(["played", null]);
    await stop();
  });
});

it("keeps the plot unfocusable and its keyboard instructions silent until measurement", async () => {
  const instructions = /Use the left and right arrows/u;
  let served: { focused: boolean; advertised: boolean; text: string; listboxes: number } | undefined;
  const { host, stop } = await serveAndHydrate(
    (key) => HtmlServer.renderToHtml(GlowPage, {}, { key }),
    (container, state) => HtmlHydrate.hydrateEffect(GlowPage, {}, container, state),
    async (container) => {
      const point = container.querySelector('[role="option"]');
      if (point === null) return;
      await clickHeld(point);
      served = {
        focused: document.activeElement === point,
        advertised: instructions.test(container.innerText),
        text: container.textContent,
        listboxes: page.getByRole("listbox").elements().length,
      };
    }
  );
  expect(served).toMatchObject({ focused: false, advertised: false, listboxes: 0 });
  host.tabIndex = -1;
  host.focus();
  await tabIntoPlot();
  expect(document.activeElement?.getAttribute("aria-label")).toBe("k1: A 1");
  await expect.element(page.getByRole("listbox", { name: "Energy, data points" })).toBeInTheDocument();
  await expect
    .element(page.getByRole("option", { name: "k1: A 1" }))
    .toHaveAccessibleDescription(instructions);
  expect(served?.text).toBe(host.textContent);
  await userEvent.keyboard("{ArrowRight}");
  await expect.poll(() => document.activeElement?.getAttribute("aria-label")).toBe("k2: A 3");
  await stop();
});
