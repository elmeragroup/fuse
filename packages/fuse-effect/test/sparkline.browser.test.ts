// Sparkline's CSS-only hover and its entrance in Chromium, over the markup the mount-free view
// writes and chart.css. Expectations come from React Fuse's sparkline.browser.test.tsx, worked by
// hand from the image's own box: three values own a third of its width each, centered at a sixth,
// a half and five sixths; [2, 6, 4] spans [2, 6], so 6 sits at the top edge and 4 halfway down.
// The hover dim is the chart's 0.45.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { afterEach, describe, expect, it } from "vitest";
import { commands, page } from "vitest/browser";

import { hoverIn, imageNamed, placeIn, shownIn } from "../../fuse/test/chart/sparkline.ts";
import { saveFailure } from "../../fuse/test/failure-capture.ts";
import { emulateReducedMotion } from "../../fuse/test/reduced-motion.ts";
import { rows } from "../../fuse/test/screenshot-pixels.ts";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { Sparkline } from "../src/chart";
import { mountEffect } from "./mount";

const NAME = "Spot price";

const image = () => imageNamed(`${NAME}. Lowest 2, highest 6.`);

/** One part of the image. The marks are presentational content of the img, so slots locate them. */
function part(selector: string): SVGGraphicsElement {
  const element = image().querySelector(selector);
  if (!(element instanceof SVGGraphicsElement)) throw new Error(`expected ${selector}`);
  return element;
}

const shown = (selector: string) => shownIn(image(), selector);
const placeOf = (element: Element) => placeIn(image(), element);
const hoverAt = (x: number) => hoverIn(image(), x);
const opacity = (selector: string) => Number(getComputedStyle(part(selector)).opacity);

const Scene = Schema.Literals(["line", "bar", "bar-still", "area"]);
type Scene = typeof Scene.Type;

const Noop = UiSchema.TaggedEnum({ Noop: {} });

/** A Sparkline 300 px wide, in pure blue on white, drawn as the scene names. */
const SparklineFixture = Html.component({
  name: "SparklineScene",
  props: Schema.Struct({ scene: Scene }),
  model: Schema.Struct({}),
  message: Noop,
}).make({
  init: () => ({}),
  update: { Noop: ($) => $.model },
  view: (h) => {
    const { scene } = h.props;
    return h.div.attr("style", "width:300px;background:#fff;--chart-1:#00f").children(
      scene === "area"
        ? Sparkline(h, {
            label: NAME,
            data: [-4, null, 2, 4],
            locale: "en-US",
            curve: "linear",
            variant: "area",
            description: "Lowest 2, highest 6.",
          })
        : Sparkline(h, {
            label: NAME,
            data: [2, 6, 4],
            locale: "en-US",
            curve: "linear",
            variant: scene === "line" ? "line" : "bar",
            intro: scene === "bar-still" ? "none" : undefined,
          })
    );
  },
});

const mountScene = (scene: Scene) =>
  mountEffect((container, key) => BrowserHost.mount(SparklineFixture, { scene }, container, { key }));

afterEach(async ({ task }) => {
  await saveFailure(task);
  await commands.parkPointer();
  await emulateReducedMotion("no-preference");
});

