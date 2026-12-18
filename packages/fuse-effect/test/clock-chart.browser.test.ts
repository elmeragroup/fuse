// ClockChart in Chromium, over its markup and chart.css. Units under test: the polar core's mounts
// with the clock marks and the angle follower, and the Line, Dots, Column, Marker, ValueLabel,
// ActiveDot, Scrubber, Center, Tooltip and Table parts. Oracles, written by hand as React Fuse's
// clock suite writes them: equal slots, slot i of 24 centered at 15i + 7.5°; the radii on a [0, 4]
// domain with a 0.3 hole, √(0.09 + 0.91 · v/4) under "radial"; the pick by the pointer's angle
// alone; the clock key map, where PageDown moves six hours; the stack of 2 and 1 whose total row
// prints 3; and the center, which prints the value at Now, 2 at 02:30, until a pointer picks 00:00.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames, pollFrames } from "../../fuse/test/animation-frames";
import { clockLayer, clockPath, dotPoints, wedgeRadii } from "../../fuse/test/chart/clock";
import { clientPoint, hoverAt } from "../../fuse/test/chart/pie";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { ClockChart } from "../src/chart";
import type { ChartConfig, ClockChartParts } from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";
import { mountEffect } from "./mount";
import { tabIntoPlot } from "./plot-tab";

const HOUR = 3_600_000;

/** Midnight in Oslo on 25 October 2025, a 24-hour day. */
const DAY = Date.parse("2025-10-24T22:00:00Z");

/** Midnight in Oslo on 26 October 2025, the 25-hour day the clocks go back. */
const LONG_DAY = Date.parse("2025-10-25T22:00:00Z");

/** An hourly row: its start and the readings a fixture names. */
type HourRow = { readonly start: number } & Readonly<Record<string, number>>;

/** A day of hourly rows from a list of values. */
const hours = (values: readonly number[], start = DAY): HourRow[] =>
  values.map((kwh, hour) => ({ start: start + hour * HOUR, kwh }));

/** 24 values: 4, 0, 2, 1 and then 1s. */
const VALUES = [4, 0, 2, 1, ...Array.from({ length: 20 }, () => 1)];

const Data = Schema.Literals(["expanded", "override", "day", "stack", "long", "gap", "precise", "whole"]);
type Data = typeof Data.Type;

/** Each fixture's rows, by its name. */
type Fixtures = Readonly<Record<Data, readonly HourRow[]>>;

const DATA: Fixtures = {
  expanded: hours([1]),
  override: hours([1]),
  day: hours(VALUES),
  precise: hours([0.0001]),
  whole: hours([0.0001]),
  // Household 2 and cabin 1 at every hour stack to 3.
  stack: hours(Array.from({ length: 24 }, () => 2)).map((row) => ({ ...row, cabin: 1 })),
  long: hours([...VALUES, 1], LONG_DAY),
  // A spare series with no reading at 02:00.
  gap: hours(VALUES).map((row, hour) => (hour === 2 ? row : { ...row, spare: 1 })),
};

/** Each fixture's config, by its rows' name. */
type Configs = Readonly<Record<Data, ChartConfig>>;

const ONE = { kwh: { label: "kWh", color: "chart-1" } } as const satisfies ChartConfig;

const whole = { preset: "energy", unit: "kWh", maximumFractionDigits: 0 } as const;

const CONFIGS: Configs = {
  expanded: { kwh: { ...ONE.kwh, format: whole } },
  override: { kwh: { ...ONE.kwh, format: { maximumFractionDigits: 1 } } },
  day: ONE,
  precise: {
    kwh: { label: "MW", color: "chart-1", format: { preset: "power", unit: "MW", maximumFractionDigits: 5 } },
  },
  whole: {
    kwh: { label: "MW", color: "chart-1", format: { preset: "power", unit: "MW", maximumFractionDigits: 0 } },
  },
  long: ONE,
  gap: { ...ONE, spare: { label: "Reserve", color: "chart-2" } },
  stack: {
    kwh: { label: "Husholdning", color: "chart-1", stack: "home" },
    cabin: { label: "Hytte", color: "chart-2", stack: "home" },
  },
};

const Body = Schema.Literals([
  "expanded",
  "override",
  "dots",
  "column",
  "line",
  "follow",
  "emphasis",
  "marker",
  "total",
  "center",
  "table",
  "scrubber",
  "late-dot",
  "retargeted-dot",
]);
type Body = typeof Body.Type;

