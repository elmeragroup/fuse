// LiveLineChart in Chromium, over its markup and chart.css. Units under test: the live core, its
// one runtime mount and the parts, from the readings to the drawn line, the live dot, the badge,
// the axes, the keyboard walk, the pointer pick, the crosshair, the tooltip, the table and pausing,
// and what a running window costs: the renders and the DOM changes its frames make.
// Oracles, written by hand as React Fuse's live-line-chart.browser.test.tsx writes them: pixels on
// a 300 by 124 px plot whose 30 s window ends at the latest of three readings, 0 at 14:00:00, 50 at
// 14:00:10 and 100 at 14:00:20 Oslo time, which sit at 100, 200 and 300 px across, and whose domain
// [−12, 112] puts a value v at 112 − v px from the top; names, tick labels and rows by hand; and a
// MutationObserver's record of what the frames write.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { TOOLTIP_EDGE } from "@elmeragroup/fuse-core/components/chart/layout/tooltip-place";

import { nextFrames, pollFrames, useFakeFramesAt } from "../../fuse/test/animation-frames";
import { pointerAt } from "../../fuse/test/chart/marks";
import { roleNamed } from "../../fuse/test/role-named.ts";
import { switchWindowAndBack } from "../../fuse/test/window-focus";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { LiveLineChart } from "../src/chart";
import type { LiveLineChartPoint } from "../src/chart";
import { LiveCoreMessage } from "../src/internal/live-line-model";
import { LocaleProvider } from "../src/locale-provider";
import { mountEffect } from "./mount";
import { tabIntoPlot } from "./plot-tab";
import { shadowRoot } from "./shadow-root";

const NBSP = " ";

/** 14:00:00 in Oslo on 16 October 2026, under summer time. */
const NOON = Date.UTC(2026, 9, 16, 12);
const SECOND = 1_000;

const READINGS: readonly LiveLineChartPoint[] = [
  { time: NOON, value: 0 },
  { time: new Date(NOON + 10 * SECOND), value: 50 },
  { time: NOON + 20 * SECOND, value: 100 },
];

/** Three readings that end at mount, so the window that ends at the clock shows them. */
const recentReadings = (): readonly LiveLineChartPoint[] => {
  const now = Date.now();
  return [
    { time: now - 20 * SECOND, value: 0 },
    { time: now - 10 * SECOND, value: 50 },
    { time: now, value: 100 },
  ];
};

/** The feeds a scene swaps between, by name. A case sets "recent" before it mounts. */
const feeds = new Map<string, readonly LiveLineChartPoint[]>([
  ["three", READINGS],
  // A minute on, with none of the three readings left.
  ["moved", [{ time: NOON + 80 * SECOND, value: 7 }]],
  ["empty", []],
  ["zero", [{ time: NOON, value: 0 }]],
  ["fraction", [{ time: NOON, value: 0.3 }]],
  ["price", [{ time: NOON, value: -0.5 }]],
  ["large", [{ time: NOON, value: 12_345 }]],
  ["huge", [{ time: NOON, value: 1_234_567_890_123 }]],
]);

const Body = Schema.Literals([
  "default",
  "readout",
  "axes",
  "late-axis",
  "own-formats",
  "two-formats",
  "formatted",
  "badge",
  "observed",
  "phone",
]);
type Body = typeof Body.Type;

const SceneModel = Schema.Struct({
  data: Schema.String,
  paused: Schema.Boolean,
  value: Schema.NullOr(Schema.Finite),
  digits: Schema.Finite,
  curve: Schema.Literals(["linear", "step"]),
  area: Schema.Boolean,
  name: Schema.String,
  lead: Schema.Literals(["none", "same", "other"]),
});

const Scene = UiSchema.TaggedEnum({
  SetData: { data: Schema.String },
  SetPaused: { paused: Schema.Boolean },
  SetValue: { value: Schema.NullOr(Schema.Finite) },
  SetDigits: { digits: Schema.Finite },
  SetStep: {},
  ShowArea: {},
  Renamed: {},
  SetLead: { lead: Schema.Literals(["none", "same", "other"]) },
});

const SceneProps = Schema.Struct({
  body: Body,
  value: Schema.NullOr(Schema.Finite),
  digits: Schema.Finite,
  width: Schema.Finite,
  data: Schema.String,
  paused: Schema.Boolean,
  windowMs: Schema.Finite,
});
type SceneProps = typeof SceneProps.Type;

/** How often the chart's view ran, which a frame of a running window leaves alone. */
let renders = 0;

