// GaugeChart in Chromium, over its markup and chart.css. Units under test: the gauge's core, its
// mount on the cell and its parts, Track, Fill, Ruler, Needle, Zone, Sector, ProgressRing, Dots and
// the Center parts. Oracles, written by hand as React Fuse's gauge-chart.browser.test.tsx writes
// them: the meter's role, its domain, the clamped value ARIA allows, and the true value's spoken
// text, "3,9 kilowattimer" in Bokmål and "3.9 kilowatt-hours" in US English, each joined by a
// no-break space; a 270° sweep from −135°, where 3.9 of 0 to 5 kWh sits 0.78 · 270 = 210.6° along,
// at 75.6°; the lit-notch rule, round(40 · share) and at least one above min, 31 at 3.9; the
// ruler's 0.2 kWh ticks, 20 of them at or behind 3.9; the rim's room, 0.11 for an outside ruler,
// 0.08 for a zone and 0.06 for a ring; the browser's own fill test for the gap between two notches,
// which keeps its whole device pixels on a larger dial; the motion rules: one value per frame for
// every mark, a sweep that only grows, and a retarget that starts where the dial shows; and the
// inside ruler's rule: no shown label shares area with another or with the center value, here
// "386.999" printed in Inter in a 120 px figure, where the fit shows "200".
import interUrl from "@fontsource/inter/files/inter-latin-400-normal.woff2?url";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { page } from "vitest/browser";

import { CHART_UPDATE_MS } from "@elmeragroup/fuse-core/components/chart/layout/motion";

import { nextFrames, pollFrames, recordFrames, useFakeFrames } from "../../fuse/test/animation-frames";
import { centerText } from "../../fuse/test/chart/pie";
import { saveFailure } from "../../fuse/test/failure-capture.ts";
import { emulateReducedMotion } from "../../fuse/test/reduced-motion.ts";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { GaugeChart } from "../src/chart";
import type { GaugeChartParts } from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";
import { mountEffect } from "./mount";

/** The frames a poll waits through the 1160 ms entrance, at 60 frames a second and some to spare. */
const ENTRANCE_FRAMES = 240;

/** Degrees per kWh on the default 270° sweep over 0 to 5 kWh. */
const PER_KWH = 270 / 5;

/** The needle's angle for a reading, from the sweep's start at −135°. */
const angleOf = (kwh: number) => -135 + Math.min(5, Math.max(0, kwh)) * PER_KWH;

/** The parts a scene draws in the gauge's body. */
const Marks = Schema.Literals([
  "default",
  "all",
  "sweep",
  "zoned",
  "filled",
  "ring",
  "bare",
  "empty",
  "headline",
  "zones",
  "ruler",
]);
type Marks = typeof Marks.Type;

/** The messages the scene's buttons send, which change the gauge without moving the pointer. */
const Scene = UiSchema.TaggedEnum({
  SetValue: { value: Schema.NullOr(Schema.Finite) },
  SetEnd: { end: Schema.Finite },
  SetWidth: { width: Schema.Finite },
  SetMarks: { marks: Marks },
});

const energy = { preset: "energy", unit: "kWh", maximumFractionDigits: 1 } as const;
/** The value formats a scene picks from: energy and the default number format. */
const FORMATS = { energy, plain: {} } as const;
const price = { preset: "unit-price", currency: "NOK", minor: true, vat: "included" } as const;

/** Each scene's body, as React Fuse's test draws it. */
const body = <Msg>(gauge: GaugeChartParts<Msg>, h: Html.H<Msg>, marks: Marks) => {
  switch (marks) {
    case "default":
      return [
        gauge.track(),
        gauge.fill(),
        gauge.ruler(),
        gauge.needle(),
        gauge.center(h.div, gauge.centerValue()),
      ];
    case "all":
      return [
        gauge.progressRing(),
        gauge.sector(),
        gauge.dots(),
        gauge.track(),
        gauge.fill(),
        gauge.ruler(),
        gauge.needle(),
      ];
    case "sweep":
      // No Dots, whose count follows the sweep, so a new sweep changes no element and only the
      // mount's repaint can put the marks on it.
      return [
        gauge.progressRing(),
        gauge.sector(),
        gauge.track({ variant: "solid" }),
        gauge.fill(),
        gauge.needle(),
      ];
    case "zoned":
      // The Track first, so the node stays when the Zone comes, and the cell keeps its size.
      return [gauge.track(), gauge.zone({ from: 4, to: 5, color: "chart-sentiment-negative" })];
    case "filled":
      return [gauge.track(), gauge.fill()];
    case "ring":
      return [gauge.progressRing(), gauge.track()];
    case "bare":
      return [gauge.track()];
    case "empty":
      return [gauge.track(), gauge.empty()];
    case "headline":
      return [gauge.headline({ element: h.div.attr("id", "peak") }).children("Effekttrinn"), gauge.track()];
    case "zones":
      return [
        gauge.zone({ from: 4, to: 9, color: "chart-sentiment-negative" }),
        gauge.zone({ from: 6, to: 9, color: "chart-2" }),
      ];
    case "ruler":
      return [gauge.track(), gauge.ruler(), gauge.center(h.div, gauge.centerValue())];
  }
};