const body = <Msg>(h: Html.H<Msg>, clock: ClockChartParts<Msg>, parts: Body, band: boolean) => {
  switch (parts) {
    case "expanded":
      return [clock.radiusAxis()];
    case "override":
      return [clock.radiusAxis({ format: whole })];
    case "dots":
      return [clock.line({ dataKey: "kwh" }), clock.dots({ dataKey: "kwh" })];
    case "column":
      return [clock.column({ dataKey: "kwh" })];
    case "line":
      return [clock.line({ dataKey: "kwh" })];
    case "follow":
      return [clock.line({ dataKey: "kwh" }), clock.activeDot({ dataKey: "kwh" }), clock.scrubber()];
    case "emphasis":
      return [clock.column({ dataKey: "kwh", emphasis: "max" })];
    case "marker":
      return [clock.marker({ dataKey: "kwh", at: "max" }), clock.valueLabel({ dataKey: "kwh", at: "max" })];
    case "total":
      return [clock.column({ dataKey: "kwh" }), clock.column({ dataKey: "cabin" }), clock.tooltip()];
    case "center":
      return [clock.column({ dataKey: "kwh" }), clock.center(h.div)];
    case "table":
      return [clock.line({ dataKey: "kwh" }), clock.table()];
    case "scrubber":
      return [clock.line({ dataKey: "kwh" }), clock.scrubber({ variant: band ? "band" : "line" })];
    case "late-dot":
      return [clock.line({ dataKey: "kwh" }), band ? clock.activeDot({ dataKey: "kwh" }) : null];
    case "retargeted-dot":
      return [clock.line({ dataKey: "kwh" }), clock.activeDot({ dataKey: band ? "kwh" : "spare" })];
  }
};

const Scene = UiSchema.TaggedEnum({ SetData: { data: Data }, Banded: {} });

const SceneProps = Schema.Struct({
  body: Body,
  data: Data,
  swaps: Schema.Array(Data),
  now: Schema.UndefinedOr(Schema.Finite),
  /** Whether the band button also names the chart by the heading, a new prop for the core. */
  relabel: Schema.Boolean,
});
type SceneProps = typeof SceneProps.Type;

/** A day dial in a 320 px box, in Bokmål in Oslo, with the buttons that change its rows after it. */
const ClockScene = Html.component({
  name: "ClockScene",
  props: SceneProps,
  model: Schema.Struct({ data: Data, band: Schema.Boolean }),
  message: Scene,
}).make({
  init: ({ props }) => ({ data: props.data, band: false }),
  update: {
    SetData: ($, { data }) => $.evolve({ data }),
    Banded: ($) => $.evolve({ band: true }),
  },
  view: (h, model) =>
    h.div.children(
      LocaleProvider(h, {
        props: { locale: "nb-NO", timeZone: "Europe/Oslo" },
        view: () =>
          h.div.attr("style", "width:320px").children(
            ClockChart(h, {
              label: "Døgn",
              labelledBy: h.props.relabel && model.band ? "day-heading" : undefined,
              props: {
                data: DATA[model.data],
                config: CONFIGS[model.data],
                xKey: "start",
                cycle: "day",
                interval: "hour",
                stackOffset: model.data === "expanded" ? "expand" : "diverging",
                now: h.props.now,
                intro: "none",
              },
              view: (clock) => clock.root(h.figure, ...body(h, clock, h.props.body, model.band)),
            })
          ),
      }),
      ...h.props.swaps.map((data) =>
        h.button
          .key(data)
          .attrs({ type: "button", id: `data-${data}` })
          .on("click", Scene.SetData({ data }))
          .children(data)
      ),
      h.button.attrs({ type: "button", id: "band" }).on("click", Scene.Banded()).children("band")
    ),
});

const mountClock = (scene: Partial<SceneProps> = {}) => {
  const props: SceneProps = {
    body: "dots",
    data: "day",
    swaps: [],
    now: undefined,
    relabel: false,
    ...scene,
  };
  const { host } = mountEffect((container, key) => BrowserHost.mount(ClockScene, props, container, { key }));
  return host;
};

const figureOf = (host: HTMLElement) => {
  const figure = host.querySelector<HTMLElement>("[data-polar]");
  if (figure === null) throw new Error("no polar figure");
  return figure;
};

/** The point at a radius on the ray at an angle, in the dial's units. */
const rayPoint = (angle: number, radius: number) => {
  const radians = (angle * Math.PI) / 180;
  return { x: radius * Math.sin(radians), y: -radius * Math.cos(radians) };
};

/** A reading's radius on the [0, 4] domain with a 0.3 hole under "radial". */
const radial = (value: number) => Math.sqrt(0.09 + (0.91 * value) / 4);