/** The buttons a case presses, by id, each with the message it sends. */
const ACTIONS = [
  ["data-three", Scene.SetData({ data: "three" })],
  ["data-moved", Scene.SetData({ data: "moved" })],
  ["data-empty", Scene.SetData({ data: "empty" })],
  ["data-recent", Scene.SetData({ data: "recent" })],
  ["data-later", Scene.SetData({ data: "later" })],
  ["pause", Scene.SetPaused({ paused: true })],
  ["run", Scene.SetPaused({ paused: false })],
  ["value-12345", Scene.SetValue({ value: 12_345 })],
  ["value-7", Scene.SetValue({ value: 7 })],
  ["value-87", Scene.SetValue({ value: 87 })],
  ["value-none", Scene.SetValue({ value: null })],
  ["digits-0", Scene.SetDigits({ digits: 0 })],
  ["digits-1", Scene.SetDigits({ digits: 1 })],
  ["curve-step", Scene.SetStep()],
  ["area-on", Scene.ShowArea()],
  ["rename", Scene.Renamed()],
  ["lead-none", Scene.SetLead({ lead: "none" })],
  ["lead-same", Scene.SetLead({ lead: "same" })],
  ["lead-other", Scene.SetLead({ lead: "other" })],
] as const;

/** A live line chart with no axes in Oslo, so its plot is its whole frame at 124 px tall, in Bokmål. */
const LiveScene = Html.component({
  name: "LiveScene",
  props: SceneProps,
  model: SceneModel,
  message: Scene,
}).make({
  init: ({ props }) => ({
    data: props.data,
    paused: props.paused,
    value: props.value,
    digits: props.digits,
    curve: "linear" as const,
    area: false,
    name: "Pris",
    lead: "none" as const,
  }),
  update: {
    SetData: ($, { data }) => $.evolve({ data: () => data }),
    SetPaused: ($, { paused }) => $.evolve({ paused: () => paused }),
    SetValue: ($, { value }) => $.evolve({ value: () => value }),
    SetDigits: ($, { digits }) => $.evolve({ digits: () => digits }),
    SetStep: ($) => $.evolve({ curve: () => "step" as const }),
    ShowArea: ($) => $.evolve({ area: () => true }),
    Renamed: ($) => $.evolve({ name: () => "Spot" }),
    SetLead: ($, { lead }) => $.evolve({ lead: () => lead }),
  },
  view: (h, model) =>
    h.div.children(
      ...ACTIONS.map(([id, message]) =>
        h.button.key(id).attrs({ type: "button", id }).on("click", message).children(id)
      ),
      h.button.attr("type", "button").children("før"),
      LocaleProvider(h, {
        props: { locale: "nb-NO", timeZone: "Europe/Oslo" },
        view: () =>
          h.div.attr("style", `width:${String(h.props.width)}px`).children(
            LiveLineChart(h, {
              label: "Spotpris nå",
              props: {
                data: feeds.get(model.data) ?? [],
                value: model.value ?? undefined,
                // A phone's chart names a long series, so its tooltip is wider than its plot.
                label: h.props.body === "phone" ? "Spotpris med nettleie og avgifter" : model.name,
                valueFormat: { minimumFractionDigits: model.digits, maximumFractionDigits: model.digits },
                paused: model.paused,
                windowMs: h.props.windowMs,
              },
              view: (live) => {
                renders += 1;
                const root = h.figure.attr("style", "--chart-plot-height:124px");
                switch (h.props.body) {
                  case "default":
                    return live.root(
                      root,
                      live.line({ curve: "linear" }),
                      live.liveDot(),
                      live.crosshair(),
                      live.tooltip(),
                      live.table()
                    );
                  case "readout":
                    return live.root(root, live.line({ curve: "linear" }), live.badge(), live.tooltip());
                  case "late-axis":
                    return live.root(root, live.badge(), model.lead === "none" ? null : live.yAxis());
                  case "axes":
                    return live.root(root, live.grid(), live.yAxis(), live.xAxis());
                  case "own-formats":
                    return live.root(
                      root,
                      live.yAxis({ format: { minimumFractionDigits: 1 } }),
                      live.xAxis({ format: { minute: "2-digit", second: "2-digit" } })
                    );
                  case "two-formats":
                    // A hidden value axis before the shown one on its side, in Root's format or its
                    // own, as a consumer swaps two axes at a breakpoint.
                    return live.root(
                      root,
                      model.lead === "none"
                        ? null
                        : live.yAxis({
                            element: h.div.attr("style", "display:none"),
                            format: model.lead === "other" ? { minimumFractionDigits: 1 } : undefined,
                          }),
                      live.yAxis()
                    );
                  case "formatted":
                    return live.root(root, live.yAxis({ format: { maximumFractionDigits: 1 } }));
                  case "badge":
                    return live.root(root, live.badge());
                  case "phone":
                    return live.root(root, live.yAxis(), live.line({ curve: "linear" }), live.tooltip());
                  case "observed":
                    return live.root(
                      root,
                      model.area ? live.area({ curve: model.curve }) : null,
                      live.line({ curve: model.curve })
                    );
                }
              },
            })
          ),
      })
    ),
});

const mountLive = (scene: Partial<SceneProps> = {}, parent?: ParentNode) => {
  const props: SceneProps = {
    body: "default",
    value: null,
    digits: 0,
    width: 300,
    data: "three",
    paused: true,
    windowMs: 30_000,
    ...scene,
  };
  const { host } = mountEffect(
    (container, key) => BrowserHost.mount(LiveScene, props, container, { key }),
    parent
  );
  return host;
};

