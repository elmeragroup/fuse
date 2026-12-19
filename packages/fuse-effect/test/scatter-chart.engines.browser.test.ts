// ScatterChart from server HTML, in Chromium and WebKit. Oracles, written by hand as React Fuse's
// scatter-chart.browser.test.tsx works them out: on a 200 by 140 px plot over x [−2, 18] and
// y [20 000, 160 000], now(−2, 20 000) sits at (0, 140) and now(2, 90 000) at (40, 70). The server
// sends the figure, the listbox and the series' layers with no path, as React Fuse's server does,
// and hydration adopts the served figure, listbox and layers before the runtime draws the path.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { afterEach, describe, expect, it } from "vitest";

import { saveFailure } from "../../fuse/test/failure-capture.ts";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { ScatterChart } from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";
import { serveAndHydrate } from "./hydrate";

/** Two series in Bokmål, with no axes, so the plot is the whole 200 by 140 px frame. */
const Page = Html.component({
  name: "ScatterServerPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    LocaleProvider(h, {
      props: { locale: "nb-NO" },
      view: () =>
        h.div.attr("style", "width:200px").children(
          ScatterChart(h, {
            label: "Forbruk mot temperatur",
            props: {
              data: [
                { t: -2, kwh: 20_000, s: "now" },
                { t: 2, kwh: 90_000, s: "now" },
                { t: 18, kwh: 160_000, s: "normal" },
              ],
              config: {
                now: { label: "Forbruk 2026", color: "chart-1" },
                normal: { label: "Normalforbruk", color: "chart-2" },
              },
              xKey: "t",
              yKey: "kwh",
              seriesKey: "s",
            },
            view: (scatter) =>
              scatter.root(
                h.figure.attr("style", "--chart-plot-height:140px"),
                scatter.points({ dataKey: "now" }),
                scatter.points({ dataKey: "normal" })
              ),
          })
        ),
    }),
});

const render = (key: string) => HtmlServer.renderToHtml(Page, {}, { key });

afterEach(async ({ task }) => {
  await saveFailure(task);
  document.querySelector("#served")?.remove();
});

describe("ScatterChart from server HTML", () => {
  it("sends the figure, the listbox and the series' layers, with no path before the browser measures", async () => {
    const rendered = await Effect.runPromise(render("served"));
    expect(rendered.failures).toEqual([]);
    const served = new DOMParser().parseFromString(rendered.html, "text/html");
    expect(served.querySelector("figure")?.getAttribute("aria-label")).toBe("Forbruk mot temperatur");
    expect(served.querySelector('[role="listbox"] [role="option"]')).not.toBeNull();
    // The marks are aria-hidden plot output, so their slots are the only locators.
    expect(served.querySelectorAll('[data-slot="chart-points"]')).toHaveLength(2);
    expect(served.querySelector('[data-slot="chart-points-path"]')).toBeNull();
  });

  it("hydrates the served nodes as they are, then draws each series' points at the measured plot", async () => {
    const { host, rebuilt, stop } = await serveAndHydrate(render, (container, state) =>
      HtmlHydrate.hydrateEffect(Page, {}, container, state)
    );
    // The first measure drops the plot's loader and adds the paths, and every served part stays.
    expect(
      rebuilt().some((element) =>
        element.matches('[data-slot="chart"], [data-slot="chart-points"], [role="listbox"], [role="option"]')
      )
    ).toBe(false);
    await expect
      .poll(() =>
        [...host.querySelectorAll('[data-slot="chart-points-path"]')].map((path) => path.getAttribute("d"))
      )
      .toEqual(["M0 140h0M40 70h0", "M200 0h0"]);
    await stop();
  });
});
