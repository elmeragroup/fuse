// SparklineHover's glide in Chromium, over the Sparkline's markup and chart.css. Expectations come
// from React Fuse's sparkline-hover.browser.test.tsx, worked by hand from the image's own box: each
// of the three values takes a third of its width, centered at a sixth, a half and five sixths;
// [2, 6, 4] spans [2, 6], so 6 sits at the top edge and 4 halfway down. Hovering the first value,
// then the third, moves the one crosshair from a sixth to five sixths of the width and the dot from
// the bottom edge to halfway down. A line's band runs from the box's left bleed to the second
// value's center around the first value, and from the second value's center past the right edge
// around the third, so at 100 px across, on the line at row 16, only the first band strokes the line
// whole, and at 200 px, row 8, only the second does. The rest of the line shows at the hover dim,
// 0.45, so pure blue on white reads 255 × 0.55 ≈ 140 in red there, and about 0 where the band
// strokes it.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { afterEach, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";

import { nextFrames } from "../../fuse/test/animation-frames";
import {
  hoverIn,
  imageNamed,
  placeIn,
  settleStylesheet,
  shareIn,
  shownIn,
} from "../../fuse/test/chart/sparkline.ts";
import { saveFailure } from "../../fuse/test/failure-capture.ts";
import { emulateReducedMotion } from "../../fuse/test/reduced-motion.ts";
import { rows } from "../../fuse/test/screenshot-pixels.ts";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { Sparkline, SparklineHover } from "../src/chart";
import { mountEffect } from "./mount";

const NAME = "Spot price";

const image = () => imageNamed(`${NAME}. Lowest 2, highest 6.`);
const shown = (selector: string) => shownIn(image(), selector);
const shareOf = (element: Element) => shareIn(image(), element);
const placeOf = (element: Element) => placeIn(image(), element);
const hoverAt = (x: number) => hoverIn(image(), x);

/** Whether a wrapper took the image over: its glide group carries the takeover marker. */
const taken = () =>
  image().querySelector('[data-slot="sparkline-glide"]')?.hasAttribute("data-glide") ?? false;

const Variant = Schema.Literals(["line", "bar"]);
const Wrapping = Schema.Literals(["single", "nested"]);
/** The wrapper's element: a `div`, a `section`, or a `div` that writes its own `data-slot`. */
const Tag = Schema.Literals(["div", "section", "tile"]);

/** The messages the fixture's buttons send, which change the scene without moving the pointer. */
const Scene = UiSchema.TaggedEnum({
  NewData: {},
  Narrow: {},
  Label: {},
  Section: {},
});

/**
 * The same Sparkline inside a SparklineHover, on a white page in pure blue. The description keeps
 * the name of [2, 6, 4] whatever the data, so `image` finds it after new data. [2, 6, 10], after
 * `#data`, spans [2, 10], so the third value moves from halfway down to the top edge.
 */
const GlidingFixture = Html.component({
  name: "SparklineHoverScene",
  props: Schema.Struct({ variant: Variant, wrapping: Wrapping, tag: Tag }),
  model: Schema.Struct({
    data: Schema.Array(Schema.Finite),
    width: Schema.Finite,
    label: Schema.Boolean,
    tag: Tag,
  }),
  message: Scene,
}).make({
  init: ({ props }) => ({ data: [2, 6, 4], width: 300, label: false, tag: props.tag }),
  update: {
    NewData: ($) => $.evolve({ data: [2, 6, 10] }),
    Narrow: ($) => $.evolve({ width: 150 }),
    Label: ($) => $.evolve({ label: true }),
    Section: ($) => $.evolve({ tag: "section" }),
  },
  view: (h, model) => {
    const sparkline = Sparkline(h, {
      label: NAME,
      data: model.data,
      locale: "en-US",
      curve: "linear",
      variant: h.props.variant,
      description: "Lowest 2, highest 6.",
    });
    const style = `width:${String(model.width)}px;background:#fff;--chart-1:#00f`;
    const content = [
      h.props.wrapping === "nested" ? SparklineHover(h, { element: h.div.children(sparkline) }) : sparkline,
      model.label ? h.span.children("Today") : null,
    ];
    const wrapper =
      model.tag === "section"
        ? SparklineHover(h, { element: h.section.attr("style", style).children(...content) })
        : SparklineHover(h, {
            element: (model.tag === "tile"
              ? h.div.attrs({ style, "data-slot": "tile" })
              : h.div.attr("style", style)
            ).children(...content),
          });
    const button = (id: string, message: typeof Scene.Type) =>
      h.button.attrs({ type: "button", id }).on("click", message).children(id);
    // The wrapper hangs from the right of a 300 px row, so a narrower one keeps its third value under
    // a pointer that rests there.
    return h.div.children(
      button("data", Scene.NewData()),
      button("narrow", Scene.Narrow()),
      button("label", Scene.Label()),
      button("section", Scene.Section()),
      h.div.attr("style", "width:300px;display:flex;justify-content:flex-end").children(wrapper)
    );
  },
});