const SceneProps = Schema.Struct({
  value: Schema.NullOr(Schema.Finite),
  locale: Schema.Literals(["nb-NO", "en-US"]),
  intro: Schema.Boolean,
  width: Schema.Finite,
  marks: Marks,
  labelledBy: Schema.Boolean,
  price: Schema.Boolean,
  /** The domain's top and the value's format, unless `price` sets them. */
  max: Schema.Finite,
  format: Schema.Literals(["energy", "plain"]),
  /** The values, ends, widths and bodies the scene has a button for. */
  values: Schema.Array(Schema.NullOr(Schema.Finite)),
  ends: Schema.Array(Schema.Finite),
  widths: Schema.Array(Schema.Finite),
  bodies: Schema.Array(Marks),
});
type SceneProps = typeof SceneProps.Type;

/** A gauge from 0 to 5 kWh in a box of its own width, and the buttons that change it. */
const GaugeScene = Html.component({
  name: "GaugeScene",
  props: SceneProps,
  model: Schema.Struct({
    value: Schema.NullOr(Schema.Finite),
    end: Schema.Finite,
    width: Schema.Finite,
    marks: Marks,
  }),
  message: Scene,
}).make({
  init: ({ props }) => ({ value: props.value, end: 135, width: props.width, marks: props.marks }),
  update: {
    SetValue: ($, { value }) => $.evolve({ value }),
    SetEnd: ($, { end }) => $.evolve({ end }),
    SetWidth: ($, { width }) => $.evolve({ width }),
    SetMarks: ($, { marks }) => $.evolve({ marks }),
  },
  view: (h, model) => {
    const { props } = h;
    const name = props.labelledBy
      ? { labelledBy: "peak" }
      : { label: props.price ? "Spotpris" : "Forbruk denne timen" };
    const gauge = GaugeChart(h, {
      ...name,
      props: {
        value: model.value,
        max: props.price ? 300 : props.max,
        valueFormat: props.price ? price : FORMATS[props.format],
        endAngle: model.end,
        intro: props.intro ? undefined : "none",
      },
      view: (parts) =>
        parts.root(
          h.figure,
          ...(props.price ? [parts.center(h.div, parts.centerValue())] : body(parts, h, model.marks))
        ),
    });
    const button = (id: string, message: typeof Scene.Type) =>
      h.button.key(id).attrs({ type: "button", id }).on("click", message).children(id);
    return h.div.children(
      ...props.values.map((value) => button(`value-${String(value)}`, Scene.SetValue({ value }))),
      ...props.ends.map((end) => button(`end-${String(end)}`, Scene.SetEnd({ end }))),
      ...props.widths.map((width) => button(`width-${String(width)}`, Scene.SetWidth({ width }))),
      ...props.bodies.map((marks) => button(`marks-${marks}`, Scene.SetMarks({ marks }))),
      LocaleProvider(h, {
        props: { locale: props.locale },
        view: () => h.div.attr("style", `width:${String(model.width)}px`).children(gauge),
      })
    );
  },
});

/** Mounts a scene, the gauge at 3.9 kWh in Bokmål at 320 px with the default parts unless told. */
const mountGauge = (scene: Partial<SceneProps> = {}) => {
  const props: SceneProps = {
    value: 3.9,
    locale: "nb-NO",
    intro: false,
    width: 320,
    marks: "default",
    labelledBy: false,
    price: false,
    max: 5,
    format: "energy",
    values: [],
    ends: [],
    widths: [],
    bodies: [],
    ...scene,
  };
  const { host } = mountEffect((container, key) => BrowserHost.mount(GaugeScene, props, container, { key }));
  return host;
};