/** Presses a scene button without moving focus, as an update from elsewhere does. */
const press = (id: (typeof ACTIONS)[number][0]) => {
  document.getElementById(id)?.click();
};

/**
 * Waits until the work the page can run now has drained. Effect UI renders in posted tasks, and a
 * background-priority task runs only once no task of higher priority is runnable. Under faked
 * frames a test waits this way, because `expect.poll` would move the fake frame clock.
 */
const drained = () => scheduler.postTask(() => undefined, { priority: "background" });

const axisSizer = (host: HTMLElement) =>
  [...host.querySelectorAll('[data-slot="chart-y-axis"] [data-slot="chart-axis-sizer"] > *')].map(
    (label) => label.textContent
  );

const valueTicks = (host: HTMLElement) => [
  ...host.querySelectorAll('[data-slot="chart-y-tick"]:not([data-leaving])'),
];

const labelsOf = (host: HTMLElement) => valueTicks(host).map((tick) => tick.textContent);

/** The line's `d`. The line is aria-hidden plot output, so its slot is the only locator. */
const lineD = (host: HTMLElement) =>
  host.querySelector('[data-slot="live-line-chart-line-path"]')?.getAttribute("d") ?? null;

/** The live dot's place. The dot is aria-hidden plot output, so its slot is the only locator. */
const dotAt = (host: HTMLElement) =>
  host.querySelector('[data-slot="live-line-chart-live-dot"] > g')?.getAttribute("transform") ?? null;

/** The crosshair's ring's place, or null while it hides. It is aria-hidden plot output. */
const crosshairAt = (host: HTMLElement) => {
  const group = host.querySelector('[data-slot="live-line-chart-crosshair"] > g');
  if (group === null || group.hasAttribute("data-hidden")) return null;
  return group.querySelector('[data-slot="chart-dot"]')?.getAttribute("transform") ?? null;
};

/** The tooltip's text, or null while it is closed. The popup is aria-hidden, so its slot locates it. */
const tooltipText = (host: HTMLElement) =>
  host.querySelector('[data-slot="live-line-chart-tooltip"] [data-slot="chart-tooltip"]')?.textContent ??
  null;

/** The focused option's name, position and set size. */
const focused = (): readonly [string | null, string | null, string | null] => {
  const element = document.activeElement;
  return [
    element?.getAttribute("aria-label") ?? null,
    element?.getAttribute("aria-posinset") ?? null,
    element?.getAttribute("aria-setsize") ?? null,
  ];
};

/**
 * Presses a walk key and waits for focus to land on the option the step mounts. Every option takes
 * the active reading's name, and the runtime writes its position on the option it leaves, so only
 * the focused element tells the new option from the old one.
 */
const walkTo = async (key: string, expected: ReturnType<typeof focused>) => {
  const left = document.activeElement;
  await userEvent.keyboard(key);
  await expect.poll(() => (document.activeElement === left ? null : focused())).toEqual(expected);
};

const enterChart = async () => {
  await userEvent.click(page.getByRole("button", { name: "før" }));
  await tabIntoPlot();
};

