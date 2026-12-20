// LiveLineChart from server HTML, in Chromium and WebKit. Oracles, written by hand as React Fuse's
// live-line-chart.browser.test.tsx works them out: on a 300 by 124 px plot whose paused 30 s window
// ends at the latest of three readings, 0, 50 and 100 ten seconds apart, the readings sit at 100,
// 200 and 300 px across, and the domain [−12, 112] puts a value v at 112 − v px from the top. The
// server sends the figure, the listbox and the line's layer with no path, and the badge's sizer with
// the latest value, as React Fuse's server does, and hydration adopts them before the runtime draws.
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
import { LiveLineChart } from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";
import { serveAndHydrate } from "./hydrate";

/** 14:00:00 in Oslo on 16 October 2026. */
const NOON = Date.UTC(2026, 9, 16, 12);

/**
 * A paused chart in Bokmål and Oslo's zone, with no axes. Without the badge, whose column takes the
 * plot's right edge, the plot is the whole frame.
 */
const Page = Html.component({
  name: "LiveLineServerPage",
  props: Schema.Struct({ badge: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    LocaleProvider(h, {
      props: { locale: "nb-NO", timeZone: "Europe/Oslo" },
      view: () =>
        h.div.attr("style", "width:300px").children(
          LiveLineChart(h, {
            label: "Spotpris nå",
            props: {
              data: [
                { time: NOON, value: 0 },
                { time: NOON + 10_000, value: 50 },
                { time: NOON + 20_000, value: 100 },
              ],
              label: "Pris",
              valueFormat: { maximumFractionDigits: 0 },
              paused: true,
            },
            view: (live) =>
              live.root(
                h.figure.attr("style", "--chart-plot-height:124px"),
                live.line({ curve: "linear" }),
                h.props.badge ? live.badge() : null
              ),
          })
        ),
    }),
});

const render = (badge: boolean) => (key: string) => HtmlServer.renderToHtml(Page, { badge }, { key });

afterEach(async ({ task }) => {
  await saveFailure(task);
  document.querySelector("#served")?.remove();
});

describe("LiveLineChart from server HTML", () => {
  it("sends the figure, the listbox, the line's layer with no path and the badge's widest label", async () => {
    const rendered = await Effect.runPromise(render(true)("served"));
    expect(rendered.failures).toEqual([]);
    const served = new DOMParser().parseFromString(rendered.html, "text/html");
    expect(served.querySelector("figure")?.getAttribute("aria-label")).toBe("Spotpris nå");
    expect(served.querySelector('[role="listbox"] [role="option"]')).not.toBeNull();
    // The marks are aria-hidden plot output, so their slots are the only locators.
    expect(served.querySelector('[data-slot="live-line-chart-line"]')).not.toBeNull();
    expect(served.querySelector('[data-slot="live-line-chart-line-path"]')).toBeNull();
    expect(
      served.querySelector('[data-slot="live-line-chart-badge"] [data-slot="chart-axis-sizer"]')?.textContent
    ).toBe("100");
  });

  it("hydrates the served nodes as they are, then draws the line at the measured plot", async () => {
    const { host, rebuilt, stop } = await serveAndHydrate(render(false), (container, state) =>
      HtmlHydrate.hydrateEffect(Page, { badge: false }, container, state)
    );
    // The first measure drops the plot's loader and adds the path, and every served part stays.
    expect(
      rebuilt().some((element) =>
        element.matches(
          '[data-slot="chart"], [data-slot="live-line-chart-line"], [role="listbox"], [role="option"]'
        )
      )
    ).toBe(false);
    await expect
      .poll(() => host.querySelector('[data-slot="live-line-chart-line-path"]')?.getAttribute("d"))
      .toBe("M100,112L200,62L300,12");
    await stop();
  });
});
