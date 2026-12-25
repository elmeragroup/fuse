// The cartesian chart's tooltip in Chromium: where the popup rests, how it glides between slots,
// where it lands on its first open, when it places again, where it flips, how it shifts in a
// right-to-left figure and the room that caps its width. Every expected place comes from React
// Fuse's tooltip contract: the popup rests 8 px above the highest bar under it, centered on its
// slot, and keeps the height it rested at for a step that would lower it by 16 px or less.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { beforeEach, describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames, nextTaskAfterFrame, pollFrames, recordFrames } from "../../fuse/test/animation-frames";
import { withTouchscreen } from "../../fuse/test/touch-input.ts";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { BarChart, PieChart, ScatterChart } from "../src/chart";
import type { ChartConfig } from "../src/chart";
import { Popover } from "../src/popover";
import { expectShadowTooltip } from "./chart-shadow";
import { mountEffect } from "./mount";
import { tabIntoPlot } from "./plot-tab";

const Row = Schema.Struct({ name: Schema.String, v: Schema.Finite });

const CONFIG = { v: { label: "V", color: "chart-1" } } as const satisfies ChartConfig;

/** Bar a is tall, b is 4 % lower, under the 16 px a step keeps, and c is short. */
const REST = [
  { name: "a", v: 100 },
  { name: "b", v: 96 },
  { name: "c", v: 20 },
];

const TooltipMessage = UiSchema.TaggedEnum({
  Replaced: { rows: Schema.Array(Row) },
  ToggledTooltip: {},
  ToggledPopover: { open: Schema.Boolean },
});

/**
 * A chart on 840 px with the tooltip, in a scroller with room below it. The props pick the
 * padding above the chart, its direction and its width, and whether a Popover's trigger sits at the
 * viewport's top right.
 */
const TooltipFixture = Html.component({
  name: "ChartTooltipScene",
  props: Schema.Struct({
    top: Schema.Finite,
    dir: Schema.Literals(["ltr", "rtl"]),
    width: Schema.Finite,
    dot: Schema.Boolean,
    defaultX: Schema.NullOr(Schema.String),
    showTooltip: Schema.Boolean,
    popover: Schema.Boolean,
  }),
  model: Schema.Struct({ rows: Schema.Array(Row), showTooltip: Schema.Boolean, popoverOpen: Schema.Boolean }),
  message: TooltipMessage,
}).make({
  init: ({ props }) => ({ rows: REST, showTooltip: props.showTooltip, popoverOpen: false }),
  update: {
    Replaced: ($, { rows }) => $.evolve({ rows }),
    ToggledTooltip: ($) => $.evolve({ showTooltip: (shown) => !shown }),
    ToggledPopover: ($, { open }) => $.evolve({ popoverOpen: open }),
  },
  view: (h, model) =>
    h.div.attrs({ "data-testid": "scroller", style: "height:600px;overflow:auto" }).children(
      h.props.popover
        ? Popover(h, {
            props: { open: model.popoverOpen, initialFocus: false },
            onEmit: {
              RequestedOpen: () => TooltipMessage.ToggledPopover({ open: true }),
              RequestedClose: () => TooltipMessage.ToggledPopover({ open: false }),
              Settled: () => undefined,
            },
            view: (parts) =>
              h.div
                .style({ position: "fixed", top: "20px", right: "25px" })
                .children(
                  parts.trigger({ element: h.button }).children("Settings"),
                  parts.content({}, parts.title(h.h2).children("Settings panel"))
                ),
          })
        : null,
      h.div
        .attrs({
          dir: h.props.dir,
          style: `padding:${String(h.props.top)}px 24px 300px;width:${String(h.props.width)}px;box-sizing:border-box`,
        })
        .children(
          BarChart(h, {
            label: "Rest",
            props: {
              data: model.rows,
              config: CONFIG,
              xKey: "name",
              selectedKey: null,
              locale: "en-US",
              intro: "none",
              defaultActiveX: h.props.defaultX ?? undefined,
            },
            view: (chart) =>
              chart.root(
                h.figure,
                chart.bar({ dataKey: "v" }),
                h.props.dot ? chart.activeDot({ dataKey: "v" }) : null,
                model.showTooltip ? chart.tooltip() : null
              ),
          })
        ),
      h.button
        .attrs({ type: "button", id: "toggle-tooltip" })
        .on("click", TooltipMessage.ToggledTooltip())
        .children("toggle tooltip"),
      h.button
        .attrs({ type: "button", id: "raise-c" })
        .on(
          "click",
          TooltipMessage.Replaced({
            rows: [
              { name: "a", v: 100 },
              { name: "b", v: 96 },
              { name: "c", v: 90 },
            ],
          })
        )
        .children("raise c")
    ),
});

