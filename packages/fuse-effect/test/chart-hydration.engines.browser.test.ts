// The cartesian chart's entrance from server HTML, in Chromium and WebKit. Oracles: React Fuse's
// entrance rules in `fuse-core/src/dom/chart/chart-entrance.ts` and `chart.css`: the server writes no
// `data-entrance` and no marks, the plot holding its loader until measured; a hydrated chart out of
// view waits with `data-entrance="waiting"`; coming into view it writes `"played"` once and drops it
// when the wipe ends, and it never waits or plays again.
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { describe, expect, it } from "vitest";

import { nextFrames } from "../../fuse/test/animation-frames";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { LineChart } from "../src/chart";
import type { ChartConfig } from "../src/chart";
import { serveAndHydrate } from "./hydrate";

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

    const entrances: (string | null)[] = [];
    const observer = new MutationObserver(() =>
      entrances.push(figure?.getAttribute("data-entrance") ?? null)
    );
    if (figure !== null) observer.observe(figure, { attributes: true, attributeFilter: ["data-entrance"] });
    figure?.scrollIntoView();
    await expect.poll(() => entrances, { timeout: 3000 }).toEqual(["played", null]);
    // The line drew once the plot was measured.
    expect(host.querySelector('[data-slot="chart-line"][data-part="solid"]')?.getAttribute("d")).not.toBe("");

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