describe("the dial's geometry", () => {
  it.each(["expanded", "override"] as const)("labels only whole kWh on the %s radius axis", async (kind) => {
    const host = mountClock({ data: kind, body: kind });
    await expect
      .poll(() =>
        [...host.querySelectorAll('[data-slot="clock-chart-radius-label"]')].map((label) => label.textContent)
      )
      .toEqual(["0\u00a0kWh", "1\u00a0kWh"]);
  });

  it.each([
    ["precise", 1],
    ["whole", 0.30015],
  ] as const)("scales 0.0001 MW to the %s series format", async (data, radius) => {
    const host = mountClock({ data });
    // The domain reaches 0.0001 or 1. The hole takes 0.3 of the radius.
    await expect
      .poll(() => {
        const [dot] = dotPoints(clockPath(clockLayer(host, "clock-chart-dots"), "step-0"));
        return dot && Math.hypot(dot.x, dot.y);
      })
      .toBeCloseTo(radius, 3);
  });

  it("puts each reading's dot at its slot's middle and its value's area-true radius", async () => {
    const host = mountClock();
    await nextFrames(1);
    const dots = dotPoints(clockPath(clockLayer(host, "clock-chart-dots"), "step-0"));
    expect(dots).toHaveLength(24);
    for (const slot of [0, 1, 2, 3]) {
      const expected = rayPoint(15 * slot + 7.5, radial(VALUES[slot] ?? 0));
      expect(dots[slot]?.x).toBeCloseTo(expected.x, 3);
      expect(dots[slot]?.y).toBeCloseTo(expected.y, 3);
    }
  });

  it("picks the slot under the pointer's angle, whatever its distance from the center", async () => {
    const host = mountClock({ body: "column" });
    await nextFrames(1);
    const column = clockLayer(host, "clock-chart-column");
    const figure = figureOf(host);
    for (const [step, radius] of [0.35, 0.6, 0.85].flatMap((ring) =>
      [0, 7, 14, 21, 4, 11].map((slot) => [slot, ring] as const)
    )) {
      const { x, y } = rayPoint(step * 15 + 7.5, radius);
      await hoverAt(...clientPoint(column, x, y));
      await pollFrames(() => figure.style.getPropertyValue("--chart-active"), String(step));
    }
  });
});