type Gliding = {
  readonly variant?: typeof Variant.Type;
  readonly wrapping?: typeof Wrapping.Type;
  readonly tag?: typeof Tag.Type;
};

const mountGliding = async ({ variant = "line", wrapping = "single", tag = "div" }: Gliding = {}) => {
  mountEffect((container, key) =>
    BrowserHost.mount(GlidingFixture, { variant, wrapping, tag }, container, { key })
  );
  await expect.poll(taken).toBe(true);
};

/** Sends a scene message by its button, a click that moves no pointer. */
const press = (id: "data" | "narrow" | "label" | "section") => {
  document.querySelector<HTMLButtonElement>(`#${id}`)?.click();
};

/** The animations a script started, such as a glide, as opposed to the stylesheet's own. */
function scripted(): Animation[] {
  return document
    .getAnimations()
    .filter((animation) => !(animation instanceof CSSAnimation) && !(animation instanceof CSSTransition));
}

/** Seek every glide to a share of its own duration and hold it there. */
function seekGlides(share: number): void {
  const glides = scripted();
  expect(glides.length).toBeGreaterThan(0);
  for (const glide of glides) {
    glide.pause();
    glide.currentTime = Number(glide.effect?.getComputedTiming().duration ?? 0) * share;
  }
}

const crosshair = '[data-slot="sparkline-crosshair"]';
const dot = '[data-slot="sparkline-dot"]:is([data-part="hover"], [data-part="glide"])';

/** The red channel at 100 px and 200 px across, on the line's rows there. */
async function bandReds(): Promise<readonly [number, number]> {
  const [left] = await rows(image(), 100, [16]);
  const [right] = await rows(image(), 200, [8]);
  return [left?.[0] ?? -1, right?.[0] ?? -1];
}

/**
 * Hover the first value, let its marks settle, then hover the third. The glides the second step
 * starts are paused in the pointerover's own dispatch, by a listener on the window, which the event
 * reaches after the wrapper's own, so however long the pointer command takes to return, they hold
 * where they started until a test seeks them.
 */
async function firstToThird(): Promise<void> {
  settleStylesheet();
  await hoverAt(1 / 6);
  await expect.poll(() => placeOf(shown(crosshair)).x).toBe(0.17);
  settleStylesheet();
  const hold = () => {
    for (const glide of scripted()) glide.pause();
  };
  window.addEventListener("pointerover", hold);
  try {
    await hoverAt(0.9);
  } finally {
    window.removeEventListener("pointerover", hold);
  }
  settleStylesheet();
}

/** Two wrappers side by side in one view, each told apart by its `key`. */
const PairFixture = Html.component({
  name: "SparklineHoverPair",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      ...["Supply", "Demand"].map((label) =>
        SparklineHover(h, {
          key: label,
          element: h.div.children(Sparkline(h, { label, data: [1, 2], locale: "en-US" })),
        })
      )
    ),
});

afterEach(async ({ task }) => {
  await saveFailure(task);
  await commands.parkPointer();
  await emulateReducedMotion("no-preference");
});