const mountRest = async (
  options: {
    top?: number;
    dir?: "ltr" | "rtl";
    width?: number;
    dot?: boolean;
    defaultX?: string;
    showTooltip?: boolean;
    popover?: boolean;
  } = {},
  parent?: ParentNode
) => {
  const {
    top = 160,
    dir = "ltr",
    width = 840,
    dot = false,
    defaultX = null,
    showTooltip = true,
    popover = false,
  } = options;
  mountEffect(
    (container, key) =>
      BrowserHost.mount(TooltipFixture, { top, dir, width, dot, defaultX, showTooltip, popover }, container, {
        key,
      }),
    parent
  );
  await nextFrames(2);
};

const bars = () => Array.from(document.querySelectorAll<SVGGraphicsElement>('[data-slot="chart-bar"]'));
const barBox = (index: number): DOMRect => {
  const bar = bars()[index];
  if (bar === undefined) throw new Error(`no bar ${String(index)}`);
  return bar.getBoundingClientRect();
};
const barTop = (index: number) => barBox(index).top;
const barCenter = (index: number) => {
  const box = barBox(index);
  return (box.left + box.right) / 2;
};
const surfaceBox = () => {
  const surface = document.querySelector('[data-slot="chart-surface"]');
  if (surface === null) throw new Error("no surface");
  return surface.getBoundingClientRect();
};
const popup = () => document.querySelector<HTMLElement>('[data-slot="chart-tooltip"]');
const positioner = (): HTMLElement => {
  const node = popup()?.parentElement;
  if (node == null) throw new Error("no popup");
  return node;
};
/** The label the popup shows. */
const label = () => popup()?.querySelector('[data-slot="chart-tooltip-label"]')?.textContent ?? null;
/** Whether the popup paints on this frame. */
const paints = () => {
  const node = popup();
  if (node === null || !positioner().matches(":popover-open")) return false;
  return Number(getComputedStyle(node).opacity) > 0;
};
const placed = () => {
  const box = positioner().getBoundingClientRect();
  return {
    left: box.left,
    right: box.right,
    center: (box.left + box.right) / 2,
    top: box.top,
    bottom: box.bottom,
  };
};

/** The pointer over a slot, low in its column, where every bar reaches. */
const slotPoint = (index: number): [number, number] => {
  const plot = surfaceBox();
  return [plot.left + (plot.width * (index + 0.5)) / 3, plot.bottom - 2];
};

/** Moves the pointer to a point in client pixels, over the element there, as a hand does. */
const pointerAt = async (x: number, y: number) => {
  const target = document.elementFromPoint(x, y);
  if (!(target instanceof Element)) throw new Error(`nothing at ${String(x)}, ${String(y)}`);
  const box = target.getBoundingClientRect();
  await userEvent.hover(target, { position: { x: x - box.left, y: y - box.top }, force: true });
};

/** Moves the pointer, then waits for the popup's open fade and its glide to finish. */
/** Waits out the popup's and its positioner's animations. */
const settled = async () => {
  await nextFrames(2);
  const node = popup();
  await Promise.allSettled(
    [...(node?.getAnimations() ?? []), ...(node?.parentElement?.getAnimations() ?? [])].map(
      (animation) => animation.finished
    )
  );
  await nextFrames(2);
};

const pointerTo = async (x: number, y: number) => {
  await pointerAt(x, y);
  await settled();
};

/** Every glide the positioner starts from now on, paused where it starts. */
const pauseGlides = (node: HTMLElement): Animation[] => {
  const paused: Animation[] = [];
  const observer = new MutationObserver(() => {
    for (const animation of node.getAnimations()) {
      if (animation instanceof CSSTransition || animation instanceof CSSAnimation) continue;
      if (paused.includes(animation)) continue;
      animation.pause();
      paused.push(animation);
    }
  });
  observer.observe(node, { attributes: true, attributeFilter: ["style"] });
  onTestFinished(() => {
    observer.disconnect();
  });
  return paused;
};

beforeEach(async () => {
  await page.viewport(1024, 768);
});

it("anchors the tooltip in a shadow root and keeps the option focused across a window switch", async () => {
  await expectShadowTooltip((box) => mountRest({ width: 480 }, box));
});