describe("the keys and the follower", () => {
  it("steps one slot with the arrows, wrapping, and six hours with PageDown and PageUp", async () => {
    const host = mountClock({ body: "line" });
    const active = () => figureOf(host).style.getPropertyValue("--chart-active");
    await tabIntoPlot();
    await expect.poll(active).toBe("0");
    await userEvent.keyboard("{PageDown}");
    await expect.poll(active).toBe("6");
    await userEvent.keyboard("{PageUp}{PageUp}");
    await expect.poll(active).toBe("18");
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}");
    await expect.poll(active).toBe("0");
    expect(page.getByRole("listbox").element().getAttribute("aria-orientation")).toBe("horizontal");
  });

  it("turns a Scrubber that becomes a band on the same data half a slot back, to its slot's start", async () => {
    const host = mountClock({ body: "scrubber" });
    await nextFrames(1);
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    const hand = () =>
      clockLayer(host, "clock-chart-scrubber").querySelector<SVGGElement>('[data-part="hand"]');
    // Slot 2's middle is 37.5°, and its start, where a band of 15° begins, is 30°.
    await pollFrames(() => hand()?.style.getPropertyValue("rotate"), "37.5deg");
    document.querySelector<HTMLButtonElement>("#band")?.click();
    await pollFrames(() => hand()?.style.getPropertyValue("rotate"), "30deg");
  });

  it.each([
    ["mounts", "late-dot", "day", false],
    ["moves to it from a series with no reading there", "retargeted-dot", "gap", false],
    // A new name is a new prop, so the core draws in the same flush as the new layer.
    ["mounts in the render that renames the chart", "late-dot", "day", true],
  ] as const)("shows an ActiveDot that %s under a held slot at once", async (_, parts, data, relabel) => {
    const host = mountClock({ body: parts, data, relabel });
    await nextFrames(1);
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await nextFrames(1);
    document.querySelector<HTMLButtonElement>("#band")?.click();
    await nextFrames(2);
    // The dot shows on the kWh line at slot 2's middle, 37.5°, in its series' paint.
    const dot = clockLayer(host, "clock-chart-active-dot");
    const group = dot.querySelector<SVGGElement>(":scope > g");
    await expect.poll(() => group?.hasAttribute("data-value")).toBe(true);
    expect(group?.style.getPropertyValue("--_dot")).toBe("var(--chart-color-kwh, var(--chart-1))");
    const [point] = dotPoints(clockPath(dot, "dots"));
    const expected = rayPoint(37.5, radial(2));
    expect(point?.x).toBeCloseTo(expected.x, 3);
    expect(point?.y).toBeCloseTo(expected.y, 3);
  });

  it("turns the Scrubber to the active slot, gliding on a pointer step, and puts the ActiveDot on the line there", async () => {
    const host = mountClock({ body: "follow" });
    await nextFrames(1);
    const hand = clockLayer(host, "clock-chart-scrubber").querySelector<SVGGElement>('[data-part="hand"]');
    expect(hand?.hasAttribute("data-shown")).toBe(false);
    // A key step lands the follower at once.
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await nextFrames(1);
    await expect.poll(() => hand?.hasAttribute("data-shown")).toBe(true);
    await expect.poll(() => hand?.style.getPropertyValue("rotate")).toBe("37.5deg");
    const dot = clockLayer(host, "clock-chart-active-dot");
    const point = () => dotPoints(clockPath(dot, "dots"))[0];
    const expected = rayPoint(37.5, radial(2));
    await expect.poll(() => point()?.x).toBeCloseTo(expected.x, 3);
    await expect.poll(() => point()?.y).toBeCloseTo(expected.y, 3);
    await userEvent.keyboard("{Escape}");
    await pollFrames(() => hand?.hasAttribute("data-shown"), false);
    // The first pointer angle after none lands at once, and a pointer step after it glides there
    // over frames, which only the follower's frames carry the hand through.
    const line = clockLayer(host, "clock-chart-line");
    const hidden = hand?.style.getPropertyValue("rotate");
    await hoverAt(...clientPoint(line, rayPoint(22.5, 0.5).x, rayPoint(22.5, 0.5).y));
    // The hand's first turn after the hover is the angle itself, not a frame of a glide toward it.
    await pollFrames(() => hand?.style.getPropertyValue("rotate") !== hidden, true);
    expect(hand?.style.getPropertyValue("rotate")).toBe("22.5deg");
    await hoverAt(...clientPoint(line, rayPoint(97.5, 0.5).x, rayPoint(97.5, 0.5).y));
    await expect.poll(() => hand?.style.getPropertyValue("rotate")).toBe("97.5deg");
  });
});

describe("the marks' readouts", () => {
  it("names an emphasized slot's option with the emphasis word, and only that slot's", async () => {
    const host = mountClock({ body: "emphasis" });
    await nextFrames(2);
    const emphasis = clockLayer(host, "clock-chart-column").querySelector('[data-part="emphasis"]');
    expect(wedgeRadii(emphasis?.getAttribute("d") ?? "")).toHaveLength(1);
    await tabIntoPlot();
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/uthevet/u);
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement?.getAttribute("aria-label")).not.toMatch(/uthevet/u);
  });

  it("marks the highest reading with one dot and prints its value beside it", async () => {
    const host = mountClock({ body: "marker" });
    await nextFrames(1);
    const marker = clockLayer(host, "clock-chart-marker");
    const [dot, ...rest] = dotPoints(clockPath(marker, "dots"));
    expect(rest).toHaveLength(0);
    const expected = rayPoint(7.5, radial(4));
    expect(dot?.x).toBeCloseTo(expected.x, 3);
    expect(dot?.y).toBeCloseTo(expected.y, 3);
    const labels = host.querySelector('[data-slot="clock-chart-value-labels"]');
    expect(labels?.textContent).toBe("4");
    // At rest the pill shows.
    expect(labels?.hasAttribute("data-moving")).toBe(false);
  });

  it("adds one total row for a stack of two series", async () => {
    mountClock({ body: "total", data: "stack" });
    await tabIntoPlot();
    await expect.poll(() => document.querySelectorAll('[data-slot="chart-tooltip-total"]').length).toBe(1);
    await expect
      .poll(() => document.querySelector('[data-slot="chart-tooltip-total"]')?.textContent)
      .toContain("3");
  });

  it("prints the value at Now in the center with nothing active, and the active slot's on hover", async () => {
    const host = mountClock({ body: "center", now: DAY + 2.5 * HOUR });
    await nextFrames(1);
    const value = () => host.querySelector('[data-slot="clock-chart-active-value"]')?.textContent;
    expect(value()).toBe("2");
    const { x, y } = rayPoint(7.5, 0.5);
    await hoverAt(...clientPoint(clockLayer(host, "clock-chart-column"), x, y));
    await pollFrames(value, "4");
  });

  it("opens its description with the family word and lists every hour in its table", () => {
    const host = mountClock({ body: "table" });
    expect(host.querySelector('[data-slot="chart-description"]')?.textContent).toMatch(
      /^Klokkediagram med 1\u00a0serie\. /u
    );
    expect(host.querySelectorAll("tbody tr")).toHaveLength(24);
  });
});