/** Sends a scene message by its button, a click that moves no pointer. */
const press = (id: string) => {
  const button = document.querySelector<HTMLButtonElement>(`#${CSS.escape(id)}`);
  if (button === null) throw new Error(`no button ${id}`);
  button.click();
};

const figureIn = (host: HTMLElement) => host.querySelector<HTMLElement>('[data-slot="gauge-chart"]');

/** The needle's turn in degrees. */
function needle(host: HTMLElement): number {
  const hand = host.querySelector('[data-slot="gauge-chart-needle"] [data-part="hand"]');
  const turn = /rotate\((-?[\d.]+)\)/u.exec(hand?.getAttribute("transform") ?? "");
  return Number(turn?.[1] ?? Number.NaN);
}

/** How many of the fill's notches are lit. */
const litCount = (host: HTMLElement) =>
  host.querySelectorAll('[data-slot="gauge-chart-fill"] [data-slot="gauge-chart-notch"][data-lit]').length;

/** How many ruler ticks the reading has passed. */
const passedTicks = (host: HTMLElement) =>
  host.querySelectorAll('[data-slot="gauge-chart-tick"][data-passed]').length;

/** The lit notches for an offset: its share of 40, rounded, one at least. */
const litFor = (offset: number) =>
  offset <= 0 ? 0 : Math.min(40, Math.max(1, Math.round((40 * offset) / 270)));

/** The ticks, one each 0.2 kWh from 0, at or behind an offset above 0. */
const ticksFor = (offset: number) => (offset <= 0 ? 0 : Math.floor(offset / PER_KWH / 0.2 + 1e-6) + 1);

/** The point at an angle and a radius, in a dial layer's own units. */
function dialPoint(degrees: number, radius: number): DOMPoint {
  const a = (degrees * Math.PI) / 180;
  return new DOMPoint(radius * Math.sin(a), -radius * Math.cos(a));
}

/** The progress ring's value band. */
const ringValue = (host: HTMLElement) =>
  host.querySelector<SVGPathElement>('[data-slot="gauge-chart-progress-ring"] [data-part="value"]');

/**
 * Whether a band ends on an angle: the browser's fill test finds it half a degree before the angle
 * and not half a degree past it, at a radius across its band.
 */
function endsOn(path: SVGPathElement | null, degrees: number, radius: number): boolean {
  if (path === null) return false;
  return (
    path.isPointInFill(dialPoint(degrees - 0.5, radius)) &&
    !path.isPointInFill(dialPoint(degrees + 0.5, radius))
  );
}

/** Radii across the straight part of the progress ring's end. */
const RING_RADII = [0.982, 0.9875, 0.993] as const;

/** Every mark's reading of the value in one frame. */
type Frame = {
  readonly angle: number;
  readonly lit: number;
  readonly ticks: number;
  readonly dots: number;
  /** Whether the progress ring ends on the needle's angle, or `null` where its floor may show. */
  readonly ring: boolean | null;
  readonly sector: number;
};

/** Each dot's offset along the sweep, read from where it sits. */
const dotOffsets = (host: HTMLElement) =>
  [...host.querySelectorAll<SVGCircleElement>('[data-slot="gauge-chart-dot"]')].map(
    (dot) => (Math.atan2(dot.cx.baseVal.value, -dot.cy.baseVal.value) * 180) / Math.PI + 135
  );

/** Reads every mark's value in one frame. */
function readFrame(host: HTMLElement): Frame {
  const angle = needle(host);
  const sector = host.querySelector<HTMLElement>('[data-slot="gauge-chart-sector"]');
  return {
    angle,
    lit: litCount(host),
    ticks: passedTicks(host),
    dots: host.querySelectorAll('[data-slot="gauge-chart-dot"][data-lit]').length,
    ring: angle + 135 > 1 ? RING_RADII.every((radius) => endsOn(ringValue(host), angle, radius)) : null,
    sector: Number.parseFloat(sector?.style.getPropertyValue("--_sector-span") ?? ""),
  };
}

/** How far a written angle or a dot's written center may lie from the value the frame drew. */
const WRITTEN = 0.1;

/** Expects a count to lie between what a rule gives just below and just above an offset. */
function expectAround(actual: number, rule: (offset: number) => number, offset: number): void {
  expect(actual).toBeGreaterThanOrEqual(rule(offset - WRITTEN));
  expect(actual).toBeLessThanOrEqual(rule(offset + WRITTEN));
}

