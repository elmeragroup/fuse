// RadarChart from server HTML, in Chromium and WebKit. Oracles, written by hand as React Fuse's
// polar-chart.engines.browser.test.tsx writes them: the values 1 to 4 on a [0, 4] domain rest on
// the vertices (0, −R/4), (R/2, 0), (0, 3R/4) and (−R, 0) once the entrance ends, so each vertex
// lies on the Line's stroke. The server writes no `data-drawn`, and hydration adopts every served
// node, then the entrance starts and writes it.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { afterEach, describe, expect, it } from "vitest";

import { pollFrames } from "../../fuse/test/animation-frames";
import { layerPath, radarLayer } from "../../fuse/test/chart/radar";
import { saveFailure } from "../../fuse/test/failure-capture.ts";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { RadarChart } from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";
import { serveAndHydrate } from "./hydrate";

/** The four vertices of the values 1 to 4 on a [0, 4] domain, in outer radii. */
const VERTICES = [
  [0, -0.25],
  [0.5, 0],
  [0, 0.75],
  [-1, 0],
] as const;

/** Four spokes of one series in Bokmål, over its grid and axes. */
const Page = Html.component({
  name: "RadarServerPage",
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
          RadarChart(h, {
            label: "Rom",
            props: {
              data: [
                { room: "Kjøkken", kwh: 1 },
                { room: "Stue", kwh: 2 },
                { room: "Bad", kwh: 3 },
                { room: "Kontor", kwh: 4 },
              ],
              config: { kwh: { label: "Forbruk", color: "chart-1" } },
              nameKey: "room",
              max: 4,
            },
            view: (radar) =>
              radar.root(
                h.figure,
                radar.grid(),
                radar.angleAxis(),
                radar.radiusAxis(),
                radar.area({ dataKey: "kwh" }),
                radar.line({ dataKey: "kwh" })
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

describe("RadarChart from server HTML", () => {
  it("sends the grid, the axes and the series at rest with the listbox, and no data-drawn", async () => {
    const rendered = await Effect.runPromise(render("served"));
    expect(rendered.failures).toEqual([]);
    expect(rendered.html).toContain('role="listbox"');
    expect(rendered.html).not.toContain("data-drawn");
    const served = new DOMParser().parseFromString(rendered.html, "text/html");
    expect(served.querySelectorAll('[data-slot="radar-chart-angle-label"]')).toHaveLength(4);
    expect(
      served.querySelector('[data-slot="radar-chart-line-path"][data-part="solid"]')?.getAttribute("d")
    ).not.toBe("");
  });

  it("hydrates the served series as they are, then starts the entrance and rests on each vertex", async () => {
    const { host, rebuilt, stop } = await serveAndHydrate(render, (container, state) =>
      HtmlHydrate.hydrateEffect(Page, {}, container, state)
    );
    expect(rebuilt()).toEqual([]);
    const figure = host.querySelector('[data-slot="radar-chart"]');
    await pollFrames(() => figure?.hasAttribute("data-drawn"), true);
    const line = layerPath(radarLayer(host, "radar-chart-line"), "solid");
    const onStroke = () => VERTICES.map(([x, y]) => line.isPointInStroke(new DOMPoint(x, y)));
    await pollFrames(onStroke, [true, true, true, true], 240);
    // The center lies inside the polygon, off every edge.
    expect(line.isPointInStroke(new DOMPoint(0, 0))).toBe(false);
    await stop();
  });
});
