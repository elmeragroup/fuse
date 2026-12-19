// RadialChart from server HTML, in Chromium and WebKit. Oracles, written by hand as React Fuse's
// polar-chart.engines.browser.test.tsx writes them: 412 of 500 fills 296.64° of the outer ring and
// 168 of 200 fills 302.4° of the middle one, so the middle of each value lies on its own ring's
// stroke once the entrance rests. The server writes no `data-drawn`, and hydration adopts every
// served node, then the entrance starts and writes it.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { afterEach, describe, expect, it } from "vitest";

import { pollFrames } from "../../fuse/test/animation-frames";
import { dialPoint, rings } from "../../fuse/test/chart/pie";
import { saveFailure } from "../../fuse/test/failure-capture.ts";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { RadialChart } from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";
import { serveAndHydrate } from "./hydrate";

/** The rings' center lines: two bands of 0.7 / 2 from the rim inward. */
const RADII = [1 - 0.7 / 4, 1 - (3 * 0.7) / 4];

/** Two budget rings in Bokmål, with their tracks. */
const Page = Html.component({
  name: "RadialServerPage",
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
          RadialChart(h, {
            label: "Budsjett",
            props: {
              data: [
                { budget: "heating", kwh: 412, limit: 500 },
                { budget: "water", kwh: 168, limit: 200 },
              ],
              config: {
                heating: { label: "Varme", color: "chart-1" },
                water: { label: "Varmtvann", color: "chart-2" },
              },
              nameKey: "budget",
              valueKey: "kwh",
              maxKey: "limit",
            },
            view: (radial) => radial.root(h.figure, radial.track(), radial.bar()),
          })
        ),
    }),
});

const render = (key: string) => HtmlServer.renderToHtml(Page, {}, { key });

afterEach(async ({ task }) => {
  await saveFailure(task);
  document.querySelector("#served")?.remove();
});

describe("RadialChart from server HTML", () => {
  it("sends the rings and their tracks with the listbox, and no data-drawn", async () => {
    const rendered = await Effect.runPromise(render("served"));
    expect(rendered.failures).toEqual([]);
    expect(rendered.html).toContain('role="listbox"');
    expect(rendered.html).not.toContain("data-drawn");
    const served = new DOMParser().parseFromString(rendered.html, "text/html");
    expect(served.querySelectorAll('[data-slot="radial-chart-ring"]')).toHaveLength(2);
    expect(served.querySelectorAll("[data-chart-ring-track]")).toHaveLength(2);
  });

  it("hydrates the served rings as they are, then starts the entrance and rests on each value", async () => {
    const { host, rebuilt, stop } = await serveAndHydrate(render, (container, state) =>
      HtmlHydrate.hydrateEffect(Page, {}, container, state)
    );
    expect(rebuilt()).toEqual([]);
    const figure = host.querySelector('[data-slot="radial-chart"]');
    await pollFrames(() => figure?.hasAttribute("data-drawn"), true);
    const owners = () =>
      [148, 151].map((angle, index) =>
        rings(host).findIndex((path) => path.isPointInStroke(dialPoint(angle, RADII[index] ?? 0)))
      );
    await pollFrames(owners, [0, 1], 240);
    await stop();
  });
});