/** Each frame agrees with its own needle, so every mark shows one value per frame. */
function expectOneValue(frames: readonly Frame[], offsets: readonly number[]): void {
  const dotsFor = (offset: number) => (offset > 0 ? offsets.filter((at) => at <= offset).length : 0);
  for (const frame of frames) {
    const offset = frame.angle + 135;
    expectAround(frame.lit, litFor, offset);
    expectAround(frame.ticks, ticksFor, offset);
    expectAround(frame.dots, dotsFor, offset);
    expect(frame.sector).toBeCloseTo(offset, 2);
    if (frame.ring !== null) expect(frame.ring).toBe(true);
  }
}

/** Waits until the meter reads a value, which says the render that brought it committed. */
const committed = async (value: string) => {
  await pollFrames(
    () => document.querySelector('[role="meter"]')?.getAttribute("aria-valuetext")?.includes(value),
    true
  );
};

/**
 * Reads the page as the commit that sets `node`'s `attribute` to a value that `holds` leaves it, in
 * the microtask after that commit, before the page runs another task or frame.
 */
const atCommit = <T>(
  node: Element | null,
  attribute: string,
  holds: (value: string) => boolean,
  read: () => T
) =>
  new Promise<T>((resolve) => {
    if (node === null) throw new Error(`nothing carries ${attribute}`);
    const watch = new MutationObserver(() => {
      if (!holds(node.getAttribute(attribute) ?? "")) return;
      watch.disconnect();
      resolve(read());
    });
    watch.observe(node, { attributeFilter: [attribute] });
  });

/** The marks as the commit that brings `value` to the meter leaves them. */
const frameAtCommit = (host: HTMLElement, value: string) =>
  atCommit(
    host.querySelector('[role="meter"]'),
    "aria-valuetext",
    (text) => text.includes(value),
    () => readFrame(host)
  );

afterEach(async ({ task }) => {
  await saveFailure(task);
  await emulateReducedMotion("no-preference");
});

describe("the meter", () => {
  it.each([
    ["nb-NO", "3,9 kilowattimer"],
    ["en-US", "3.9 kilowatt-hours"],
  ] as const)(
    "names the dial as a meter over its domain with the value's spoken text in %s",
    async (locale, text) => {
      const host = mountGauge({ locale });
      const meter = page.getByRole("meter", { name: "Forbruk denne timen" });
      await expect.element(meter).toHaveAttribute("aria-valuemin", "0");
      await expect.element(meter).toHaveAttribute("aria-valuemax", "5");
      await expect.element(meter).toHaveAttribute("aria-valuenow", "3.9");
      await expect.element(meter).toHaveAttribute("aria-valuetext", text);
      // The meter alone carries the name while it shows, so a reader hears it once.
      expect(figureIn(host)?.hasAttribute("aria-label")).toBe(false);
      // The drawing is presentational and nothing in the chart takes focus.
      expect(host.querySelectorAll("figure a, figure button, figure input, figure [tabindex]")).toHaveLength(
        0
      );
      for (const svg of host.querySelectorAll("svg"))
        expect(svg.closest('[aria-hidden="true"]')).not.toBeNull();
    }
  );

  it("takes its name from a headline through labelledBy", async () => {
    mountGauge({ value: 2, marks: "headline", labelledBy: true });
    await expect.element(page.getByRole("meter", { name: "Effekttrinn" })).toBeInTheDocument();
  });

  it("clamps the drawing and the meter's value past either end, and keeps the true value in its text", async () => {
    const host = mountGauge({ value: 5.6, values: [-0.4] });
    const meter = page.getByRole("meter");
    await expect.element(meter).toHaveAttribute("aria-valuenow", "5");
    await expect.element(meter).toHaveAttribute("aria-valuetext", "5,6 kilowattimer");
    expect(figureIn(host)?.hasAttribute("data-over-max")).toBe(true);
    expect(centerText(host, "gauge-chart-center-value")).toBe("5,6 kWh");
    await pollFrames(() => [needle(host), litCount(host)], [135, 40]);
    press("value--0.4");
    await pollFrames(
      () => [needle(host), litCount(host), passedTicks(host)],
      [-135, 0, 0],
      2 * CHART_UPDATE_MS
    );
    expect(figureIn(host)?.hasAttribute("data-under-min")).toBe(true);
    expect(figureIn(host)?.hasAttribute("data-over-max")).toBe(false);
    await expect.element(meter).toHaveAttribute("aria-valuenow", "0");
  });

  it("drops the meter, names the figure and shows Empty while the value is null", async () => {
    const host = mountGauge({ value: null, marks: "empty" });
    await expect.element(page.getByRole("figure", { name: "Forbruk denne timen" })).toBeInTheDocument();
    await expect.element(page.getByText("Ingen data for perioden")).toBeVisible();
    expect(host.querySelector('[role="meter"]')).toBeNull();
  });
});