describe("the resting popup", () => {
  it("rests 8 px above the bar under it, centered on its slot", async () => {
    await mountRest();
    await pointerTo(...slotPoint(2));
    expect(label()).toBe("c");
    expect(positioner().getAttribute("data-side")).toBe("top");
    const rest = placed();
    expect(rest.center).toBeCloseTo(barCenter(2), 0);
    expect(rest.bottom).toBeCloseTo(barTop(2) - 8, 0);
  });

  it("glides from a to the slightly lower b at the height it rested at over a", async () => {
    await mountRest();
    const [aTop, bTop] = [barTop(0), barTop(1)];
    const [aCenter, bCenter] = [barCenter(0), barCenter(1)];
    // The fixture's precondition: b is lower than a, by no more than the 16 px a step keeps.
    expect(bTop - aTop).toBeGreaterThan(1);
    expect(bTop - aTop).toBeLessThanOrEqual(16);
    await pointerTo(...slotPoint(0));
    expect(label()).toBe("a");
    const node = positioner();
    expect(placed().bottom).toBeCloseTo(aTop - 8, 0);
    const glides = pauseGlides(node);
    await pointerAt(...slotPoint(1));
    await pollFrames(() => glides.length > 0, true, 120);
    await nextFrames(2);
    expect(label()).toBe("b");
    expect(glides).toHaveLength(1);
    const [glide] = glides;
    if (glide === undefined) throw new Error("no glide");
    const duration = Number(glide.effect?.getTiming().duration);
    expect(duration).toBeGreaterThan(0);
    for (const share of [0.2, 0.4, 0.6]) {
      glide.currentTime = duration * share;
      const frame = placed();
      expect(frame.bottom, `the bottom at ${String(share)} of the glide`).toBeCloseTo(aTop - 8, 0);
      expect(frame.center, `the center at ${String(share)} of the glide`).toBeGreaterThan(aCenter + 1);
      expect(frame.center, `the center at ${String(share)} of the glide`).toBeLessThan(bCenter - 1);
    }
    glide.finish();
    await glide.finished;
    const landed = placed();
    expect(landed.center).toBeCloseTo(bCenter, 0);
    expect(landed.bottom).toBeCloseTo(aTop - 8, 0);
  });

  it("paints its first frame 8 px above b when it opens over b", async () => {
    await mountRest();
    const bTop = barTop(1);
    const frames = recordFrames(
      () => (paints() ? { label: label(), bottom: placed().bottom } : null),
      paints
    );
    await pointerAt(...slotPoint(1));
    const first = (await frames).at(-1);
    expect(first?.label).toBe("b");
    expect(first?.bottom, "the first painted frame").toBeCloseTo(bTop - 8, 0);
  });

  it("paints its first frame at the roof when a key opens it, which shows it with no fade", async () => {
    await mountRest();
    const aTop = barTop(0);
    const frames = recordFrames(
      () => (paints() ? { label: label(), bottom: placed().bottom } : null),
      paints
    );
    await tabIntoPlot();
    const first = (await frames).at(-1);
    expect(first?.label).toBe("a");
    expect(first?.bottom, "the first painted frame").toBeCloseTo(aTop - 8, 0);
  });
});

// React Fuse's tooltip on the same fixture, measured in Chromium at 1024 × 768: the popup's box as
// [left, top, right, bottom] in client pixels, and its side.
describe("the popup's side and shift, as React Fuse places them", () => {
  const boxOf = () => {
    const box = placed();
    return [box.left, box.top, box.right, box.bottom];
  };
  const expectBox = (actual: readonly number[], expected: readonly number[]) => {
    expect(actual).toHaveLength(4);
    actual.forEach((value, index) => {
      expect(value, `edge ${String(index)}`).toBeCloseTo(expected[index] ?? Number.NaN, 0);
    });
  };

  it("flips below the plot at the viewport's top, and rests over c where there is room", async () => {
    await mountRest({ top: 8 });
    await pointerTo(...slotPoint(0));
    expect(positioner().getAttribute("data-side")).toBe("bottom");
    expect(popup()?.getAttribute("data-side")).toBe("bottom");
    expectBox(boxOf(), [92, 208, 220, 260]);
    await pointerTo(...slotPoint(2));
    expect(positioner().getAttribute("data-side")).toBe("top");
    expectBox(boxOf(), [620, 108, 748, 160]);
  });

  it.each([
    [240, [288, 78, 416, 130]],
    [120, [288, 62, 416, 114]],
  ] as const)(
    "sits beside a's column in a viewport %i px tall, where neither side above nor below holds it",
    async (height, box) => {
      await page.viewport(1024, height);
      await mountRest({ top: 8 });
      // Low in the column, inside both the plot and the viewport.
      const low = Math.min(surfaceBox().bottom, height) - 2;
      await pointerTo(slotPoint(0)[0], low);
      expect(positioner().getAttribute("data-side")).toBe("right");
      expectBox(boxOf(), box);
      await pointerTo(slotPoint(2)[0], low);
      expect(positioner().getAttribute("data-side")).toBe("top");
      expectBox(boxOf(), [620, 108, 748, 160]);
    }
  );

  it.each(["ltr", "rtl"] as const)("shifts inside the chart's box in a narrow %s figure", async (dir) => {
    await mountRest({ dir, width: 260 });
    await pointerTo(...slotPoint(0));
    expectBox(boxOf(), [24, 100, 152, 152]);
    await pointerTo(...slotPoint(2));
    expectBox(boxOf(), [108, 100, 236, 152]);
    await pointerTo(...slotPoint(1));
    expectBox(boxOf(), [66, 100, 194, 152]);
  });
});

