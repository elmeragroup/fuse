// PieChart from server HTML, in Chromium and WebKit. Oracles, written by hand as React Fuse's
// polar-chart.engines.browser.test.tsx writes them: shares of 100 put slice i between 0°, 180°, 288°,
// 342° and 360°, so each slice's bisector, three quarters out, lies in its own fill once the
// entrance rests. The server writes no `data-drawn`, and hydration adopts every served node, then
// the entrance starts and writes it.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { afterEach, describe, expect, it } from "vitest";

import { pollFrames } from "../../fuse/test/animation-frames";
import { dialPoint, sectors } from "../../fuse/test/chart/pie";
import { saveFailure } from "../../fuse/test/failure-capture.ts";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { PieChart } from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";
import { serveAndHydrate } from "./hydrate";

/** Four parts of a 100 kr bill as a donut in Bokmål, with its legend. */
const Page = Html.component({
  name: "PieServerPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    LocaleProvider(h, {
      props: { locale: "nb-NO" },
      view: () =>
        h.div.attr("style", "width:320px").children(
          PieChart(h, {
            label: "Regning",
            props: {
              data: [
                { part: "strom", kr: 50 },
                { part: "nettleie", kr: 30 },
                { part: "avgifter", kr: 15 },
                { part: "fast", kr: 5 },
              ],
              config: {
                strom: { label: "Strøm", color: "chart-1" },
                nettleie: { label: "Nettleie", color: "chart-2" },
                avgifter: { label: "Avgifter", color: "chart-3" },
                fast: { label: "Fastledd", color: "chart-4" },
              },
              nameKey: "part",
              valueKey: "kr",
              innerRadius: 0.5,
            },
            view: (pie) => pie.root(h.figure, pie.pie(), pie.legend()),
          })
        ),
    }),
});

const render = (key: string) => HtmlServer.renderToHtml(Page, {}, { key });

afterEach(async ({ task }) => {
  await saveFailure(task);
  document.querySelector("#served")?.remove();
});

describe("PieChart from server HTML", () => {
  it("sends the pie with its listbox, slices and legend, and no data-drawn", async () => {
    const rendered = await Effect.runPromise(render("served"));
    expect(rendered.failures).toEqual([]);
    expect(rendered.html).toContain('role="listbox"');
    expect(rendered.html).not.toContain("data-drawn");
    // The server writes each svg attribute in its own case, as an svg in an XML document needs.
    expect(rendered.html).toContain('viewBox="');
    const served = new DOMParser().parseFromString(rendered.html, "text/html");
    expect(served.querySelectorAll('[data-slot="pie-chart-sector"]')).toHaveLength(4);
    expect(
      [...served.querySelectorAll('[data-slot="chart-legend-item"]')].map((item) => item.textContent)
    ).toEqual(["Strøm", "Nettleie", "Avgifter", "Fastledd"]);
  });

  it("hydrates the served pie as it is, then starts the entrance and rests on d3's rule", async () => {
    const { host, rebuilt, stop } = await serveAndHydrate(render, (container, state) =>
      HtmlHydrate.hydrateEffect(Page, {}, container, state)
    );
    expect(rebuilt()).toEqual([]);
    const figure = host.querySelector('[data-slot="pie-chart"]');
    await pollFrames(() => figure?.hasAttribute("data-drawn"), true);
    const owners = () =>
      [90, 234, 315, 351].map((angle) =>
        sectors(host).findIndex((path) => path.isPointInFill(dialPoint(angle, 0.75)))
      );
    await pollFrames(owners, [0, 1, 2, 3], 240);
    await stop();
  });
});