describe("the dial at rest", () => {
  it("turns the needle, lights the notches and passes the ticks of 3.9 kWh", async () => {
    const host = mountGauge();
    await pollFrames(() => needle(host).toFixed(6), (75.6).toFixed(6));
    expect(litCount(host)).toBe(31);
    expect(passedTicks(host)).toBe(20);
    expect(centerText(host, "gauge-chart-center-value")).toBe("3,9 kWh");
  });

  it("lights one notch for a value just above min", async () => {
    const host = mountGauge({ value: 0.01 });
    await pollFrames(() => litCount(host), 1);
  });

  it("draws every notch alike, evenly turned, with gaps that keep their pixels as the dial grows", async () => {
    // A 200 px figure draws a smaller dial than the 15rem a 320 px figure reaches.
    const host = mountGauge({ width: 200, widths: [320] });
    await pollFrames(() => figureIn(host)?.hasAttribute("data-drawn"), true);
    await nextFrames(1);
    const notches = () => [
      ...host.querySelectorAll<SVGPathElement>(
        '[data-slot="gauge-chart-track"] [data-slot="gauge-chart-notch"]'
      ),
    ];
    const turnsOf = () =>
      notches().map((notch) =>
        Number(/rotate\((-?[\d.]+)\)/u.exec(notch.getAttribute("transform") ?? "")?.[1])
      );
    expect(notches()).toHaveLength(40);
    expect(new Set(notches().map((notch) => notch.getAttribute("d"))).size).toBe(1);
    const turns = turnsOf();
    const steps = turns.slice(1).map((turn, index) => turn - (turns[index] ?? 0));
    for (const step of steps) expect(step).toBeCloseTo(steps[0] ?? 0, 2);
    expect((turns[0] ?? 0) + 135).toBeCloseTo(135 - (turns.at(-1) ?? 0), 2);
    const small = gapAt(host, notches(), steps[0] ?? 0);
    // A gap lies between neighbors, narrower than a notch.
    expect(small.degrees).toBeGreaterThan(0);
    expect(small.degrees).toBeLessThan(small.notch);
    const before = notches()[0]?.getAttribute("d");
    press("width-320");
    await pollFrames(() => notches()[0]?.getAttribute("d") !== before, true);
    const grownTurns = turnsOf();
    const grown = gapAt(host, notches(), (grownTurns[1] ?? 0) - (grownTurns[0] ?? 0));
    // The gap is whole device pixels, so a larger dial keeps it as wide and gives its notches the rest.
    expect(grown.pixels).toBeCloseTo(small.pixels, 0);
    expect(grown.notch).toBeGreaterThan(small.notch);
  });
});

/** A gap's angle, its notch's angle, and the gap in CSS pixels. */
type GapReading = { readonly degrees: number; readonly notch: number; readonly pixels: number };

/** The gap after the first notch, which the browser's fill test finds at mid radius. */
function gapAt(host: HTMLElement, notches: readonly SVGPathElement[], step: number): GapReading {
  const [first] = notches;
  if (first === undefined) throw new Error("no notch");
  const radius = 0.92;
  const inside = (degrees: number) => first.isPointInFill(dialPoint(degrees, radius));
  let low = 0;
  let high = step;
  for (let round = 0; round < 40; round += 1) {
    const middle = (low + high) / 2;
    if (inside(middle)) low = middle;
    else high = middle;
  }
  const degrees = step - 2 * low;
  const svg = host.querySelector<SVGSVGElement>('[data-slot="gauge-chart-track"]');
  const pixelsPerUnit = (svg?.getBoundingClientRect().width ?? 0) / (svg?.viewBox.baseVal.width ?? 1);
  return { degrees, notch: 2 * low, pixels: ((degrees * Math.PI) / 180) * radius * pixelsPerUnit };
}