describe("SparklineHover", () => {
  // A nested wrapper owns the Sparkline, so the outer one moves nothing and the glide starts where
  // the marks showed, not from twice the way.
  it.each(["single", "nested"] as const)(
    "glides one crosshair, one dot and the band from value to value, %s",
    async (wrapping) => {
      await mountGliding({ wrapping });
      await firstToThird();
      // The glide starts where the marks showed, and only one set of marks shows.
      seekGlides(0);
      expect(placeOf(shown(crosshair)).x).toBe(0.17);
      expect(placeOf(shown(dot))).toEqual({ x: 0.17, y: 1 });
      const [leftBefore, rightBefore] = await bandReds();
      expect(leftBefore).toBeLessThan(60);
      expect(rightBefore).toBeGreaterThan(100);

      seekGlides(0.1);
      const between = shareOf(shown(crosshair)).x;
      expect(between).toBeGreaterThan(0.17);
      expect(between).toBeLessThan(0.83);
      expect(shareOf(shown(dot)).x).toBeCloseTo(between, 2);

      seekGlides(1);
      expect(placeOf(shown(crosshair)).x).toBe(0.83);
      expect(placeOf(shown(dot))).toEqual({ x: 0.83, y: 0.5 });
      const [leftAfter, rightAfter] = await bandReds();
      expect(leftAfter).toBeGreaterThan(100);
      expect(rightAfter).toBeLessThan(60);
    }
  );

  it("takes over the Sparklines of two keyed wrappers in one view", async () => {
    mountEffect((container, key) => BrowserHost.mount(PairFixture, {}, container, { key }));
    const takenCount = () => document.querySelectorAll('[data-slot="sparkline-glide"][data-glide]').length;
    await expect.poll(takenCount).toBe(2);
  });

  it("glides inside an element that writes its own data-slot, and keeps that slot", async () => {
    await mountGliding({ tag: "tile" });
    expect(document.querySelector('[data-slot="tile"]')?.hasAttribute("data-sparkline-hover")).toBe(true);
    expect(document.querySelector('[data-slot="sparkline-hover"]')).toBeNull();
    await firstToThird();
    seekGlides(0);
    expect(placeOf(shown(crosshair)).x).toBe(0.17);
    seekGlides(1);
    expect(placeOf(shown(crosshair)).x).toBe(0.83);
  });

  it("glides the crosshair over bars and lifts the hovered bar at once", async () => {
    await mountGliding({ variant: "bar" });
    await firstToThird();
    seekGlides(0);
    expect(placeOf(shown(crosshair)).x).toBe(0.17);
    const lifted = shown('[data-slot="sparkline-bar"][data-part="highlight"]');
    expect(placeOf(lifted).x).toBe(0.83);
    expect(Number(getComputedStyle(lifted).opacity)).toBe(1);
  });

  it("places the marks on the hovered value's new place when the data changes", async () => {
    await mountGliding();
    await firstToThird();
    seekGlides(1);
    expect(placeOf(shown(dot))).toEqual({ x: 0.83, y: 0.5 });
    press("data");
    await expect.poll(() => placeOf(shown(dot))).toEqual({ x: 0.83, y: 0 });
    expect(placeOf(shown(crosshair)).x).toBe(0.83);
  });

  it("keeps a bar glide at its share of the box when the box resizes mid-glide, and lands on the hovered value", async () => {
    // At 150 px the third value's center is still five sixths of the way across, and the pointer
    // still rests on it. The glide moves in shares of the box, so a glide held a tenth of its way
    // in shows the crosshair at the same share of the narrower image, and it ends on the hovered
    // value.
    await mountGliding({ variant: "bar" });
    await firstToThird();
    seekGlides(0.1);
    const held = shareOf(shown(crosshair)).x;
    const before = image().getBoundingClientRect().width;
    press("narrow");
    await nextFrames(2);
    expect(image().getBoundingClientRect().width).toBeLessThan(before);
    expect(shareOf(shown(crosshair)).x).toBeCloseTo(held, 2);
    seekGlides(1);
    expect(placeOf(shown(crosshair)).x).toBe(0.83);
  });

  it("keeps a running glide when something beside the Sparkline changes", async () => {
    await mountGliding();
    await firstToThird();
    seekGlides(0.1);
    const held = shareOf(shown(crosshair)).x;
    press("label");
    await nextFrames(1);
    expect(document.body.textContent).toContain("Today");
    expect(scripted().length).toBeGreaterThan(0);
    expect(shareOf(shown(crosshair)).x).toBe(held);
  });

  it("takes over the element a new tag puts in place, and follows its data", async () => {
    await mountGliding();
    await firstToThird();
    seekGlides(1);
    const before = image();
    press("section");
    await expect.poll(() => image() !== before && taken()).toBe(true);
    expect(document.querySelector("section")?.getAttribute("data-slot")).toBe("sparkline-hover");
    // The pointer leaves and comes back, so the new Sparkline's first step places its marks at once.
    // Its entrance ends first, so the pointer command finds it still.
    const glideDot = '[data-slot="sparkline-dot"][data-part="glide"]';
    await commands.parkPointer();
    settleStylesheet();
    await hoverAt(0.9);
    settleStylesheet();
    expect(placeOf(shown(glideDot))).toEqual({ x: 0.83, y: 0.5 });
    press("data");
    await expect.poll(() => placeOf(shown(glideDot))).toEqual({ x: 0.83, y: 0 });
  });

  it("ends a running glide when the reader turns on reduced motion, and moves at once after", async () => {
    await mountGliding();
    await firstToThird();
    seekGlides(0.1);
    await emulateReducedMotion("reduce");
    await expect.poll(() => scripted()).toEqual([]);
    expect(placeOf(shown(crosshair)).x).toBe(0.83);

    await hoverAt(1 / 6);
    expect(scripted()).toEqual([]);
    expect(placeOf(shown(crosshair)).x).toBe(0.17);
    expect(placeOf(shown(dot))).toEqual({ x: 0.17, y: 1 });
  });
});