describe("the popup over a data update", () => {
  it("rests 8 px above c's new top once the update's tween lands", async () => {
    await mountRest();
    // A key opens the popup on a, and two steps move it to c, so no pointer leaves the plot.
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{ArrowRight}");
    await nextFrames(2);
    await pollFrames(label, "c");
    const before = barTop(2);
    expect(placed().bottom).toBeCloseTo(before - 8, 0);
    document.querySelector<HTMLButtonElement>("#raise-c")?.click();
    // The update tweens c's bar up over 480 ms. The popup rests over where the bar lands, and once
    // the tween has landed the chart measures the drawn bar again and places the popup on it.
    let still = 0;
    let last = before;
    await pollFrames(
      () => {
        const top = barTop(2);
        still = top === last ? still + 1 : 0;
        last = top;
        return still >= 10;
      },
      true,
      180
    );
    await nextFrames(2);
    expect(barTop(2)).toBeLessThan(before - 100);
    expect(label()).toBe("c");
    expect(placed().bottom).toBeCloseTo(barTop(2) - 8, 0);
    expect(placed().center).toBeCloseTo(barCenter(2), 0);
  });
});

describe("the popup's hover and close", () => {
  it("stays open while the pointer moves straight up from a's slot across the gap above the plot", async () => {
    await mountRest();
    await pointerTo(...slotPoint(0));
    const plot = surfaceBox();
    const rest = placed();
    // The fixture's precondition: the popup over a rests above the plot, 8 px over a's bar.
    expect(rest.bottom).toBeLessThan(plot.top);
    // Into the gap between the plot's top and the popup, which neither the plot nor the popup draws.
    await pointerTo(rest.center, plot.top - 4);
    expect(popup()?.hasAttribute("data-open")).toBe(true);
    expect(label()).toBe("a");
    await pointerTo(rest.center, rest.bottom - 4);
    expect(popup()?.hasAttribute("data-open")).toBe(true);
    expect(label()).toBe("a");
  });

  it("stays open while the pointer moves up into it, and fades out once it leaves the chart", async () => {
    await mountRest();
    await pointerTo(...slotPoint(2));
    const rest = placed();
    // Straight up from c's slot into the popup, which keeps the slot.
    await pointerTo(rest.center, rest.bottom - 4);
    expect(label()).toBe("c");
    expect(popup()?.hasAttribute("data-open")).toBe(true);
    await pointerAt(4, 4);
    await nextFrames(1);
    expect(popup()?.hasAttribute("data-closed")).toBe(true);
    // The closing popup keeps its point while it fades, and then leaves the top layer.
    expect(label()).toBe("c");
    expect(positioner().matches(":popover-open")).toBe(true);
    await expect.poll(() => positioner().matches(":popover-open")).toBe(false);
    expect(label()).toBe("");
  });

  it("closes on Escape while the pointer rests on a bar and focus is outside the chart", async () => {
    // Oracle: React Fuse, whose bar chart closes its tooltip on Escape wherever focus is.
    await mountRest();
    await pointerTo(...slotPoint(0));
    await pollFrames(() => popup()?.hasAttribute("data-open"), true);
    // The fixture's precondition: the key goes to the page, so the plot's own handler never sees it.
    expect(document.activeElement).toBe(document.body);
    await userEvent.keyboard("{Escape}");
    await pollFrames(() => popup()?.hasAttribute("data-open"), false);
  });

  it("lets an open Popover close on a press on the chart while the popup shows", async () => {
    // Oracle: the kit's Popover, which closes on a primary press outside it. A chart tooltip is
    // no modal layer, so it takes no press from the Popover.
    await mountRest({ popover: true });
    const dialog = page.getByRole("dialog", { name: "Settings panel" });
    await userEvent.click(page.getByRole("button", { name: "Settings", exact: true }));
    await pollFrames(() => dialog.query() !== null, true);
    const surface = page.getByRole("listbox");
    const position = { x: slotPoint(0)[0] - surfaceBox().left, y: slotPoint(0)[1] - surfaceBox().top };
    await userEvent.hover(surface, { position });
    await pollFrames(() => popup()?.parentElement?.matches(":popover-open"), true);
    // Focus stays on the trigger, so no focus-out can close the Popover in the press's place.
    surface.element().addEventListener("mousedown", (event) => event.preventDefault(), { once: true });
    await userEvent.click(surface, { position });
    await pollFrames(() => dialog.query() === null, true);
  });
});

const TOUCH_ROWS = [
  { name: "a", v: 40, w: 1, s: "v" },
  { name: "b", v: 30, w: 5, s: "v" },
  { name: "c", v: 20, w: 9, s: "v" },
];

const SLICES = {
  a: { label: "A", color: "chart-1" },
  b: { label: "B", color: "chart-2" },
  c: { label: "C", color: "chart-3" },
} as const satisfies ChartConfig;

/**
 * A bar, pie or scatter chart with its tooltip, in a scroller with room below it. `toggles` adds a
 * LegendToggleGroup to the bar or pie chart.
 */