describe("LiveLineChart", () => {
  it("draws the window's readings and puts the live dot on the right edge at the latest value", async () => {
    const host = mountLive();
    await expect.poll(() => lineD(host)).toBe("M100,112L200,62L300,12");
    expect(dotAt(host)).toBe("translate(300 12)");
  });

  it("labels the paused window's round times and the domain's nice values, less the ticks at rest in a fade", async () => {
    // A 400 px chart steps the time axis 10 s, and leaves out the ticks on the plot's edges, inside
    // the 40 px fades. The domain [−12, 112] ticks every 20 from 0 to 100, and 0 and 100 sit 12 px
    // inside the 16 px fades, so the axis and the grid leave them out.
    const host = mountLive({ body: "axes", width: 400 });
    const xTicks = () =>
      [...host.querySelectorAll<HTMLElement>('[data-slot="chart-x-axis"] [data-slot="chart-x-tick"]')].map(
        (tick) => [tick.textContent, Number.parseFloat(tick.style.getPropertyValue("--chart-at"))] as const
      );
    await expect.poll(() => xTicks().length).toBe(2);
    const ticks = xTicks();
    expect(ticks.map(([label]) => label)).toEqual(["14:00:00", "14:00:10"]);
    const places = [1 / 3, 2 / 3];
    for (const [index, [, at]] of ticks.entries()) expect(at).toBeCloseTo(places[index] ?? Number.NaN, 9);
    const yTicks = [
      ...host.querySelectorAll('[data-slot="chart-y-axis"] [data-part="ticks"] [data-slot="chart-y-tick"]'),
    ].map((tick) => tick.textContent);
    expect(yTicks).toEqual(["20", "40", "60", "80"]);
    expect(host.querySelectorAll('[data-slot="chart-grid-line"]')).toHaveLength(4);
  });

  it("scrolls past successive minima without rendering the reading feed", async () => {
    const step = useFakeFramesAt(NOON);
    const data = Array.from({ length: 101 }, (_, index) => ({
      time: NOON - 1600 + index * 16,
      value: index / 1000,
    }));
    feeds.set("scroll", data);
    const host = mountLive({ data: "scroll", paused: false, windowMs: 1600 });
    await drained();
    expect(lineD(host)).toBeTruthy();
    const before = lineD(host);
    using showed = vi.spyOn(LiveCoreMessage, "ShowedFeed");
    for (let frame = 1; frame <= 100; frame += 1) {
      vi.mocked(Date.now).mockReturnValue(NOON + frame * 16);
      step(1);
    }
    expect(lineD(host)).not.toBe(before);
    expect(showed).toHaveBeenCalledTimes(0);
  });

  it.each([0, 1])("pauses %i frames after a precision change with printable ticks", async (frames) => {
    const step = useFakeFramesAt(NOON);
    const host = mountLive({ body: "axes", data: "price", digits: 1, paused: false });
    await drained();
    expect(labelsOf(host)).toEqual(["−0,6", "−0,5", "−0,4"]);
    press("digits-0");
    await drained();
    expect(axisSizer(host)).toEqual(["−2", "−1", "0", "1"]);
    step(frames);
    press("pause");
    await drained();
    expect(labelsOf(host)).toEqual(["−1", "0"]);
    expect(host.querySelectorAll('[data-slot="chart-grid-line"]:not([data-leaving])')).toHaveLength(2);
  });

  it("keeps minus signs inside the figure when a pause freezes a wider domain", async () => {
    const step = useFakeFramesAt(NOON);
    const host = mountLive({ body: "axes", data: "fraction", paused: false });
    await drained();
    expect(labelsOf(host)).toEqual(["−1", "0", "1"]);
    press("digits-1");
    await drained();
    expect(axisSizer(host)).toContain("0,3");
    step(1);
    press("pause");
    await drained();
    expect(labelsOf(host)).toEqual(["−1,0", "0,0", "1,0"]);
    const left = roleNamed("figure", "Spotpris nå").getBoundingClientRect().left;
    const overflow = Math.max(0, ...valueTicks(host).map((tick) => left - tick.getBoundingClientRect().left));
    expect(overflow).toBe(0);
  });

  it("sizes a newly mounted axis from readings that changed while it was absent", async () => {
    const step = useFakeFramesAt(NOON);
    const host = mountLive({ body: "late-axis", data: "large", paused: false });
    const badge = () =>
      host.querySelector('[data-slot="live-line-chart-badge"] [data-slot="chart-axis-sizer"] > *')
        ?.textContent;
    await drained();
    expect(badge()).toBe(`12${NBSP}345`);
    press("data-moved");
    await drained();
    step(1);
    await drained();
    expect(badge()).toBe("7");
    step(100);
    press("lead-same");
    await drained();
    expect(labelsOf(host)).toEqual(["6", "7", "8"]);
    expect(axisSizer(host)).toEqual(["5", "6", "7", "8", "9"]);
  });

  it("keeps the paused reading and its distinct tip in the fit across format changes", async () => {
    const host = mountLive({ body: "axes", data: "zero", value: 7 });
    await expect.poll(() => labelsOf(host)).toEqual(["2", "4", "6"]);
    press("digits-1");
    await expect.poll(() => labelsOf(host)).toEqual(["2,0", "4,0", "6,0"]);
    expect(axisSizer(host)).toEqual(["0,0", "2,0", "4,0", "6,0"]);
    press("digits-0");
    await expect.poll(() => labelsOf(host)).toEqual(["2", "4", "6"]);
  });

  it("sizes the retained domain when precision changes during a gap", async () => {
    const host = mountLive({ body: "axes", data: "large", digits: 1, paused: false });
    await expect.poll(() => labelsOf(host)).toHaveLength(4);
    press("data-empty");
    await expect.poll(() => page.getByRole("option").all()).toHaveLength(0);
    press("digits-0");
    await expect.poll(() => labelsOf(host)).toEqual(["11 500", "12 000", "12 500", "13 000"]);
    await expect.poll(() => axisSizer(host)).toEqual(["11 500", "12 000", "12 500", "13 000", "13 500"]);
  });

  it("updates the paused axis and grid at the new precision without taking new readings", async () => {
    const host = mountLive({ body: "axes", data: "moved", digits: 1 });
    await expect.poll(() => labelsOf(host)).toEqual(["6,6", "6,8", "7,0", "7,2", "7,4"]);
    press("data-three");
    press("digits-0");
    await expect.poll(() => labelsOf(host).toSorted()).toEqual(["6", "7", "8"]);
    expect(host.querySelectorAll('[data-slot="chart-grid-line"]:not([data-leaving])')).toHaveLength(3);
  });

  it("prints each axis in its own format over Root's", async () => {
    // The same window as above: time ticks at 14:00:00 and 14:00:10 and value ticks from 20 to 80,
    // printed as minutes and seconds and with one decimal in Bokmål, where Root prints none.
    const host = mountLive({ body: "own-formats", width: 400 });
    const labels = (axis: string) =>
      [...host.querySelectorAll(`[data-slot="chart-${axis}-axis"] [data-slot="chart-${axis}-tick"]`)].map(
        (tick) => tick.textContent
      );
    await expect.poll(() => labels("x").length).toBeGreaterThan(0);
    const own = { x: ["00:00", "00:10"], y: ["20,0", "40,0", "60,0", "80,0"] };
    expect({ x: labels("x"), y: labels("y") }).toEqual(own);
    // New words for Root: the axes keep their own formats, where Root's would print 20 and 14:00:00.
    const before = renders;
    press("digits-1");
    await expect.poll(() => renders).toBeGreaterThan(before);
    await nextFrames(2);
    expect({ x: labels("x"), y: labels("y") }).toEqual(own);
  });

  it("holds a value axis's widest label while axes before it on its side come and go, and starts over in another format", async () => {
    // The domain [−12, 112] ticks every 20 from 0 to 100, and the shown axis's sizer prints those.
    const host = mountLive({ body: "two-formats" });
    const axes = () => [...host.querySelectorAll<HTMLElement>('[data-slot="chart-y-axis"]')];
    const labels = (axis: Element | undefined) =>
      new Set(
        [...(axis?.querySelectorAll(':scope > [data-slot="chart-axis-sizer"] > *') ?? [])].map(
          (label) => label.textContent
        )
      );
    const shown = () => axes().at(-1);
    const width = () => shown()?.getBoundingClientRect().width ?? Number.NaN;
    await expect.poll(() => labels(shown())).toEqual(new Set(["0", "20", "40", "60", "80", "100"]));
    const wide = width();
    // Root prints whole numbers, so the domain leaves two whole steps on each side of 7.
    // The sizer prints every integer from 5 to 9 and keeps 100 to hold the column's width.
    const held = new Set(["5", "6", "7", "8", "9", "100"]);
    press("data-moved");
    press("run");
    await expect.poll(() => labels(shown())).toEqual(held);
    // The sizer targets 7 before the tip gets there. Pause only once the axis has settled too.
    await pollFrames(() => labelsOf(host).toSorted(), ["6", "7", "8"], 120);
    expect(width()).toBe(wide);
    // A hidden axis in the same format arrives before it.
    press("lead-same");
    await expect.poll(() => axes()).toHaveLength(2);
    expect(labels(shown())).toEqual(held);
    expect(width()).toBe(wide);
    // The hidden axis prints the shared ticks with one decimal in its own format.
    press("lead-other");
    await expect.poll(() => labels(axes()[0])).toEqual(new Set(["5,0", "6,0", "7,0", "8,0", "9,0"]));
    expect(labels(shown())).toEqual(held);
    expect(width()).toBe(wide);
    press("pause");
    // The paused chart runs no frame, so once the sizers report, nothing renders it again. Two
    // sizers that reset each other render it on every frame and never go quiet for ten.
    let quiet = 0;
    let seen = renders;
    await pollFrames(() => {
      quiet = renders === seen ? quiet + 1 : 0;
      seen = renders;
      return quiet >= 10;
    }, true);
    // The axis in another format goes.
    press("lead-none");
    await expect.poll(() => axes()).toHaveLength(1);
    expect(labels(shown())).toEqual(held);
    expect(width()).toBe(wide);
    // The decimal domain spans 6.3 to 7.7. Switching back must not restore the old widest label.
    press("digits-1");
    await expect
      .poll(() => labels(shown()))
      .toEqual(new Set(["6,4", "6,6", "6,8", "7,0", "7,2", "7,4", "7,6"]));
    press("digits-0");
    await expect.poll(() => labels(shown())).toEqual(new Set(["5", "6", "7", "8", "9"]));
    expect(width()).toBeLessThan(wide);
  });
});