describe("the outside-in layout", () => {
  /** The track's scale the stylesheet computes, as a number. */
  const trackScale = (host: HTMLElement) => {
    const frame = host.querySelector('[data-slot="chart-polar-frame"]');
    return frame === null ? Number.NaN : Number(getComputedStyle(frame).getPropertyValue("--_gauge-track"));
  };

  it("lays the notches out again for the room a zone that comes takes at the rim, with no new reading", async () => {
    const notch = (host: HTMLElement) =>
      host
        .querySelector('[data-slot="gauge-chart-track"] [data-slot="gauge-chart-notch"]')
        ?.getAttribute("d") ?? null;
    const late = mountGauge({ value: 3, marks: "bare", bodies: ["zoned"] });
    await pollFrames(() => trackScale(late).toFixed(6), (1).toFixed(6));
    await nextFrames(1);
    const before = notch(late);
    press("marks-zoned");
    // The zone takes 0.08 of the radius at the rim.
    await pollFrames(() => trackScale(late).toFixed(6), (1 - 0.08).toFixed(6));
    // The dial shrank with no resize and no new reading, and its notches keep the whole-pixel gaps
    // of a gauge that had the zone from the start.
    const early = mountGauge({ value: 3, marks: "zoned" });
    await pollFrames(() => figureIn(early)?.hasAttribute("data-drawn"), true);
    await pollFrames(() => notch(late), notch(early));
    expect(notch(late)).not.toBe(before);
  });

  it("lays out and lights a fill that comes with no new reading, as a gauge that had it from the start", async () => {
    const fillNotch = (host: HTMLElement) =>
      host
        .querySelector('[data-slot="gauge-chart-fill"] [data-slot="gauge-chart-notch"]')
        ?.getAttribute("d") ?? null;
    // A 200 px dial, whose measured notches differ from the nominal ones the view writes.
    const late = mountGauge({ width: 200, marks: "bare", bodies: ["filled"] });
    await pollFrames(() => figureIn(late)?.hasAttribute("data-drawn"), true);
    press("marks-filled");
    // A fill takes no room at the rim, so nothing resizes: only the gauge's watch on its parts lays
    // the new layer out for the measured dial.
    const early = mountGauge({ width: 200, marks: "filled" });
    await pollFrames(() => figureIn(early)?.hasAttribute("data-drawn"), true);
    await pollFrames(() => fillNotch(late), fillNotch(early));
    expect(litCount(late)).toBe(31);
  });

  it("puts each zone's band over its own range, clamped to the domain", async () => {
    const host = mountGauge({ value: 3, marks: "zones" });
    await pollFrames(() => host.querySelectorAll('[data-slot="gauge-chart-zone-band"]').length, 1);
    const band = host.querySelector<SVGPathElement>('[data-slot="gauge-chart-zone-band"]');
    // 4 kWh sits at 81°, and the band runs from just past it to 135°, the sweep's end.
    expect([78, 84, 130, 140].map((degrees) => band?.isPointInFill(dialPoint(degrees, 0.98)))).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });
});

describe("motion", () => {
  it("sweeps in from min on first view, every mark reading the needle's value in every frame", async () => {
    const host = mountGauge({ intro: true, marks: "all" });
    const rest = angleOf(3.9);
    const frames = await recordFrames(
      () => readFrame(host),
      () => Math.abs(needle(host) - rest) < 1e-6
    );
    const offsets = dotOffsets(host);
    const drawn = frames.filter((frame) => !Number.isNaN(frame.angle));
    expect(drawn[0]?.angle).toBe(-135);
    expect(drawn.at(-1)?.angle).toBeCloseTo(rest, 6);
    for (let index = 1; index < drawn.length; index += 1) {
      expect(drawn[index]?.angle).toBeGreaterThanOrEqual(drawn[index - 1]?.angle ?? Number.NaN);
    }
    expectOneValue(drawn, offsets);
  });

  it("bends the sweep when a value lands mid-sweep, from where the dial shows, and never passes it", async () => {
    // The page's frames and clock are fake, so the loop runs frame by frame at 16 ms however slow the
    // runner: 7 frames into the 480 ms update the needle is mid-sweep.
    useFakeFrames();
    const host = mountGauge({ value: 1, marks: "all", values: [4.5, 0.5] });
    expect(needle(host).toFixed(6)).toBe(angleOf(1).toFixed(6));
    const offsets = dotOffsets(host);
    const step = (): Frame => {
      vi.advanceTimersByTime(16);
      return readFrame(host);
    };
    // The value lands before the page runs another task, so the mount's first turn meets it: the
    // commit leaves the needle on 1 kWh, where the dial shows, and the sweep starts from there.
    const atRise = frameAtCommit(host, "4,5");
    press("value-4.5");
    expect((await atRise).angle).toBeCloseTo(angleOf(1), 6);
    const rising = Array.from({ length: 7 }, step);
    const shown = needle(host);
    expect(shown).toBeGreaterThan(angleOf(1));
    expect(shown).toBeLessThan(angleOf(4.5));
    expect(rising.at(-1)?.angle).toBeGreaterThan(rising.at(-2)?.angle ?? Number.NaN);
    const atCommit = frameAtCommit(host, "0,5");
    press("value-0.5");
    // The commit that brings 0.5 kWh leaves every mark where the dial showed: no jump to its rest.
    expect(await atCommit).toEqual(rising.at(-1));
    // The needle keeps the direction it rose in for the next frame, then settles onto 0.5 kWh
    // without passing it, within twice the update's 480 ms.
    const frames = Array.from({ length: 61 }, step);
    expect(frames[0]?.angle).toBeGreaterThan(shown);
    expect(frames.at(-1)?.angle).toBe(angleOf(0.5));
    for (const frame of frames) expect(frame.angle).toBeGreaterThanOrEqual(angleOf(0.5));
    expectOneValue([...rising, ...frames], offsets);
  });

  it("draws the reading at rest at once under reduced motion", async () => {
    await emulateReducedMotion("reduce");
    const host = mountGauge({ intro: true, marks: "all" });
    await pollFrames(() => figureIn(host)?.hasAttribute("data-drawn"), true);
    const frame = readFrame(host);
    expect(frame.angle).toBeCloseTo(angleOf(3.9), 6);
    expectOneValue([frame], dotOffsets(host));
  });
});

