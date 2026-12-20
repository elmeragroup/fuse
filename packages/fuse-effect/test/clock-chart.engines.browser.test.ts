// ClockChart from server HTML, in Chromium and WebKit. Oracles, written by hand as React Fuse's clock
// suite writes them: slot i of 24 is centered at 15i + 7.5°, and a reading on a [0, 4] domain with a
// 0.3 hole rests at √(0.09 + 0.91 · v/4) outer radii once the entrance ends. The server writes no
// `data-drawn`, and hydration adopts every served node, then the entrance starts and writes it.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { afterEach, describe, expect, it } from "vitest";

import { pollFrames } from "../../fuse/test/animation-frames";
import { clockLayer, clockPath, dotPoints } from "../../fuse/test/chart/clock";
import { saveFailure } from "../../fuse/test/failure-capture.ts";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { ClockChart } from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";
import { serveAndHydrate } from "./hydrate";

const HOUR = 3_600_000;

/** Midnight in Oslo on 25 October 2025, a 24-hour day. */
const DAY = Date.parse("2025-10-24T22:00:00Z");

/** 24 values: 4, 0, 2, 1 and then 1s. */
const VALUES = [4, 0, 2, 1, ...Array.from({ length: 20 }, () => 1)];

/** A reading's radius on the [0, 4] domain with a 0.3 hole. */
const radial = (value: number) => Math.sqrt(0.09 + (0.91 * value) / 4);

/** Whether each of the first four dots stands at its slot's middle and its reading's radius. */
const restsOnReadings = (host: HTMLElement) => {
  const dots = dotPoints(clockPath(clockLayer(host, "clock-chart-dots"), "step-0"));
  return [0, 1, 2, 3].map((slot) => {
    const angle = ((15 * slot + 7.5) * Math.PI) / 180;
    const radius = radial(VALUES[slot] ?? 0);
    const dot = dots[slot];
    return (
      dot !== undefined &&
      Math.hypot(dot.x - radius * Math.sin(angle), dot.y + radius * Math.cos(angle)) < 0.001
    );
  });
};

/** A day of hourly readings in Bokmål in Oslo, as a Line with its Dots. */
const Page = Html.component({
  name: "ClockServerPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    LocaleProvider(h, {
      props: { locale: "nb-NO", timeZone: "Europe/Oslo" },
      view: () =>
        h.div.attr("style", "width:320px").children(
          ClockChart(h, {
            label: "Døgn",
            props: {
              data: VALUES.map((kwh, hour) => ({ start: DAY + hour * HOUR, kwh })),
              config: { kwh: { label: "kWh", color: "chart-1" } },
              xKey: "start",
              cycle: "day",
              interval: "hour",
            },
            view: (clock) =>
              clock.root(
                h.figure,
                clock.grid(),
                clock.angleAxis(),
                clock.line({ dataKey: "kwh" }),
                clock.dots({ dataKey: "kwh" })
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

describe("ClockChart from server HTML", () => {
  it("sends the dial and the series at rest with the listbox, and no data-drawn", async () => {
    const rendered = await Effect.runPromise(render("served"));
    expect(rendered.failures).toEqual([]);
    expect(rendered.html).toContain('role="listbox"');
    expect(rendered.html).not.toContain("data-drawn");
    const served = new DOMParser().parseFromString(rendered.html, "text/html");
    expect(clockPath(clockLayer(served.body, "clock-chart-line"), "solid")).not.toBe("");
    expect(restsOnReadings(served.body)).toEqual([true, true, true, true]);
  });

  it("hydrates the served dial as it is, then starts the entrance and rests each dot on its reading", async () => {
    const { host, rebuilt, stop } = await serveAndHydrate(render, (container, state) =>
      HtmlHydrate.hydrateEffect(Page, {}, container, state)
    );
    expect(rebuilt()).toEqual([]);
    const figure = host.querySelector("[data-polar]");
    await pollFrames(() => figure?.hasAttribute("data-drawn"), true);
    await pollFrames(() => restsOnReadings(host), [true, true, true, true], 240);
    await stop();
  });
});
