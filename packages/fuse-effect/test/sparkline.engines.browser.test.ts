// Sparkline and SparklineHover from server HTML, in Chromium and WebKit. Oracles: the Sparkline
// writes one hover region per value and one glide group, none with `hover: "none"`; the server
// writes the svg's camel-case `viewBox` and `preserveAspectRatio`, so the served line stretches to
// its box; the CSS hover shows the middle of [2, 6, 4] halfway across at the top edge with no
// script; and hydration adopts the served svg, after which the wrapper marks the glide group
// `data-glide` and places the marks on a value the pointer rests on, as React Fuse's hydration
// contract in sparkline-hover.engines.browser.test.tsx does.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { afterEach, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";

import { hoverIn, placeIn, shownIn } from "../../fuse/test/chart/sparkline.ts";
import { saveFailure } from "../../fuse/test/failure-capture.ts";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { Sparkline, SparklineHover } from "../src/chart";
import { serveAndHydrate } from "./hydrate";

const LONG = Array.from({ length: 2000 }, (_, index) => (index * 37) % 101);

/** A long Sparkline and one without hover, which only the server renders. */
const LongPage = Html.component({
  name: "SparklineServerLongPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attr("style", "width:300px")
      .children(
        Sparkline(h, { label: "Long", data: LONG, locale: "en-US" }),
        Sparkline(h, { label: "Still", data: [2, 6, 4], locale: "en-US", hover: "none" })
      ),
});

/**
 * A Sparkline outside any wrapper and [2, 6, 4] inside a SparklineHover. The pointer and hydration
 * cases put this page in the document and keep the long line out: with its 2000 regions there,
 * WebKit's hover ran past the test's timeout on a loaded runner.
 */
const Page = Html.component({
  name: "SparklineServerPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.attr("style", "width:300px").children(
      Sparkline(h, { label: "Alone", data: [1, 3, 2], locale: "en-US" }),
      SparklineHover(h, {
        element: h.div.children(
          Sparkline(h, { label: "Spot price", data: [2, 6, 4], locale: "en-US", curve: "linear" })
        ),
      })
    ),
});

const render = (key: string) => HtmlServer.renderToHtml(Page, {}, { key });

/** The svg whose name starts with `label`, inside `root`. */
const named = (root: ParentNode, label: string) => {
  const svg = [...root.querySelectorAll("svg")].find((element) =>
    element.getAttribute("aria-label")?.startsWith(`${label}.`)
  );
  if (!(svg instanceof SVGSVGElement)) throw new Error(`no Sparkline named ${label}`);
  return svg;
};

afterEach(async ({ task }) => {
  await saveFailure(task);
  await commands.parkPointer();
  document.querySelector("#served")?.remove();
});

describe("Sparkline from server HTML", () => {
  it("serves one hover region per value, none without hover, and a stretching svg", async () => {
    const rendered = await Effect.runPromise(HtmlServer.renderToHtml(LongPage, {}, { key: "served" }));
    expect(rendered.failures).toEqual([]);
    // The server writes the svg attributes in their own case, as an svg in an XML document needs.
    expect(rendered.html).toContain('viewBox="');
    expect(rendered.html).toContain('preserveAspectRatio="none"');
    const served = new DOMParser().parseFromString(rendered.html, "text/html");
    const long = named(served, "Long");
    expect(long.querySelectorAll('[data-slot="sparkline-value"]').length).toBe(2000);
    expect(long.querySelectorAll('[data-slot="sparkline-glide"]').length).toBe(1);
    expect(long.viewBox.baseVal.width).toBeGreaterThan(0);
    expect(long.preserveAspectRatio.baseVal.align).toBe(SVGPreserveAspectRatio.SVG_PRESERVEASPECTRATIO_NONE);
    const still = named(served, "Still");
    expect(still.getAttribute("data-hover")).toBe("none");
    expect(still.querySelector('[data-slot="sparkline-value"], [data-slot="sparkline-glide"]')).toBeNull();
  });

  it("shows the CSS hover on the served markup before any script", async () => {
    const rendered = await Effect.runPromise(render("served"));
    const host = document.createElement("div");
    host.id = "served";
    host.innerHTML = rendered.html;
    document.body.append(host);
    const image = named(host, "Spot price");
    for (const animation of document.getAnimations()) animation.finish();
    await hoverIn(image, 1 / 2);
    await expect
      .poll(() => placeIn(image, shownIn(image, '[data-slot="sparkline-dot"][data-part="hover"]')))
      .toEqual({ x: 0.5, y: 0 });
  });

  it("adopts the served svg on hydration, and the wrapper takes its glide over", async () => {
    const { host, rebuilt, stop } = await serveAndHydrate(render, (container, state) =>
      HtmlHydrate.hydrateEffect(Page, {}, container, state)
    );
    expect(rebuilt().filter((element) => element.closest("svg") !== null)).toEqual([]);
    const image = named(host, "Spot price");
    await expect
      .poll(() => image.querySelector('[data-slot="sparkline-glide"]')?.hasAttribute("data-glide"))
      .toBe(true);
    expect(
      named(host, "Alone").querySelector('[data-slot="sparkline-glide"]')?.hasAttribute("data-glide")
    ).toBe(false);
    await stop();
  });

  it("places the glide marks on the value a pointer rests on as it hydrates", async () => {
    const { host, stop } = await serveAndHydrate(
      render,
      (container, state) => HtmlHydrate.hydrateEffect(Page, {}, container, state),
      async (container) => {
        await hoverIn(named(container, "Spot price"), 1 / 2);
      }
    );
    const image = named(host, "Spot price");
    await expect
      .poll(() => image.querySelector('[data-slot="sparkline-glide"]')?.hasAttribute("data-glide"))
      .toBe(true);
    for (const animation of document.getAnimations()) animation.finish();
    expect(placeIn(image, shownIn(image, '[data-slot="sparkline-dot"][data-part="glide"]'))).toEqual({
      x: 0.5,
      y: 0,
    });
    await stop();
  });
});