const TouchFixture = Html.component({
  name: "ChartTouchScene",
  props: Schema.Struct({ kind: Schema.Literals(["bar", "pie", "scatter"]), toggles: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const shared = { selectedKey: null, locale: "en-US", intro: "none", data: TOUCH_ROWS } as const;
    const chart = {
      bar: () =>
        BarChart(h, {
          label: "Touch",
          props: { ...shared, config: CONFIG, xKey: "name" },
          view: (parts) =>
            parts.root(
              h.figure,
              parts.bar({ dataKey: "v" }),
              parts.tooltip(),
              h.props.toggles ? parts.legendToggleGroup() : null
            ),
        }),
      pie: () =>
        PieChart(h, {
          label: "Touch",
          props: { ...shared, config: SLICES, nameKey: "name", valueKey: "v" },
          view: (parts) =>
            parts.root(
              h.figure,
              parts.pie(),
              parts.tooltip(),
              h.props.toggles ? parts.legendToggleGroup() : null
            ),
        }),
      scatter: () =>
        ScatterChart(h, {
          label: "Touch",
          props: {
            data: TOUCH_ROWS,
            locale: "en-US",
            intro: "none",
            config: CONFIG,
            xKey: "w",
            yKey: "v",
            seriesKey: "s",
          },
          view: (parts) => parts.root(h.figure, parts.points({ dataKey: "v" }), parts.tooltip()),
        }),
    };
    return h.div
      .attr("style", "height:400px;overflow:auto")
      .children(h.div.attr("style", "width:320px;padding:120px 24px 1000px").children(chart[h.props.kind]()));
  },
});

describe("the popup under a touch the browser takes over", () => {
  // Each chart's plot handles its own pointers. A finger on a dial scrubs and never pans, so the
  // browser takes a dial's touch over for a pinch alone.
  it.each([
    ["bar", "a scroll", 1],
    ["pie", "a pinch", 2],
    ["scatter", "a scroll", 1],
  ] as const)("closes over a %s chart once the touch turns into %s", async (kind, _gesture, count) => {
    mountEffect((container, key) =>
      BrowserHost.mount(TouchFixture, { kind, toggles: false }, container, { key })
    );
    await nextFrames(2);
    // Just right of the center: the middle bar, the first slice and the middle point.
    const plot = surfaceBox();
    const x = plot.left + plot.width * 0.54;
    const y = plot.top + plot.height * 0.5;
    const fingers = (step: number) =>
      [
        { x, y: y - step },
        { x, y: y + 6 + step },
      ].slice(0, count);
    const open = () => popup()?.hasAttribute("data-open") ?? false;
    await withTouchscreen(async (screen) => {
      await screen.place(fingers(0));
      await pollFrames(open, true);
      for (const step of [6, 12, 18, 24, 30, 36]) await screen.move(fingers(step));
      await pollFrames(open, false);
    });
  });
});

describe("a tap on the slot whose popup Escape closed", () => {
  // Oracle: React Fuse, where a new tap ends the dismissal and opens the slot under the finger. A tap
  // also pins it, unless a LegendToggleGroup is there to take the press. The cartesian and the polar
  // surface each handle their own pointers.
  it.each([
    { kind: "bar", toggles: false },
    { kind: "bar", toggles: true },
    { kind: "pie", toggles: false },
    { kind: "pie", toggles: true },
  ] as const)("opens that slot over a $kind chart, with legend toggles: $toggles", async (props) => {
    mountEffect((container, key) => BrowserHost.mount(TouchFixture, props, container, { key }));
    await nextFrames(2);
    const plot = surfaceBox();
    // The first bar and the second, or a point in the first slice and one in the second.
    const spots = {
      bar: [
        { x: plot.left + plot.width / 6, y: plot.top + plot.height / 2 },
        { x: plot.left + plot.width / 2, y: plot.top + plot.height / 2 },
      ],
      pie: [
        { x: plot.left + plot.width * 0.8, y: plot.top + plot.height / 2 },
        { x: plot.left + plot.width * 0.3, y: plot.top + plot.height * 0.7 },
      ],
    }[props.kind];
    const [first, second] = spots;
    if (first === undefined || second === undefined) throw new Error("no spots");
    const surface = page.getByRole("listbox").element();
    const shown = () => [
      (popup()?.hasAttribute("data-open") ?? false) ? popup()?.textContent.slice(0, 1).toLowerCase() : null,
      surface.hasAttribute("data-pinned"),
    ];
    await withTouchscreen(async (screen) => {
      await screen.place([first]);
      await screen.lift();
      await pollFrames(shown, ["a", !props.toggles]);
      await pollFrames(() => surface.contains(document.activeElement), true);
      await userEvent.keyboard("{Home}{ArrowRight}");
      await pollFrames(shown, ["b", !props.toggles]);
      await userEvent.keyboard("{Escape}");
      await pollFrames(shown, [null, false]);
      await screen.place([second]);
      await screen.lift();
      await pollFrames(shown, ["b", !props.toggles]);
    });
  });
});

describe("the pinned popup", () => {
  it("places a tooltip added while the current point is already pinned, and dismisses it", async () => {
    // Oracle: React Fuse's tooltip contract, which rests the popup centered on its slot 8 px above
    // the bar, and its dismissal suite, whose pinned popup closes on a press outside the chart
    // however late its Tooltip mounted.
    await mountRest({ showTooltip: false });
    const pinned = () => document.querySelector('[data-slot="chart-surface"]')?.hasAttribute("data-pinned");
    await userEvent.click(page.getByRole("listbox"), {
      position: { x: slotPoint(0)[0] - surfaceBox().left, y: slotPoint(0)[1] - surfaceBox().top },
    });
    await pollFrames(pinned, true);
    document.querySelector<HTMLButtonElement>("#toggle-tooltip")?.click();
    await pollFrames(() => popup()?.parentElement?.matches(":popover-open"), true);
    await pollFrames(
      () => [Math.abs(placed().center - barCenter(0)) < 1, Math.abs(placed().bottom - (barTop(0) - 8)) < 1],
      [true, true]
    );
    const scroller = page.getByTestId("scroller").element();
    scroller.addEventListener("mousedown", (event) => event.preventDefault(), { once: true });
    const box = scroller.getBoundingClientRect();
    const position = { x: box.width - 30, y: 4 };
    expect(document.elementFromPoint(box.x + position.x, box.y + position.y)?.closest("figure")).toBeNull();
    await userEvent.click(scroller, { position });
    await pollFrames(() => [pinned(), positioner().matches(":popover-open")], [false, false]);
  });

  it("leaves a pinned point active after its tooltip is removed and the user presses outside", async () => {
    // Oracle: React Fuse, where the outside press belongs to the Tooltip, so a chart without one
    // keeps its pin.
    await mountRest();
    const pinned = () => document.querySelector('[data-slot="chart-surface"]')?.hasAttribute("data-pinned");
    await userEvent.click(page.getByRole("listbox"), {
      position: { x: slotPoint(0)[0] - surfaceBox().left, y: slotPoint(0)[1] - surfaceBox().top },
    });
    await pollFrames(() => [pinned(), positioner().matches(":popover-open")], [true, true]);
    document.querySelector<HTMLButtonElement>("#toggle-tooltip")?.click();
    await pollFrames(popup, null);
    const scroller = page.getByTestId("scroller").element();
    scroller.addEventListener("mousedown", (event) => event.preventDefault(), { once: true });
    await userEvent.click(scroller, { position: { x: 4, y: 4 } });
    // A press the chart took would clear the pin by the task after the next frame.
    await nextTaskAfterFrame();
    await pollFrames(pinned, true);
  });

  it("keeps a pinned popup on a press on a scrollbar beside the chart", async () => {
    // Oracle: Base UI's outside press, which React Fuse's tooltip dismisses through and which skips
    // a press on an element's scrollbar.
    // Headless Chromium hides scrollbars, so the scroller keeps a gutter for a styled one to press.
    const style = document.head.appendChild(document.createElement("style"));
    style.textContent =
      '[data-testid="scroller"] { scrollbar-gutter: stable; } [data-testid="scroller"]::-webkit-scrollbar { width: 12px; }';
    onTestFinished(() => style.remove());
    await mountRest();
    const pinned = () => document.querySelector('[data-slot="chart-surface"]')?.hasAttribute("data-pinned");
    await userEvent.click(page.getByRole("listbox"), {
      position: { x: slotPoint(0)[0] - surfaceBox().left, y: slotPoint(0)[1] - surfaceBox().top },
    });
    await pollFrames(() => [pinned(), positioner().matches(":popover-open")], [true, true]);
    const scroller = page.getByTestId("scroller").element();
    if (!(scroller instanceof HTMLElement)) throw new Error("no scroller");
    const gutter = scroller.offsetWidth - scroller.clientWidth;
    expect(gutter, "the scroller's vertical scrollbar").toBeGreaterThan(0);
    scroller.addEventListener("mousedown", (event) => event.preventDefault(), { once: true });
    await userEvent.click(scroller, { position: { x: scroller.clientWidth + gutter / 2, y: 300 } });
    // A press the chart took would clear the pin by the task after the next frame.
    await nextTaskAfterFrame();
    await pollFrames(() => [pinned(), positioner().matches(":popover-open")], [true, true]);
  });

  it("closes on a press at the start edge of a clipped right-to-left box, which has no scrollbar", async () => {
    // Oracle: Base UI's outside press, whose scrollbar check needs an overflow that scrolls.
    await mountRest();
    const pinned = () => document.querySelector('[data-slot="chart-surface"]')?.hasAttribute("data-pinned");
    await userEvent.click(page.getByRole("listbox"), {
      position: { x: slotPoint(0)[0] - surfaceBox().left, y: slotPoint(0)[1] - surfaceBox().top },
    });
    await pollFrames(() => [pinned(), positioner().matches(":popover-open")], [true, true]);
    // The clipped content overflows the box, and its border lies where an RTL scrollbar would.
    const box = document.body.appendChild(document.createElement("div"));
    onTestFinished(() => box.remove());
    box.style.cssText =
      "position:fixed;top:40px;left:20px;width:80px;height:40px;direction:rtl;overflow:hidden;border:8px solid";
    box.appendChild(document.createElement("div")).style.cssText = "height:200px;pointer-events:none";
    expect(box.scrollHeight).toBeGreaterThan(box.clientHeight);
    const offsets: number[] = [];
    box.addEventListener("pointerdown", (event) => offsets.push(event.offsetX), { once: true });
    box.addEventListener("mousedown", (event) => event.preventDefault(), { once: true });
    await userEvent.click(box, { position: { x: 2, y: 15 } });
    await pollFrames(() => offsets.map((offset) => offset <= box.offsetWidth - box.clientWidth), [true]);
    await pollFrames(() => [pinned(), positioner().matches(":popover-open")], [false, false]);
  });

  it("stays open for a keyboard click after an outside tap that made no click, and closes on a tap", async () => {
    // Oracle: the kit's `Dismissal`, where a touch press dismisses on its own click.
    await mountRest({ defaultX: "a" });
    const open = () => popup()?.hasAttribute("data-open") ?? false;
    await pollFrames(open, true);
    const action = document.body.appendChild(document.createElement("button"));
    onTestFinished(() => action.remove());
    action.textContent = "Outside action";
    action.style.cssText = "position:fixed;left:20px;top:20px";
    action.focus();
    const clicks: number[] = [];
    action.addEventListener("click", (event) => clicks.push(event.detail));
    // The first tap's touchend cancels its click.
    action.addEventListener("touchend", (event) => event.preventDefault(), { passive: false, once: true });
    const box = action.getBoundingClientRect();
    const tap = () =>
      withTouchscreen(async (screen) => {
        await screen.place([{ x: box.left + box.width / 2, y: box.top + box.height / 2 }]);
        await screen.lift();
      });
    await tap();
    await nextTaskAfterFrame();
    await pollFrames(() => [clicks, open()], [[], true]);
    await userEvent.keyboard("{Enter}");
    await pollFrames(() => clicks, [0]);
    // A press the chart took would close the popup by the task after the next frame.
    await nextTaskAfterFrame();
    await pollFrames(open, true);
    await tap();
    await pollFrames(() => [clicks.length, open()], [2, false]);
  });

  it("stays pinned on a press on the popup, which takes focus off the option", async () => {
    // Oracle: React Fuse's Tooltip documentation, where the popup stays while the pointer is in it.
    await mountRest();
    const surface = page.getByRole("listbox");
    const shown = () => [popup()?.hasAttribute("data-open"), surface.element().hasAttribute("data-pinned")];
    await userEvent.click(surface, {
      position: { x: slotPoint(0)[0] - surfaceBox().left, y: slotPoint(0)[1] - surfaceBox().top },
    });
    await pollFrames(shown, [true, true]);
    // The fixture's precondition: the option has focus, so the press below blurs it.
    await pollFrames(() => document.activeElement?.role, "option");
    await settled();
    const box = popup();
    if (box === null) throw new Error("no popup");
    await userEvent.click(box);
    await pollFrames(() => document.activeElement === document.body, true);
    await nextFrames(2);
    expect(shown()).toEqual([true, true]);
  });

  it("closes, and lets go of its slot, on a press outside the chart, and opens on the return", async () => {
    // Oracle: React Fuse's dismissal suite, which closes a pinned popup on a press outside the chart
    // and opens it when the pointer comes back.
    await mountRest();
    await pointerTo(...slotPoint(0));
    const surface = () => document.querySelector('[data-slot="chart-surface"]');
    await userEvent.click(page.getByRole("listbox"), {
      position: { x: slotPoint(0)[0] - surfaceBox().left, y: slotPoint(0)[1] - surfaceBox().top },
    });
    await pollFrames(
      () => [positioner().matches(":popover-open"), surface()?.hasAttribute("data-pinned")],
      [true, true]
    );
    // The scroller's corner, in the padding above the chart, is outside the figure. Its mousedown
    // keeps focus where it is, as a toolbar button's does, so no blur closes the popup first.
    const scroller = page.getByTestId("scroller").element();
    scroller.addEventListener("mousedown", (event) => event.preventDefault(), { once: true });
    await userEvent.click(scroller, { position: { x: 4, y: 4 } });
    await pollFrames(
      () => [positioner().matches(":popover-open"), surface()?.hasAttribute("data-pinned")],
      [false, false]
    );
    await pointerTo(...slotPoint(0));
    await pollFrames(() => popup()?.hasAttribute("data-open"), true);
  });
});

describe("a default point's popup", () => {
  it("stays shut while the plot is below the scroller's fold, and opens over c once it scrolls into view", async () => {
    await mountRest({ top: 900, defaultX: "c" });
    // The observer's first reports land in tasks after the mount's frames.
    await nextTaskAfterFrame();
    await nextFrames(4);
    expect(positioner().matches(":popover-open")).toBe(false);
    page.getByTestId("scroller").element().scrollTop = 900;
    await pollFrames(paints, true, 120);
    await settled();
    expect(label()).toBe("c");
    expect(placed().bottom).toBeCloseTo(barTop(2) - 8, 0);
  });
});

/**
 * A category name wider than the room beside the Popover's trigger, so the popup's label sets its
 * width.
 */
const LONG = "Northwind Industries Holdings AS, Hovedkontor Lysaker, bygg B";

/**
 * A 240 px chart with the tooltip over one long category, drawn inside an open Popover whose trigger
 * sits 340 px from the viewport's left edge with its popup on the left, or on the page.
 */
const CappedFixture = Html.component({
  name: "ChartTooltipCapScene",
  props: Schema.Struct({ inPopover: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: {},
  view: (h) => {
    const chart = h.div.children(
      h.button.attrs({ type: "button", id: "before-chart" }).children("before chart"),
      BarChart(h, {
        label: "Capped",
        props: {
          data: [{ name: LONG, v: 5 }],
          config: CONFIG,
          xKey: "name",
          selectedKey: null,
          locale: "en-US",
          intro: "none",
        },
        view: (parts) =>
          parts.root(h.figure.style({ width: "240px" }), parts.bar({ dataKey: "v" }), parts.tooltip()),
      })
    );
    return h.props.inPopover
      ? Popover(h, {
          props: { open: true, side: "left", initialFocus: false },
          onEmit: {
            RequestedOpen: () => undefined,
            RequestedClose: () => undefined,
            Settled: () => undefined,
          },
          view: (parts) =>
            h.div
              .style({ position: "fixed", top: "300px", left: "340px" })
              .children(
                parts.trigger({ element: h.button }).children("Details"),
                parts.content({}, parts.title(h.h2).children("Details panel"), chart)
              ),
        })
      : h.div.style({ padding: "300px 0 0 40px" }).children(chart);
  },
});

describe("the popup's width cap", () => {
  it("is as wide inside an open left-side Popover as on the page", async () => {
    // Oracle: Base UI, whose positioner writes its own --available-width, so React Fuse's popup is
    // capped by its own room and never by an ancestor popover's. The category name is wider than
    // the room beside the trigger and narrower than the viewport less the popup's 8 px insets.
    const open = async (inPopover: boolean) => {
      const { stop } = mountEffect((container, key) =>
        BrowserHost.mount(CappedFixture, { inPopover }, container, { key })
      );
      await nextFrames(2);
      document.querySelector<HTMLButtonElement>("#before-chart")?.focus();
      await tabIntoPlot();
      await pollFrames(() => popup()?.parentElement?.matches(":popover-open"), true);
      await settled();
      return stop;
    };
    const popupWidth = () => popup()?.getBoundingClientRect().width ?? Number.NaN;
    const stopPage = await open(false);
    const onPage = popupWidth();
    await stopPage();
    const stopPopover = await open(true);
    // The fixture's precondition: the popup on the page is wider than the room the kit's Popover
    // positioner measures beside its trigger.
    const popoverContent = document.querySelector('[data-slot="popover-content"]');
    const popoverRoom =
      popoverContent === null ? "" : getComputedStyle(popoverContent).getPropertyValue("--available-width");
    expect(onPage).toBeGreaterThan(Number.parseFloat(popoverRoom));
    expect(popupWidth()).toBeCloseTo(onPage, 0);
    await stopPopover();
  });
});

describe("the active dot on a Bar", () => {
  it("rides the far end of c's bar in every frame of a data update's tween, under a popup that rests above it", async () => {
    await mountRest({ dot: true });
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{ArrowRight}");
    await nextFrames(2);
    const dot = () => document.querySelector('[data-slot="chart-active-dot"] [data-slot="chart-dot"]');
    const center = () => {
      const box = dot()?.getBoundingClientRect();
      return box === undefined ? null : { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
    };
    const before = barTop(2);
    // The dot draws on the device pixel of the slot's crosshair column, within a pixel of the bar's
    // middle, and on its far end.
    const near = (a: number | null | undefined, b: number) => Math.abs((a ?? Number.NaN) - b);
    await expect.poll(() => near(center()?.y, before)).toBeLessThanOrEqual(1);
    expect(near(center()?.x, barCenter(2))).toBeLessThanOrEqual(1);
    // The roof holds the track the dot rides, the straight line through the bars' far ends, as React
    // Fuse's riders hold it. That line rises toward b's taller bar under the popup's near edge, so
    // the popup rests 8 px above where the line passes that edge.
    const { left, bottom } = placed();
    const trackAt =
      barTop(1) + ((barTop(2) - barTop(1)) * (left - barCenter(1))) / (barCenter(2) - barCenter(1));
    expect(near(bottom, trackAt - 8)).toBeLessThanOrEqual(1);
    document.querySelector<HTMLButtonElement>("#raise-c")?.click();
    const frames: { bar: number; dot: number | null }[] = [];
    await pollFrames(
      () => {
        frames.push({ bar: barTop(2), dot: center()?.y ?? null });
        return frames.length >= 40;
      },
      true,
      60
    );
    // The fixture's precondition: some frames draw c's bar between its old and new tops.
    const final = barTop(2);
    expect(frames.some(({ bar }) => bar < before - 10 && bar > final + 10)).toBe(true);
    for (const [index, frame] of frames.entries()) {
      expect(near(frame.dot, frame.bar), `the dot in frame ${String(index)}`).toBeLessThanOrEqual(1);
    }
  });
});
