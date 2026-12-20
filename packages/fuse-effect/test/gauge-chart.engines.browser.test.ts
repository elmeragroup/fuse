// GaugeChart from server HTML, in Chromium and WebKit. Oracles, written by hand as React Fuse's
// polar-chart.engines.browser.test.tsx writes them: 3.9 of 0 to 5 kWh is 0.78 of the 270° sweep, the
// needle at −135° + 210.6° = 75.6°, and round(40 · 0.78) = 31 lit notches. The meter's text is the
// value's spoken form, whose number each engine's Intl writes. The server writes no `data-drawn`,
// and hydration adopts every served node, then the entrance starts and writes it.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { afterEach, describe, expect, it } from "vitest";

import { pollFrames } from "../../fuse/test/animation-frames";
import { saveFailure } from "../../fuse/test/failure-capture.ts";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { GaugeChart } from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";
import { serveAndHydrate } from "./hydrate";

/** A gauge at 3.9 of 0 to 5 kWh in Bokmål with every mark. */
const Page = Html.component({
  name: "GaugeServerPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    LocaleProvider(h, {
      props: { locale: "nb-NO" },
      view: () =>
        h.div.attr("style", "width:300px").children(
          GaugeChart(h, {
            label: "Forbruk denne timen",
            props: {
              value: 3.9,
              max: 5,
              valueFormat: { preset: "energy", unit: "kWh", maximumFractionDigits: 1 },
            },
            view: (gauge) =>
              gauge.root(
                h.figure,
                gauge.zone({ from: 4, to: 5, color: "chart-sentiment-negative" }),
                gauge.progressRing(),
                gauge.sector(),
                gauge.dots(),
                gauge.track(),
                gauge.fill(),
                gauge.ruler(),
                gauge.needle(),
                gauge.center(h.div, gauge.centerValue())
              ),
          })
        ),
    }),
});

const render = (key: string) => HtmlServer.renderToHtml(Page, {}, { key });

/** The needle's turn in degrees. */
const needle = (root: ParentNode) =>
  Number(
    /rotate\((-?[\d.]+)\)/u.exec(
      root.querySelector('[data-slot="gauge-chart-needle"] [data-part="hand"]')?.getAttribute("transform") ??
        ""
    )?.[1] ?? Number.NaN
  );

afterEach(async ({ task }) => {
  await saveFailure(task);
  document.querySelector("#served")?.remove();
});

describe("GaugeChart from server HTML", () => {
  it("sends a gauge at rest with its meter, lit notches, needle and center", async () => {
    const rendered = await Effect.runPromise(render("served"));
    expect(rendered.failures).toEqual([]);
    expect(rendered.html).toContain('role="meter"');
    expect(rendered.html).toContain('aria-valuetext="3,9 kilowattimer"');
    expect(rendered.html).toContain('transform="rotate(75.6)"');
    expect(rendered.html).not.toContain("data-drawn");
    // The server writes each svg attribute in its own case, as an svg in an XML document needs.
    expect(rendered.html).toContain('viewBox="');
    const served = new DOMParser().parseFromString(rendered.html, "text/html");
    expect(
      served.querySelectorAll('[data-slot="gauge-chart-fill"] [data-slot="gauge-chart-notch"][data-lit]')
    ).toHaveLength(31);
    expect(served.querySelectorAll('[data-slot="gauge-chart-tick"][data-passed]')).toHaveLength(20);
  });

  it("hydrates the served gauge as it is, then starts the entrance", async () => {
    const { host, rebuilt, stop } = await serveAndHydrate(render, (container, state) =>
      HtmlHydrate.hydrateEffect(Page, {}, container, state)
    );
    expect(rebuilt()).toEqual([]);
    const figure = host.querySelector('[data-slot="gauge-chart"]');
    await pollFrames(() => figure?.hasAttribute("data-drawn"), true);
    // The entrance sweeps the served reading in from min and rests on it again.
    await pollFrames(() => needle(host).toFixed(6), (75.6).toFixed(6), 240);
    await stop();
  });
});