describe("Sparkline", () => {
  it("shows the crosshair and dot at the hovered value and fades the rest of the line, with no script", async () => {
    mountScene("line");
    const crosshair = '[data-slot="sparkline-crosshair"]';
    const dot = '[data-slot="sparkline-dot"][data-part="hover"]';
    const line = '[data-slot="sparkline-path"]:not([data-part])';
    await expect.poll(() => image()).toBeTruthy();
    expect(() => shown(dot)).toThrow();

    await hoverAt(1 / 2);
    // The marks fade in, so each poll waits for one set to show at its place.
    await expect.poll(() => placeOf(shown(crosshair)).x).toBe(0.5);
    await expect.poll(() => placeOf(shown(dot))).toEqual({ x: 0.5, y: 0 });
    await expect.poll(() => opacity(line)).toBeCloseTo(0.45);
    await expect
      .poll(() =>
        Number(getComputedStyle(shown('[data-slot="sparkline-path"][data-part="highlight"]')).opacity)
      )
      .toBe(1);

    // The marks crossfade to the next value.
    await hoverAt(0.9);
    await expect.poll(() => placeOf(shown(dot))).toEqual({ x: 0.83, y: 0.5 });

    await commands.parkPointer();
    await expect
      .poll(() => [...image().querySelectorAll(dot)].map((d) => getComputedStyle(d).display))
      .toEqual(["none", "none", "none"]);
    await expect.poll(() => opacity(line)).toBe(1);
  });

  it("lifts the hovered bar and fades the others", async () => {
    mountScene("bar");
    await expect.poll(() => image()).toBeTruthy();
    await hoverAt(1 / 6);
    const bars = [...image().querySelectorAll('[data-slot="sparkline-bar"]:not([data-part])')];
    // The fade runs over 150 ms, so the poll waits for the dim to land, rounded to two places.
    await expect
      .poll(() => bars.map((bar) => Math.round(Number(getComputedStyle(bar).opacity) * 100) / 100))
      .toEqual([0.45, 0.45, 0.45]);
    const lifted = '[data-slot="sparkline-bar"][data-part="highlight"]';
    await expect.poll(() => Number(getComputedStyle(shown(lifted)).opacity)).toBe(1);
    expect(placeOf(shown(lifted)).x).toBe(0.17);
  });

  it("fades an area to nothing at the zero line, whichever readings draw fill", async () => {
    // [-4, null, 2, 4] spans [-4, 4], so 0 sits halfway down the 32 px box, at row 16. Only 2 and
    // 4 draw fill, between the third and fourth cells' centers, 187.5 to 262.5 px across. At 255 px
    // the line runs within 2 px of the top, so rows 4 and 14 show the fill alone. The mask clears
    // linearly from the top of the box to the zero line, under a 0.3 fill, so a row's center y
    // paints at 0.3 × (1 - y / 16): 0.216 at row 4 and 0.028 at row 14, within the 8-bit rounding
    // of the screenshot. Row 28, below zero with no fill, shows the page.
    await emulateReducedMotion("reduce");
    mountScene("area");
    await expect.poll(() => image()).toBeTruthy();
    const pixels = await rows(image(), 255, [4, 14, 28]);
    const [near, beside, white] = pixels.map((rgb) => rgb[0] ?? 0);
    const strength = (red: number | undefined) => ((white ?? 0) - (red ?? 0)) / (white ?? 1);
    expect(Math.abs(strength(near) - 0.3 * (1 - 4.5 / 16))).toBeLessThan(0.02);
    expect(Math.abs(strength(beside) - 0.3 * (1 - 14.5 / 16))).toBeLessThan(0.02);
  });

  it("enters with motion allowed, and stays still with intro none or under reduced motion", async () => {
    mountScene("bar");
    await expect.poll(() => image()).toBeTruthy();
    expect(image().getAnimations().length).toBe(1);
    expect(part('[data-slot="sparkline-bar"]').getAnimations().length).toBe(1);

    /** The last Sparkline mounted, which must show its marks at rest at once. */
    const expectStill = async () => {
      await expect.poll(() => page.getByRole("img").all().length).toBeGreaterThan(1);
      const still = page.getByRole("img").all().at(-1)?.element();
      expect(still?.getAnimations()).toEqual([]);
      expect(still?.querySelector('[data-slot="sparkline-bar"]')?.getAnimations()).toEqual([]);
    };
    const { stop } = mountScene("bar-still");
    await expectStill();
    await stop();

    await emulateReducedMotion("reduce");
    mountScene("bar");
    await expectStill();
  });
});