describe("the center", () => {
  it("prints a price's number large and its unit small, breaking the unit only before its VAT basis", async () => {
    const host = mountGauge({ value: 142.3, price: true });
    await pollFrames(
      () => host.querySelector('[data-slot="gauge-chart-center-value"] [data-part="unit"]')?.textContent,
      "øre/kWh inkl. mva"
    );
    expect(centerText(host, "gauge-chart-center-value")).toBe("142,3 øre/kWh inkl. mva");
  });
});

describe("the inside ruler", () => {
  /** The center value's box, and each shown ruler label's text and box, one entry per label. */
  function shownBoxes(host: HTMLElement) {
    const labels = [...host.querySelectorAll<HTMLElement>('[data-slot="gauge-chart-ruler-label"]')]
      .filter((label) => getComputedStyle(label).display !== "none")
      .map((label) => ({ text: label.textContent, box: label.getBoundingClientRect() }));
    return {
      value: host.querySelector('[data-slot="gauge-chart-center-value"]')?.getBoundingClientRect(),
      labels,
    };
  }

  /** The most area, in square CSS pixels, that any two of the boxes share. */
  function sharedArea(boxes: readonly DOMRect[]): number {
    return Math.max(
      0,
      ...boxes.flatMap((box, at) =>
        boxes.slice(at + 1).map((other) => {
          const across = Math.min(box.right, other.right) - Math.max(box.left, other.left);
          const down = Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top);
          return across > 0 && down > 0 ? across * down : 0;
        })
      )
    );
  }

  it("keeps its labels off a reading with more fraction digits than either end, in a 120 px gauge", async () => {
    // Inter, one of the faces the label bound covers, draws "386.999" wide enough to meet "400".
    const inter = new FontFace("GaugeInter", `url(${interUrl})`);
    document.fonts.add(inter);
    onTestFinished(() => {
      document.fonts.delete(inter);
    });
    await inter.load();
    const host = mountGauge({
      value: 386.999,
      locale: "en-US",
      width: 120,
      max: 500,
      format: "plain",
      marks: "ruler",
    });
    host.style.fontFamily = '"GaugeInter"';
    await nextFrames(2);
    // The fit shows "200" here: at −27° it ends 13.5 px above the center on the 0.86 track, and
    // farther up on the others.
    const { value, labels } = shownBoxes(host);
    expect(centerText(host, "gauge-chart-center-value")).toBe("386.999");
    expect((value?.width ?? 0) * (value?.height ?? 0)).toBeGreaterThan(0);
    expect(labels.map((label) => label.text)).toContain("200");
    const boxes = labels.map((label) => label.box);
    expect(sharedArea([...(value === undefined ? [] : [value]), ...boxes])).toBe(0);
  });
});