describe("the readout", () => {
  it("walks the window's readings from the latest, with the tooltip on the walked one, and Escape dismisses it", async () => {
    const host = mountLive();
    await expect.poll(() => lineD(host)).not.toBeNull();
    await enterChart();
    expect(roleNamed("listbox", "Spotpris nå, datapunkter")).not.toBeNull();
    expect(focused()).toEqual([`kl.${NBSP}14:00:20, Pris: 100`, "3", "3"]);
    await walkTo("{ArrowLeft}", [`kl.${NBSP}14:00:10, Pris: 50`, "2", "3"]);
    await expect.poll(() => tooltipText(host)).toBe("14:00:10Pris50");
    // The paused chart runs no frame, and the step still draws the crosshair on the reading.
    expect(crosshairAt(host)).toBe("translate(200 62)");
    await walkTo("{Home}", [`kl.${NBSP}14:00:00, Pris: 0`, "1", "3"]);
    // The walk stops at its ends.
    await userEvent.keyboard("{ArrowLeft}");
    expect(focused()[1]).toBe("1");
    await walkTo("{End}", [`kl.${NBSP}14:00:20, Pris: 100`, "3", "3"]);
    // The handoff draws the stepped option beside the one it leaves, and the focus that lands on
    // it prunes the old one in the next render.
    await expect.poll(() => page.getByRole("option").all()).toHaveLength(1);
    await expect.poll(() => tooltipText(host)).toBe("14:00:20Pris100");
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => tooltipText(host)).toBeNull();
    expect(document.activeElement?.getAttribute("role")).toBe("option");
    expect(document.activeElement?.getAttribute("aria-selected")).toBe("false");
  });

  it("walks on from the reading it left when the window loses focus and gets it back", async () => {
    const host = mountLive();
    await expect.poll(() => lineD(host)).not.toBeNull();
    await enterChart();
    await walkTo("{Home}", [`kl.${NBSP}14:00:00, Pris: 0`, "1", "3"]);
    const option = document.activeElement;
    if (option === null) throw new Error("no focused option");
    switchWindowAndBack(option);
    await nextFrames(1);
    expect(document.activeElement).toBe(option);
    await walkTo("{ArrowRight}", [`kl.${NBSP}14:00:10, Pris: 50`, "2", "3"]);
  });

  it("opens the tooltip on the focused reading and walks it with the keys inside a shadow root", async () => {
    const host = mountLive({}, shadowRoot());
    await expect.poll(() => lineD(host)).not.toBeNull();
    host.querySelector<HTMLElement>('[role="option"]')?.focus();
    await pollFrames(() => tooltipText(host), "14:00:20Pris100");
    await userEvent.keyboard("{ArrowLeft}");
    await pollFrames(() => tooltipText(host), "14:00:10Pris50");
  });

  it("stands the crosshair at the pointer, picks the nearest reading and lets go when the pointer leaves", async () => {
    // At 160 px the line runs 60 % of the way from 0 at 100 px to 50 at 200 px, so the ring sits on
    // 30, 112 − 30 = 82 px down, and the reading at 200 px is the nearest.
    const host = mountLive();
    await expect.poll(() => lineD(host)).not.toBeNull();
    const box = roleNamed("listbox", "Spotpris nå, datapunkter").getBoundingClientRect();
    await pointerAt(box.left + 160, box.top + 60);
    await expect.poll(() => crosshairAt(host)).toBe("translate(160 82)");
    // The mount draws the crosshair, and the tooltip prints in the render its report brings.
    await expect.poll(() => tooltipText(host)).toBe("14:00:10Pris50");
    await pointerAt(box.left + 110, box.top + 60);
    await expect.poll(() => tooltipText(host)).toBe("14:00:00Pris0");
    await userEvent.hover(page.getByRole("button", { name: "før" }));
    await expect.poll(() => tooltipText(host)).toBeNull();
  });

  // A phone at 200% text: the value axis leaves the plot narrower than the popup. Oracle: the
  // viewport less the 8 px tooltip edge, which an anchored chart tooltip keeps.
  const PHONE = { width: 375, height: 667 } as const;
  it.each([
    ["ltr", 0.02],
    ["ltr", 0.98],
    ["rtl", 0.02],
    ["rtl", 0.98],
  ] as const)(
    "keeps a popup wider than the plot inside a 375 px viewport, %s at %s of the plot",
    async (dir, at) => {
      await page.viewport(PHONE.width, PHONE.height);
      document.documentElement.style.fontSize = "200%";
      document.documentElement.dir = dir;
      onTestFinished(async () => {
        document.documentElement.style.fontSize = "";
        document.documentElement.dir = "";
        await page.viewport(414, 896);
      });
      const host = mountLive({ body: "phone", width: 343 });
      await expect.poll(() => lineD(host)).not.toBeNull();
      const plot = host.querySelector('[data-slot="chart-plot"]');
      if (plot === null) throw new Error("the plot is missing");
      const box = plot.getBoundingClientRect();
      await pointerAt(box.left + box.width * at, box.top + 60);
      await expect.poll(() => tooltipText(host)).not.toBeNull();
      const popup = host.querySelector<HTMLElement>(
        '[data-slot="live-line-chart-tooltip"] [data-slot="chart-tooltip"]'
      );
      if (popup === null) throw new Error("the tooltip did not open");
      // The entrance zoom ends before the popup is read at its own size.
      await Promise.allSettled(popup.getAnimations().map((animation) => animation.finished));
      await nextFrames(1);
      const rect = popup.getBoundingClientRect();
      expect(rect.width).toBeGreaterThan(box.width);
      expect(rect.left).toBeGreaterThanOrEqual(TOOLTIP_EDGE);
      expect(rect.right).toBeLessThanOrEqual(PHONE.width - TOOLTIP_EDGE);
      expect(document.documentElement.scrollWidth).toBe(document.documentElement.clientWidth);
      // The value keeps one line, and the popup shows all its rows.
      expect(popup.querySelector('[data-slot="chart-tooltip-value"]')?.getClientRects()).toHaveLength(1);
      expect(popup.scrollHeight).toBe(popup.clientHeight);
    }
  );

  it("names what a paused plot shows while the feed moves on and drops the shown readings", async () => {
    const host = mountLive({ body: "readout" });
    await expect.poll(() => lineD(host)).not.toBeNull();
    await enterChart();
    await userEvent.keyboard("{ArrowLeft}");
    await expect.poll(() => tooltipText(host)).toBe("14:00:10Pris50");
    const held = lineD(host);
    press("data-moved");
    await nextFrames(2);
    expect(lineD(host)).toBe(held);
    expect(tooltipText(host)).toBe("14:00:10Pris50");
    expect(focused()).toEqual([`kl.${NBSP}14:00:10, Pris: 50`, "2", "3"]);
    const badge = host.querySelector('[data-slot="live-line-chart-badge"] [data-slot="chart-axis-sizer"]');
    expect(badge?.textContent).toBe("100");
  });

  it("lists the window's readings newest first in the table", async () => {
    mountLive();
    await userEvent.click(page.getByRole("button", { name: "Vis som tabell" }));
    const table = roleNamed("table", "Spotpris nå, 3 punkter");
    const rows = [...table.querySelectorAll("tbody tr")].map((row) =>
      [...row.children].map((cell) => cell.textContent)
    );
    // Each time cell shows the clock and speaks it with "kl.".
    expect(rows).toEqual([
      [`14:00:20kl.${NBSP}14:00:20`, "100"],
      [`14:00:10kl.${NBSP}14:00:10`, "50"],
      [`14:00:00kl.${NBSP}14:00:00`, "0"],
    ]);
  });
});