describe("a value label beside the dial", () => {
  const PeakProps = Schema.Struct({
    width: Schema.Finite,
    hour: Schema.Finite,
    peak: Schema.Finite,
    axis: Schema.Boolean,
  });

  /** A day dial in a box of a given width whose highest reading, at its hour, has a value label. */
  const PeakScene = Html.component({
    name: "ClockPeakScene",
    props: PeakProps,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      LocaleProvider(h, {
        props: { locale: "nb-NO", timeZone: "Europe/Oslo" },
        view: () =>
          h.div.style({ width: `${String(h.props.width)}px` }).children(
            ClockChart(h, {
              label: "Døgn",
              props: {
                data: hours(
                  Array.from({ length: 24 }, (_, hour) => (hour === h.props.hour ? h.props.peak : 1))
                ),
                config: ONE,
                xKey: "start",
                cycle: "day",
                interval: "hour",
                intro: "none",
              },
              view: (clock) =>
                clock.root(
                  h.figure,
                  h.props.axis ? clock.angleAxis() : null,
                  clock.line({ dataKey: "kwh" }),
                  clock.marker({ dataKey: "kwh", at: "max" }),
                  clock.valueLabel({ dataKey: "kwh", at: "max" })
                ),
            })
          ),
      }),
  });

  /** The label's box, its figure's and its dial's: the value-labels layer covers the dial. */
  const boxes = (host: HTMLElement) => {
    const label = host.querySelector('[data-slot="clock-chart-value-label"]');
    const dial = host.querySelector('[data-slot="clock-chart-value-labels"]');
    if (label === null || dial === null) throw new Error("no value label");
    return {
      label: label.getBoundingClientRect(),
      figure: figureOf(host).getBoundingClientRect(),
      dial: dial.getBoundingClientRect(),
    };
  };

  it("slides in to stay inside a phone-wide chart at 200% text", async () => {
    // A 1,284,567 kWh peak at 06:00 sits on the dial's right edge, and its label, twice its
    // usual size, is wider than the figure right of the dial.
    document.documentElement.style.fontSize = "32px";
    onTestFinished(() => {
      document.documentElement.style.fontSize = "";
    });
    const { host } = mountEffect((container, key) =>
      BrowserHost.mount(PeakScene, { width: 343, hour: 6, peak: 1_284_567, axis: true }, container, {
        key,
      })
    );
    await nextFrames(2);
    const { label, figure } = boxes(host);
    expect(label.left).toBeGreaterThanOrEqual(figure.left - 0.5);
    expect(label.right).toBeLessThanOrEqual(figure.right + 0.5);
  });

  it("keeps its place past the rim where it fits beside the dial of a wide chart", async () => {
    // A dial with no AngleAxis keeps no gutter, and the 12.5 kWh peak at 18:00 prints left of it.
    const { host } = mountEffect((container, key) =>
      BrowserHost.mount(PeakScene, { width: 900, hour: 18, peak: 12.5, axis: false }, container, { key })
    );
    await nextFrames(2);
    const { label, dial } = boxes(host);
    expect(label.right).toBeLessThanOrEqual(dial.left + 0.5);
  });
});

describe("a change of slot count", () => {
  it("starts the 25-hour day's tween from the 24-hour day's dots, paired by wall clock", async () => {
    const host = mountClock({ swaps: ["long"] });
    await nextFrames(1);
    const before = dotPoints(clockPath(clockLayer(host, "clock-chart-dots"), "step-0"));
    host.querySelector<HTMLButtonElement>("#data-long")?.click();
    await nextFrames(1);
    const first = dotPoints(clockPath(clockLayer(host, "clock-chart-dots"), "step-0"));
    // The tween's first frame draws each new slot where the old slot of its wall clock hour stood:
    // 00:00 and 01:00 keep their slots, and 03:00, slot 4 after the repeated 02:00, stood at slot 3.
    for (const [slot, old] of [
      [0, 0],
      [1, 1],
      [4, 3],
    ] as const) {
      expect(
        Math.hypot(
          (first[slot]?.x ?? 0) - (before[old]?.x ?? 9),
          (first[slot]?.y ?? 0) - (before[old]?.y ?? 9)
        )
      ).toBeLessThan(0.02);
    }
  });
});