describe("a sweep that changes", () => {
  /** Where the marks stand on a sweep from −135° to `end`. */
  function marksOn(host: HTMLElement, end: number) {
    const { angle, sector, ring } = readFrame(host);
    const sectorEnd = -135 + sector;
    const fill = host.querySelector<SVGPathElement>('[data-slot="gauge-chart-fill"] [data-part="solid"]');
    return {
      angle,
      share: (angle + 135) / (end + 135),
      inside: angle >= -135 - 1e-6 && angle <= end + 1e-6 && sectorEnd <= end + 1e-3,
      agree:
        Math.abs(sectorEnd - angle) < 1e-3 &&
        (ring === null || (ring && [0.93, 0.95, 0.97].every((radius) => endsOn(fill, angle, radius)))),
    };
  }

  it("keeps the share continuous when the sweep changes mid-sweep, and carries on to rest", async () => {
    useFakeFrames();
    const host = mountGauge({ value: 1, marks: "sweep", values: [4.5], ends: [45] });
    expect(needle(host).toFixed(6)).toBe(angleOf(1).toFixed(6));
    const framesOn = (end: number, count: number) =>
      Array.from({ length: count }, () => {
        vi.advanceTimersByTime(16);
        return marksOn(host, end);
      });
    const rose = frameAtCommit(host, "4,5");
    press("value-4.5");
    await rose;
    const share = framesOn(135, 5).at(-1)?.share ?? Number.NaN;
    // Mid-sweep: past 1 kWh's 0.2 of the domain, short of 4.5 kWh's 0.9.
    expect(share).toBeGreaterThan(0.2);
    expect(share).toBeLessThan(0.9);
    const needleSvg = host.querySelector('[data-slot="gauge-chart-needle"]');
    const wide = needleSvg?.getAttribute("viewBox");
    const changed = atCommit(
      needleSvg,
      "viewBox",
      (box) => box !== wide,
      () => marksOn(host, 45)
    );
    press("end-45");
    // The commit draws the same share on the new sweep: the needle moves, the reading does not.
    const atChange = await changed;
    expect(atChange.share).toBeCloseTo(share, 4);
    expect(atChange.agree).toBe(true);
    const after = framesOn(45, 61);
    // The sweep carries on up at its own pace, never back, and rests on 0.9 of the new sweep.
    expect(after[0]?.share).toBeGreaterThan(share);
    for (const [index, frame] of after.entries()) {
      expect(frame.inside).toBe(true);
      expect(frame.agree).toBe(true);
      expect(frame.share).toBeGreaterThanOrEqual((after[index - 1] ?? atChange).share - 1e-9);
    }
    expect(after.at(-1)?.angle).toBeCloseTo(-135 + 0.9 * 180, 6);
  });
});

describe("one value, one angle", () => {
  it("ends the progress ring alone on the reading's angle", async () => {
    const host = mountGauge({ marks: "ring" });
    await pollFrames(() => RING_RADII.every((radius) => endsOn(ringValue(host), angleOf(3.9), radius)), true);
  });
});

describe("the cell's life", () => {
  it("plays the entrance once an empty gauge off screen gets a reading and scrolls into view", async () => {
    const spacer = document.createElement("div");
    spacer.style.height = "3000px";
    document.body.prepend(spacer);
    try {
      const host = mountGauge({ value: null, intro: true, values: [3.9] });
      press("value-3.9");
      await committed("3,9");
      await nextFrames(2);
      expect(figureIn(host)?.hasAttribute("data-drawn")).toBe(false);
      host.scrollIntoView();
      await pollFrames(() => figureIn(host)?.hasAttribute("data-drawn"), true, ENTRANCE_FRAMES);
      await pollFrames(() => needle(host).toFixed(6), angleOf(3.9).toFixed(6), ENTRANCE_FRAMES);
    } finally {
      spacer.remove();
      window.scrollTo(0, 0);
    }
  });

  it("measures the cell a reading arrives in, as a gauge that had its reading from the start does", async () => {
    const notch = (host: HTMLElement) =>
      host
        .querySelector('[data-slot="gauge-chart-track"] [data-slot="gauge-chart-notch"]')
        ?.getAttribute("d") ?? null;
    const late = mountGauge({ value: null, width: 200, values: [3.9], widths: [320] });
    press("value-3.9");
    await committed("3,9");
    // The dial grows once the reading is in, which only an observer on the live cell sees.
    press("width-320");
    const early = mountGauge({ width: 320 });
    await pollFrames(() => figureIn(early)?.hasAttribute("data-drawn"), true);
    await pollFrames(() => notch(late), notch(early));
  });
});