describe("live motion", () => {
  it("never breaks the badge's number across lines", async () => {
    // A 90 px frame leaves the pill less room than "1 234 567 890 123" takes on one line.
    const host = mountLive({ body: "badge", data: "huge", width: 90 });
    const pill = () => host.querySelector('[data-slot="live-line-chart-badge"] > [data-part="pill"]');
    const digitTops = () =>
      [...(pill()?.querySelectorAll('[data-part="digit"]') ?? [])].map(
        (digit) => digit.getBoundingClientRect().top
      );
    await expect.poll(() => digitTops().length).toBe(13);
    expect(new Set(digitTops()).size).toBe(1);
  });

  it("badges the latest value, Root's value wins, and the column holds the widest value until the format changes", async () => {
    feeds.set("recent", recentReadings());
    const host = mountLive({ body: "badge", data: "recent", paused: false });
    const sizer = () =>
      host.querySelector('[data-slot="live-line-chart-badge"] [data-slot="chart-axis-sizer"]');
    const width = () => sizer()?.getBoundingClientRect().width ?? Number.NaN;
    await expect.poll(() => sizer()?.textContent).toBe("100");
    press("value-87");
    // The sizer prints the value now first, and keeps 100 while it is the wider.
    await expect.poll(() => sizer()?.textContent).toBe("87100");
    press("value-12345");
    await expect.poll(() => sizer()?.textContent).toBe(`12${NBSP}345`);
    const wide = width();
    // Record the width after each batch of DOM changes so a temporary shrink cannot escape the
    // final width check.
    const widths = new Set<number>();
    const commits = new MutationObserver(() => widths.add(width()));
    commits.observe(host, { childList: true, subtree: true, characterData: true });
    press("value-7");
    await expect.poll(() => sizer()?.firstElementChild?.textContent).toBe("7");
    expect(width()).toBe(wide);
    // A feed that empties for a while keeps the widest value it printed.
    press("value-none");
    press("data-empty");
    await expect
      .poll(() => host.querySelector('[data-slot="live-line-chart-badge"] > [data-part="pill"]'))
      .toBeNull();
    press("data-recent");
    press("value-7");
    await expect.poll(() => sizer()?.firstElementChild?.textContent).toBe("7");
    expect(width()).toBe(wide);
    commits.disconnect();
    expect(widths).toEqual(new Set([wide]));
    press("digits-1");
    await expect.poll(() => sizer()?.textContent).toBe("7,0");
    expect(width()).toBeLessThan(wide);
  });

  it("stops the live dot's ping while paused", async () => {
    feeds.set("recent", recentReadings());
    const host = mountLive({ data: "recent", paused: false });
    const ping = () => {
      const ring = host.querySelector('[data-slot="live-line-chart-live-dot"] [data-part="ping"]');
      return ring === null ? null : getComputedStyle(ring).animationName;
    };
    await expect.poll(ping).toBe("chart-ping");
    press("pause");
    await expect.poll(ping).toBe("none");
  });

  it("scrolls the window with no render and no node added outside the tick lists, and renders a new reading", async () => {
    // A 6 s window over a 400 px plot steps its time ticks a second or two apart, so the run sees
    // ticks enter and leave. The frames write attributes on nodes the view drew, and add or drop
    // nodes only in the grid's and the axes' tick lists, which the runtime keeps and the view leaves
    // empty, so the runtime's observer, which skips those lists, has nothing to redraw.
    feeds.set("recent", recentReadings());
    const host = mountLive({ body: "axes", data: "recent", paused: false, width: 400, windowMs: 6_000 });
    await expect.poll(() => host.querySelectorAll('[data-slot="chart-y-tick"]').length).toBeGreaterThan(0);
    await nextFrames(10);
    const frame = host.querySelector('[data-slot="chart-frame"]');
    if (frame === null) throw new Error("the frame is missing");
    const records: MutationRecord[] = [];
    // The runtime's own observer's options: node changes anywhere, and the attributes it reads.
    const observer = new MutationObserver((batch) => {
      records.push(...batch);
    });
    observer.observe(frame, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ["data-chart-curve", "data-chart-format", "data-chart-sizer"],
    });
    let written = 0;
    const writes = new MutationObserver((batch) => {
      written += batch.length;
    });
    writes.observe(frame, { subtree: true, attributes: true });
    const inTickLists = (record: MutationRecord) =>
      record.type === "childList" &&
      record.target instanceof Element &&
      record.target.matches(
        '[data-slot="chart-grid"][data-live], [data-slot="chart-x-axis"][data-live], [data-slot="chart-y-axis"][data-live] > [data-part="ticks"]'
      );
    const before = renders;
    // At least 180 frames, and on until a tick has entered and one has left the time axis.
    let frames = 0;
    const crossed = () => {
      const changes = records.filter(inTickLists);
      return (
        changes.some((record) => record.addedNodes.length > 0) &&
        changes.some((record) => record.removedNodes.length > 0)
      );
    };
    while (frames < 180 || (!crossed() && frames < 900)) {
      await nextFrames(10);
      frames += 10;
    }
    observer.disconnect();
    writes.disconnect();
    const outside = records.filter((record) => !inTickLists(record));
    expect(crossed()).toBe(true);
    expect({ renders: renders - before, outside: outside.length }).toEqual({ renders: 0, outside: 0 });
    expect(written).toBeGreaterThan(frames);
    // A new reading renders the chart twice: the props, then the feed the clock shows.
    const latest = feeds.get("recent")?.at(-1);
    feeds.set("later", [...(feeds.get("recent") ?? []), { time: Number(latest?.time ?? 0) + 1, value: 50 }]);
    const settled = renders;
    press("data-later");
    await nextFrames(10);
    expect(renders - settled).toBeGreaterThan(0);
    expect(renders - settled).toBeLessThanOrEqual(3);
  });

  it("keeps a y axis with its own format's tick nodes while a running window's domain holds", async () => {
    feeds.set("recent", recentReadings());
    const host = mountLive({ body: "formatted", data: "recent", paused: false });
    await expect.poll(() => host.querySelectorAll('[data-slot="chart-y-tick"]').length).toBeGreaterThan(0);
    await nextFrames(10);
    const ticks = host.querySelector('[data-slot="chart-y-axis"][data-live] > [data-part="ticks"]');
    if (ticks === null) throw new Error("the y ticks are missing");
    let records = 0;
    const observer = new MutationObserver((batch) => {
      records += batch.length;
    });
    observer.observe(ticks, { childList: true });
    // A second of frames inside the 30 s window, whose three readings keep the domain at 0 to 100.
    await nextFrames(60);
    observer.disconnect();
    expect(records).toBe(0);
  });

  it("keeps a y axis with its own format's tick nodes when Root's name changes", async () => {
    const host = mountLive({ body: "formatted" });
    const ticks = () => [...host.querySelectorAll('[data-slot="chart-y-axis"] [data-part="ticks"] > *')];
    await expect.poll(() => ticks().length).toBeGreaterThan(0);
    await nextFrames(5);
    const before = ticks();
    const settled = renders;
    press("rename");
    await expect.poll(() => renders).toBeGreaterThan(settled);
    await nextFrames(5);
    expect(ticks().every((tick, index) => tick === before[index])).toBe(true);
    expect(ticks()).toHaveLength(before.length);
  });

  it("draws a curve changed and a part added on a paused chart, which runs no frame", async () => {
    // The step curve turns halfway between readings: at 150 px from 112 to 62 px down, and at
    // 250 px from 62 to 12 px down.
    const host = mountLive({ body: "observed" });
    await expect.poll(() => lineD(host)).toBe("M100,112L200,62L300,12");
    // The plot's first resize report draws once more; past it, only the view's change can redraw.
    await nextFrames(5);
    press("curve-step");
    await expect.poll(() => lineD(host)).toBe("M100,112L150,112L150,62L250,62L250,12L300,12");
    press("area-on");
    await expect
      .poll(() => host.querySelector('[data-slot="live-line-chart-area-path"]')?.getAttribute("d") ?? "")
      .toMatch(/^M100,112L150,112L150,62L250,62L250,12L300,12/u);
  });
});
