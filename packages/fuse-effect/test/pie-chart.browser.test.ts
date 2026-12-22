// PieChart in Chromium, over its markup and chart.css. Units under test: the polar core, its mounts
// on the frame and the surface, and the Pie, Track and Center parts. Oracles, written by hand as
// React Fuse's pie-chart and polar-chart-root browser tests write them: d3's pie rule, where shares
// of 100 put slice i between 0°, 180°, 288°, 342° and 360°; the dictionary's Bokmål names, such as
// "Strøm: 50, 50 prosent" and "Bruk piltastene for å gå mellom delene."; October's bill of
// 1,386 kr, whose shares round together to 44, 32, 21 and 3; the fold under the six-slice cap; and
// the seam a leaving slice collapses onto, which the next slice that stays starts at.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import {
  nextFrames,
  nextTaskAfterFrame,
  pollFrames,
  recordFrames,
  useFakeFrames,
  useFakeTimeouts,
} from "../../fuse/test/animation-frames";
import {
  activeSlice,
  centerText,
  clientPoint,
  dialPoint,
  hoverAt,
  pieSvg,
  sectors,
  toggleColumn,
} from "../../fuse/test/chart/pie";
import { pointHeld } from "../../fuse/test/clock-neutral-input";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { BarChart, PieChart } from "../src/chart";
import type { ChartConfig, PieChartParts } from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";
import { expectShadowTooltip } from "./chart-shadow";
import { mountEffect } from "./mount";
import { tabIntoPlot } from "./plot-tab";

/** Shares of 100: slice i spans 0 to 180, 180 to 288, 288 to 342 and 342 to 360. */
const HALVES = [
  { part: "strom", kr: 50 },
  { part: "nettleie", kr: 30 },
  { part: "avgifter", kr: 15 },
  { part: "fast", kr: 5 },
];

const HALVES_CONFIG = {
  strom: { label: "Strøm", color: "chart-1" },
  nettleie: { label: "Nettleie", color: "chart-2" },
  avgifter: { label: "Avgifter", color: "chart-3" },
  fast: { label: "Fastledd", color: "chart-4" },
} as const satisfies ChartConfig;

/** October's bill, 1,386 kr: shares 44.16, 31.60, 20.71 and 3.54, rounding together to 44, 32, 21 and 3. */
const BILL = [
  { part: "strom", kr: 612 },
  { part: "nettleie", kr: 438 },
  { part: "avgifter", kr: 287 },
  { part: "fast", kr: 49 },
];

const NOK = { style: "currency", currency: "NOK", maximumFractionDigits: 0 } as const;

/** Eight categories over 100 kr. Under the six-slice cap gebyr, rente and avrunding fold into Other. */
const FOLD_CONFIG = {
  strom: { label: "Strøm", color: "chart-1" },
  nettleie: { label: "Nettleie", color: "chart-2" },
  avgifter: { label: "Avgifter", color: "chart-3" },
  fast: { label: "Fastledd", color: "chart-4" },
  mva: { label: "Mva", color: "chart-5" },
  gebyr: { label: "Gebyr", color: "chart-6" },
  rente: { label: "Rente", color: "chart-7" },
  avrunding: { label: "Avrunding", color: "chart-8" },
} as const satisfies ChartConfig;

const FOLD_BEFORE = [
  { part: "strom", kr: 10 },
  { part: "nettleie", kr: 40 },
  { part: "avgifter", kr: 20 },
  { part: "fast", kr: 10 },
  { part: "mva", kr: 8 },
  { part: "gebyr", kr: 6 },
  { part: "rente", kr: 4 },
  { part: "avrunding", kr: 2 },
];

/** The fold's rows without nettleie: seven rows of 60. */
const FOLD_AFTER = FOLD_BEFORE.filter(({ part }) => part !== "nettleie");

/** Avgifter's start after the drop, 10 of 60. */
const SEAM = (10 / 60) * 360;

/** A ghost's start and end edges, in degrees clockwise from 12 o'clock, or null with no ghost. */
const edges = (host: HTMLElement): readonly [number, number] | null => {
  // The ghost is aria-hidden plot output, read by its slot.
  const ghost = host.querySelector<SVGPathElement>('[data-slot="pie-chart-ghost"]');
  if (ghost === null) return null;
  const length = ghost.getTotalLength();
  const angles = Array.from({ length: 200 }, (_, step) => {
    const { x, y } = ghost.getPointAtLength((length * step) / 199);
    return ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
  });
  return [Math.min(...angles), Math.max(...angles)];
};

/** Seven rows past the cap of 6: the two smallest, 4 and 6 of 110, fold into Other. */
const SEVEN = ["a", "b", "c", "d", "e", "f", "g"].map((part, index) => ({
  part,
  kr: [30, 25, 20, 15, 6, 4, 10][index] ?? 0,
}));

const SEVEN_CONFIG = {
  a: { label: "A", color: "chart-1" },
  b: { label: "B", color: "chart-2" },
  c: { label: "C", color: "chart-3" },
  d: { label: "D", color: "chart-4" },
  e: { label: "E", color: "chart-5" },
  f: { label: "F", color: "chart-6" },
  g: { label: "G", color: "chart-7" },
} as const satisfies ChartConfig;

/** Six short categories, whose outside labels at 320 px need more room than the default gutter. */
const SIX_CONFIG = {
  a: { label: "Strøm", color: "chart-1" },
  b: { label: "Nettleie", color: "chart-2" },
  c: { label: "Avgifter", color: "chart-3" },
  d: { label: "Fastledd", color: "chart-4" },
  e: { label: "Påslag", color: "chart-5" },
  f: { label: "Mva.", color: "chart-6" },
} as const satisfies ChartConfig;

const SIX = Object.keys(SIX_CONFIG).map((part, index) => ({ part, kr: 60 - index * 8 }));

const DATA = {
  halves: HALVES,
  bill: BILL,
  fold: FOLD_BEFORE,
  foldAfter: FOLD_AFTER,
  seven: SEVEN,
  six: SIX,
  none: [],
  zeros: HALVES.map((row) => ({ ...row, kr: 0 })),
} as const;
const Data = Schema.Literals(["halves", "bill", "fold", "foldAfter", "seven", "six", "none", "zeros"]);
type Data = typeof Data.Type;

/** The parts a scene draws in the chart's body. */
const Body = Schema.Literals([
  "pie",
  "center",
  "legend",
  "folded",
  "toggles",
  "table",
  "tooltip",
  "short",
  "outside",
  "sideToggles",
  "glow",
  "look",
]);
type Body = typeof Body.Type;

/** The Pie's corner radius and the Labels' position, which the "look" body draws by. */
type Look = {
  readonly corner: number;
  readonly position: "inside" | "outside";
};

const body = <Msg>(pie: PieChartParts<Msg>, h: Html.H<Msg>, parts: Body, look: Look) => {
  switch (parts) {
    case "look":
      return [
        pie.pie({ cornerRadius: look.corner }),
        pie.labels({ position: look.position, content: (entry) => [entry.share()] }),
      ];
    case "pie":
      return [pie.pie()];
    case "legend":
      return [pie.pie(), pie.legend()];
    case "folded":
      return [pie.pie(), pie.legend({ series: ["f"] })];
    case "toggles":
      return [pie.pie(), pie.legendToggleGroup()];
    case "table":
      return [pie.pie(), pie.table()];
    case "tooltip":
      return [pie.pie(), pie.tooltip()];
    case "short":
      return [pie.pie(), pie.labels({ content: (entry) => [entry.share()] })];
    case "outside":
      return [pie.pie(), pie.labels({ position: "outside" })];
    case "sideToggles":
      return [pie.pie(), pie.labels({ position: "outside" }), pie.legendToggleGroup({ side: "start" })];
    case "glow":
      return [pie.glow({ dataKey: "strom" }), pie.pie()];
    case "center":
      return [
        pie.pie(),
        pie.center(
          h.div,
          pie.centerValue(),
          pie.centerShare(),
          pie.centerMax(),
          pie.centerName({ text: "Totalt" })
        ),
      ];
  }
};

const Scene = UiSchema.TaggedEnum({
  SetData: { data: Data },
  Selected: { key: Schema.NullOr(Schema.String) },
  AddedTooltip: {},
  Cornered: {},
  MovedOut: {},
  Widened: {},
});

const SceneProps = Schema.Struct({
  data: Data,
  body: Body,
  intro: Schema.Boolean,
  money: Schema.Boolean,
  innerRadius: Schema.Finite,
  defaultActiveKey: Schema.NullOr(Schema.String),
  /** The data the scene has a button for. */
  swaps: Schema.Array(Data),
  /** The chart's width in CSS pixels. */
  width: Schema.Finite,
  /** The room above the chart inside a 300 px scroller, or 0 for no scroller. */
  below: Schema.Finite,
  /** The Pie's first corner radius, which the corner button turns to 8. */
  corner: Schema.Finite,
});
type SceneProps = typeof SceneProps.Type;

const fold = (data: Data) => data === "fold" || data === "foldAfter";

/** A pie in a 320 px box, in Bokmål, and the buttons that change its data. */
const PieScene = Html.component({
  name: "PieScene",
  props: SceneProps,
  model: Schema.Struct({
    data: Data,
    selected: Schema.NullOr(Schema.String),
    tooltip: Schema.Boolean,
    corner: Schema.Finite,
    position: Schema.Literals(["inside", "outside"]),
    width: Schema.Finite,
  }),
  message: Scene,
}).make({
  init: ({ props }) => ({
    data: props.data,
    selected: null,
    tooltip: false,
    corner: props.corner,
    position: "inside" as const,
    width: props.width,
  }),
  update: {
    SetData: ($, { data }) => $.evolve({ data }),
    Selected: ($, { key }) => $.evolve({ selected: key }),
    AddedTooltip: ($) => $.evolve({ tooltip: true }),
    Cornered: ($) => $.evolve({ corner: 8 }),
    MovedOut: ($) => $.evolve({ position: "outside" as const }),
    Widened: ($) => $.evolve({ width: 400 }),
  },
  view: (h, model) => {
    const { props } = h;
    const config: ChartConfig = fold(model.data)
      ? FOLD_CONFIG
      : model.data === "seven"
        ? SEVEN_CONFIG
        : model.data === "six"
          ? SIX_CONFIG
          : HALVES_CONFIG;
    const chart = PieChart(h, {
      label: "Regning",
      props: {
        data: DATA[model.data],
        config,
        nameKey: "part",
        valueKey: "kr",
        valueFormat: props.money ? NOK : undefined,
        innerRadius: props.innerRadius,
        intro: props.intro ? undefined : "none",
        selectedKey: model.selected,
        defaultActiveKey: props.defaultActiveKey ?? undefined,
      },
      onEmit: (event) => Scene.Selected({ key: event.key }),
      view: (parts) =>
        parts.root(h.figure, ...body(parts, h, props.body, model), model.tooltip ? parts.tooltip() : null),
    });
    const button = (id: string, message: typeof Scene.Type) =>
      h.button.key(id).attrs({ type: "button", id }).on("click", message).children(id);
    return h.div.children(
      ...props.swaps.map((data) => button(`data-${data}`, Scene.SetData({ data }))),
      LocaleProvider(h, {
        props: { locale: "nb-NO" },
        view: () => {
          const box = h.div.attr("style", `width:${String(model.width)}px`).children(chart);
          // The button sits after the chart, so a Tab from the page reaches the chart first.
          const scrolled =
            props.below === 0
              ? box
              : h.div
                  .attrs({ "data-testid": "scroller", style: "height:300px;overflow:auto" })
                  .children(h.div.attr("style", `height:${String(props.below)}px`), box);
          return h.div.children(
            scrolled,
            button("add-tooltip", Scene.AddedTooltip()),
            button("corner", Scene.Cornered()),
            button("move-out", Scene.MovedOut()),
            button("widen", Scene.Widened())
          );
        },
      })
    );
  },
});

/** Mounts a scene, the four halves as a donut with no entrance unless told. */
const mountPie = (scene: Partial<SceneProps> = {}, parent?: ParentNode) => {
  const props: SceneProps = {
    data: "halves",
    body: "pie",
    intro: false,
    money: false,
    innerRadius: 0.5,
    defaultActiveKey: null,
    swaps: [],
    width: 320,
    below: 0,
    corner: 0,
    ...scene,
  };
  const { host } = mountEffect(
    (container, key) => BrowserHost.mount(PieScene, props, container, { key }),
    parent
  );
  return host;
};

/** Sends a scene message by its button, a click that moves no pointer. */
const press = (id: string) => {
  const button = document.querySelector<HTMLButtonElement>(`#${CSS.escape(id)}`);
  if (button === null) throw new Error(`no button ${id}`);
  button.click();
};

/** The figure a polar Root renders, which every polar Root marks with data-polar. */
const figureOf = (host: HTMLElement) => {
  const figure = host.querySelector<HTMLElement>("[data-polar]");
  if (figure === null) throw new Error("no polar figure");
  return figure;
};

/** The focused option's name, position and set size. */
const focused = () => {
  const element = document.activeElement;
  return [
    element?.getAttribute("aria-label") ?? null,
    element?.getAttribute("aria-posinset") ?? null,
    element?.getAttribute("aria-setsize") ?? null,
  ];
};

it("anchors the tooltip in a shadow root and keeps the option focused across a window switch", async () => {
  await expectShadowTooltip((box) => {
    mountPie({ body: "tooltip" }, box);
  });
});

describe("the polar Root's structure", () => {
  it("renders the description, the instructions, the listbox and the status in order", () => {
    const host = mountPie();
    const figure = figureOf(host);
    expect(figure.getAttribute("data-slot")).toBe("pie-chart");
    expect(figure.getAttribute("aria-label")).toBe("Regning");
    expect(
      [...figure.querySelectorAll("[data-slot]")]
        .map((element) => element.getAttribute("data-slot"))
        .filter((slot) =>
          [
            "chart-description",
            "chart-instructions",
            "chart-surface",
            "pie-chart-pie",
            "chart-status",
          ].includes(slot ?? "")
        )
    ).toEqual(["chart-description", "chart-instructions", "chart-surface", "pie-chart-pie", "chart-status"]);
    // The described-by paragraphs are hidden by the stylesheet, so they are read by slot.
    expect(figure.querySelector('[data-slot="chart-description"]')?.textContent).toBe(
      "Kakediagram med 4 deler, totalt 100. Strøm: 50, 50 prosent. Nettleie: 30, 30 prosent. Avgifter: 15, 15 prosent. Fastledd: 5, 5 prosent."
    );
    expect(figure.querySelector('[data-slot="chart-instructions"]')?.textContent).toBe(
      "Bruk piltastene for å gå mellom delene."
    );
    const listbox = page.getByRole("listbox").element();
    expect(listbox.getAttribute("aria-label")).toBe("Regning, datapunkter");
    expect(listbox.getAttribute("aria-orientation")).toBe("vertical");
  });
});

describe("the slices, by d3's pie rule", () => {
  it("fills each slice where its share puts it, and picks the slice under the pointer by angle", async () => {
    const host = mountPie();
    const drawn = sectors(host);
    expect(drawn).toHaveLength(4);
    // The frame writes the slices in a microtask after the commit.
    await nextFrames(1);
    // Each slice's bisector, three quarters out, lies in its own fill and in no other.
    const bisectors = [90, 234, 315, 351];
    bisectors.forEach((angle, index) => {
      expect(drawn.map((path) => path.isPointInFill(dialPoint(angle, 0.75)))).toEqual(
        drawn.map((_, other) => other === index)
      );
    });
    const svg = pieSvg(host);
    for (const [index, angle] of bisectors.entries()) {
      const point = dialPoint(angle, 0.75);
      await hoverAt(...clientPoint(svg, point.x, point.y));
      await pollFrames(() => activeSlice(host), index);
    }
  });

  it("redraws its slices with the corner radius the Pie names after it changes on the same data", async () => {
    // The view draws each slice at rest, and the frame paints every slice again when the box resizes.
    const rounded = mountPie({ body: "look", corner: 8 });
    await nextFrames(5);
    const oracle = sectors(rounded).map((path) => path.getAttribute("d"));
    rounded.remove();
    const host = mountPie({ body: "look" });
    await nextFrames(5);
    press("corner");
    await nextFrames(3);
    press("widen");
    await nextFrames(5);
    expect(sectors(host).map((path) => path.getAttribute("d"))).toEqual(oracle);
  });

  it("pins the slice it holds on a click", async () => {
    const host = mountPie();
    await nextFrames(1);
    const point = dialPoint(234, 0.75);
    await hoverAt(...clientPoint(pieSvg(host), point.x, point.y));
    await pollFrames(() => activeSlice(host), 1);
    // The click lands in the hole, where the held slice stays.
    await userEvent.click(page.getByRole("listbox"));
    await pollFrames(() => figureOf(host).hasAttribute("data-pinned"), true);
    expect(activeSlice(host)).toBe(1);
  });
});

describe("the pie key map", () => {
  it("moves clockwise and wraps, with Home and End at the ends", async () => {
    mountPie();
    await tabIntoPlot();
    expect(focused()).toEqual(["Strøm: 50, 50 prosent", "1", "4"]);
    await userEvent.keyboard("{ArrowLeft}");
    await expect.poll(() => focused()[1]).toBe("4");
    await userEvent.keyboard("{ArrowRight}");
    await expect.poll(() => focused()[1]).toBe("1");
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(() => focused()).toEqual(["Nettleie: 30, 30 prosent", "2", "4"]);
    await userEvent.keyboard("{End}");
    await expect.poll(() => focused()[1]).toBe("4");
    await userEvent.keyboard("{Home}");
    await expect.poll(() => focused()[1]).toBe("1");
  });

  it("lets PageUp and PageDown propagate, and stops the first Escape after Enter pins", async () => {
    const host = mountPie();
    await tabIntoPlot();
    const keys: string[] = [];
    const record = (event: KeyboardEvent) =>
      keys.push(`${event.key}${event.defaultPrevented ? " handled" : ""}`);
    document.addEventListener("keydown", record);
    try {
      await userEvent.keyboard("{PageDown}{PageUp}");
      expect(keys).toEqual(["PageDown", "PageUp"]);
      await userEvent.keyboard("{Enter}");
      expect(figureOf(host).hasAttribute("data-pinned")).toBe(true);
      keys.length = 0;
      await userEvent.keyboard("{Escape}");
      expect(figureOf(host).hasAttribute("data-pinned")).toBe(false);
      expect(figureOf(host).hasAttribute("data-active")).toBe(false);
      await userEvent.keyboard("{Escape}");
      // The first Escape stops at the chart, so only the second reaches the document.
      expect(keys).toEqual(["Escape"]);
      expect(focused()[1]).toBe("1");
    } finally {
      document.removeEventListener("keydown", record);
    }
  });

  it("changes no slice's node on a key step, as the pop reads the figure's active place", async () => {
    const host = mountPie();
    await tabIntoPlot();
    await nextFrames(1);
    const records: MutationRecord[] = [];
    const observer = new MutationObserver((list) => records.push(...list));
    observer.observe(pieSvg(host), { attributes: true, childList: true, subtree: true, characterData: true });
    // Both keys land before the chart renders the first step.
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await nextFrames(2);
    await expect.poll(() => activeSlice(host)).toBe(2);
    records.push(...observer.takeRecords());
    observer.disconnect();
    expect(records).toEqual([]);
  });
});

describe("the labels", () => {
  const labels = (host: HTMLElement) => [
    ...host.querySelectorAll<HTMLElement>('[data-slot="pie-chart-label"]'),
  ];

  it("draws each outside label's leader from the rim at its slice's bisector", async () => {
    const host = mountPie({ body: "outside" });
    await nextFrames(1);
    expect(host.querySelector('[data-slot="pie-chart-labels"]')?.hasAttribute("data-outside")).toBe(true);
    expect(labels(host).map((label) => label.getAttribute("data-placement"))).toEqual([
      "outside",
      "outside",
      "outside",
      "outside",
    ]);
    const leaders = [...host.querySelectorAll('[data-slot="pie-chart-leader"]')];
    [90, 234, 315, 351].forEach((angle, index) => {
      const [anchor = ""] = (leaders[index]?.getAttribute("points") ?? "").split(" ");
      const [x = Number.NaN, y = Number.NaN] = anchor.split(",").map(Number);
      const rim = dialPoint(angle, 1);
      expect(x).toBeCloseTo(rim.x, 3);
      expect(y).toBeCloseTo(rim.y, 3);
    });
  });

  it("moves its labels outside when the Labels part's position changes on the same data", async () => {
    const host = mountPie({ body: "look" });
    await expect.poll(() => labels(host)[0]?.getAttribute("data-placement")).toBe("inside");
    await nextFrames(5);
    press("move-out");
    await expect
      .poll(() => labels(host).map((label) => label.getAttribute("data-placement")))
      .toEqual(["outside", "outside", "outside", "outside"]);
  });

  it("places each label by its measured box, inside its slice where the box fits", async () => {
    // The server sizes Strøm's label from "Strøm 50 %", which does not fit its half of a 160 px
    // ring. The template prints the share alone, whose measured box fits.
    const host = mountPie({ body: "short" });
    await expect.poll(() => labels(host)[0]?.getAttribute("data-placement")).toBe("inside");
    expect(labels(host)[0]?.textContent).toBe("50\u00a0%");
  });
});

describe("the glow", () => {
  it("paints its slice's path in every frame of a tween", async () => {
    const host = mountPie({ body: "glow", swaps: ["bill"] });
    await nextFrames(1);
    const glow = host.querySelector('[data-slot="pie-chart-glow"]');
    const [strom] = sectors(host);
    expect(glow?.getAttribute("d")).toBe(strom?.getAttribute("d"));
    press("data-bill");
    for (let frame = 0; frame < 4; frame += 1) {
      await nextFrames(1);
      expect(glow?.getAttribute("d")).toBe(strom?.getAttribute("d"));
    }
    // The frames sampled the tween, not its end.
    const sampled = strom?.getAttribute("d");
    await nextFrames(60);
    expect(strom?.getAttribute("d")).not.toBe(sampled);
    expect(glow?.getAttribute("d")).toBe(strom?.getAttribute("d"));
  });
});

describe("the legend", () => {
  it("lists the kept categories and then Other with its count", () => {
    mountPie({ data: "seven", body: "legend" });
    expect(
      page
        .getByRole("listitem")
        .elements()
        .map((item) => item.textContent)
    ).toEqual(["A", "B", "C", "D", "G", "Annet, 2\u00a0kategorier"]);
  });

  it("shows the config label and paint for a folded key, with no series ordinal", () => {
    const host = mountPie({ data: "seven", body: "folded" });
    const item = page.getByRole("listitem").element();
    expect(item.textContent).toBe("F");
    // A folded key draws no slice, so it carries no series ordinal.
    expect(item.hasAttribute("data-series")).toBe(false);
    // The swatch is aria-hidden decoration, read by its slot.
    const swatch = host.querySelector<HTMLElement>('[data-slot="chart-swatch"]');
    expect(swatch?.style.getPropertyValue("--chart-swatch-paint")).toBe(
      "var(--chart-color-f, var(--chart-6))"
    );
    expect(swatch?.hasAttribute("data-series")).toBe(false);
  });

  it("dims every slice but the selected category's, and names its toggles with the category word", async () => {
    const host = mountPie({ body: "toggles" });
    expect(page.getByRole("group", { name: "Kategorier" }).elements()).toHaveLength(1);
    await userEvent.click(page.getByRole("button", { name: "Nettleie" }));
    for (const animation of host.getAnimations({ subtree: true })) animation.finish();
    expect(sectors(host).map((path) => getComputedStyle(path).opacity)).toEqual([
      "0.45",
      "1",
      "0.45",
      "0.45",
    ]);
  });

  it("stacks a start group's toggles one per line under the dial, each centered on it", async () => {
    // At 320 px the outside labels name a room, so the group moves under the dial and stays a
    // column, one toggle per line, each centered under the dial at its own width.
    const host = mountPie({ data: "six", body: "sideToggles" });
    // The labels name their room after they measure, and the group moves under the dial then.
    await expect.poll(() => host.querySelector("[data-room]")).not.toBeNull();
    const { tops, offsets, narrower } = toggleColumn(host);
    expect(tops.slice(1).map((top, index) => top > (tops[index] ?? top))).toEqual(Array(5).fill(true));
    for (const offset of offsets) expect(Math.abs(offset)).toBeLessThanOrEqual(1);
    expect(narrower).toEqual(Array(6).fill(true));
  });

  it("drops the highlight when the hovered toggle's category leaves the data", async () => {
    const host = mountPie({ body: "toggles", data: "seven", swaps: ["halves", "seven"] });
    // A pointer that enters G's toggle, which the data then drops from under it. The event is sent
    // with no pointer move, so no other toggle the new layout puts there takes the hover.
    page
      .getByRole("button", { name: "G" })
      .element()
      .dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    await expect.poll(() => figureOf(host).style.getPropertyValue("--chart-highlight")).toBe("6");
    press("data-halves");
    await nextFrames(2);
    // G has no slice now, so no slice holds the highlight and none dims, as React Fuse's Root reads
    // a key outside the selectable ones.
    expect(figureOf(host).style.getPropertyValue("--chart-highlight")).toBe("");
    // G comes back with a new toggle, which no pointer has entered.
    press("data-seven");
    await expect.poll(() => page.getByRole("button", { name: "G" }).elements()).toHaveLength(1);
    await nextFrames(2);
    expect(figureOf(host).style.getPropertyValue("--chart-highlight")).toBe("");
  });

  it("selects the focused slice with Enter under a toggle group, and announces it", async () => {
    const host = mountPie({ body: "toggles" });
    await tabIntoPlot();
    await userEvent.keyboard("{Enter}");
    await expect
      .poll(() => page.getByRole("button", { name: "Strøm" }).element().getAttribute("aria-pressed"))
      .toBe("true");
    await expect.poll(() => page.getByRole("status").element().textContent.trim()).toBe("Strøm valgt");
    expect(figureOf(host).hasAttribute("data-pinned")).toBe(false);
  });

  it("ends every second announcement with a no-break space, as React Fuse's status region does", async () => {
    mountPie({ body: "toggles" });
    await tabIntoPlot();
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => page.getByRole("status").element().textContent).toBe("Strøm valgt");
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await expect
      .poll(() => page.getByRole("button", { name: "Nettleie" }).element().getAttribute("aria-pressed"))
      .toBe("true");
    expect(page.getByRole("status").element().textContent).toBe("Nettleie valgt\u00a0");
  });
});

describe("the table", () => {
  it("lists every category with its value and share", () => {
    mountPie({ body: "table" });
    const table = page.getByRole("table").element();
    expect([...table.querySelectorAll("thead th")].map((cell) => cell.textContent)).toEqual([
      "Kategori",
      "Verdi",
      "Andel",
    ]);
    // Each cell prints its text beside a hidden spoken twin, so the printed text is read.
    const printed = [...table.querySelectorAll("tbody tr")].map((row) =>
      [...row.children].map(
        (cell) => cell.querySelector('[aria-hidden="true"]')?.textContent ?? cell.textContent
      )
    );
    expect(printed).toEqual([
      ["Strøm", "50", "50\u00a0%"],
      ["Nettleie", "30", "30\u00a0%"],
      ["Avgifter", "15", "15\u00a0%"],
      ["Fastledd", "5", "5\u00a0%"],
    ]);
  });

  it("moves focus to the table when shown, and back to its button when hidden", async () => {
    mountPie({ body: "table" });
    const table = page.getByRole("table").element();
    expect(table.getAttribute("tabindex")).toBe("-1");
    await userEvent.click(page.getByRole("button", { name: "Vis som tabell" }));
    await expect.poll(() => document.activeElement).toBe(table);
    expect(table.getAttribute("tabindex")).toBe("0");
    await userEvent.click(page.getByRole("button", { name: "Skjul tabell" }));
    expect(document.activeElement).toBe(page.getByRole("button", { name: "Vis som tabell" }).element());
  });
});

describe("the center", () => {
  it("prints the total with nothing active, then the active slice's value and its share in the pie's set", async () => {
    const host = mountPie({ data: "bill", body: "center", money: true, innerRadius: 0.62 });
    expect(centerText(host, "pie-chart-center-value")).toBe("1 386 kr");
    expect(centerText(host, "pie-chart-center-share")).toBe("");
    expect(centerText(host, "pie-chart-center-max")).toBe("");
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(() => centerText(host, "pie-chart-center-value")).toBe("438 kr");
    await expect.poll(() => centerText(host, "pie-chart-center-share")).toBe("32 %");
    // The name line prints the active slice's label, and its idle text with nothing active.
    await expect
      .poll(() => host.querySelector('[data-slot="pie-chart-center-name"]')?.textContent)
      .toBe("Nettleie");
  });

  it("swaps its digits at once on a key step, and rolls them on a deliberate hover step", async () => {
    const host = mountPie({ data: "bill", body: "center", money: true, innerRadius: 0.62 });
    await nextFrames(1);
    const rolling = () =>
      [...host.querySelectorAll('[data-slot="pie-chart-center-value"] [data-part="reel"]')].some(
        (reel) => reel.getAnimations().length > 0
      );
    await tabIntoPlot();
    // Nettleie's 438 kr and Avgifter's 287 kr have one shape, so only the step decides the swap.
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowDown}");
    await pollFrames(() => centerText(host, "pie-chart-center-value"), "287\u00a0kr");
    expect(rolling()).toBe(false);
    // The first hover step comes long after any other, so Strøm's 612 kr rolls in.
    const point = dialPoint(90, 0.81);
    await hoverAt(...clientPoint(pieSvg(host), point.x, point.y));
    await pollFrames(() => centerText(host, "pie-chart-center-value"), "612\u00a0kr");
    expect(rolling()).toBe(true);
  });

  it("starts on Other when the default names a folded category, and on nothing for a category with no row", () => {
    const name = (host: HTMLElement) =>
      host.querySelector('[data-slot="pie-chart-center-name"]')?.textContent;
    // The count joins its word with a no-break space.
    expect(name(mountPie({ data: "fold", body: "center", defaultActiveKey: "rente" }))).toBe(
      "Annet, 3 kategorier"
    );
    expect(name(mountPie({ data: "fold", body: "center", defaultActiveKey: "fast" }))).toBe("Fastledd");
    expect(name(mountPie({ data: "halves", body: "center", defaultActiveKey: "mva" }))).toBe("Totalt");
  });
});

describe("motion", () => {
  it("collapses a slice removed outright onto the next slice that stays, not onto Other", async () => {
    // Under the six-slice cap nettleie spans 36° to 180°. Without its row, seven rows of 60 remain
    // and avgifter, the next slice that stays, starts after strøm's 10 of 60, at 60°, while Other
    // starts at 324°.
    useFakeFrames();
    const host = mountPie({ data: "fold", swaps: ["foldAfter"] });
    await vi.advanceTimersByTimeAsync(16);
    press("data-foldAfter");
    // A frame paints its slices in a microtask, which the async steps let run.
    await vi.advanceTimersByTimeAsync(16);
    const first = edges(host);
    let last = first;
    // Ten seconds of frames bound the loop well past any exit.
    for (let frame = 0; frame < 625; frame += 1) {
      await vi.advanceTimersByTimeAsync(16);
      const outline = edges(host);
      if (outline === null) break;
      last = outline;
    }
    expect(edges(host)).toBeNull();
    if (first === null || last === null) throw new Error("the leaving slice drew no ghost");
    // The start edge climbs and the end edge falls, and in the last frame both lie near the seam.
    expect(first[0]).toBeLessThan(last[0]);
    expect(first[1]).toBeGreaterThan(last[1]);
    expect(Math.abs(last[0] - SEAM)).toBeLessThan(6);
    expect(Math.abs(last[1] - SEAM)).toBeLessThan(6);
  });

  it("moves the slices on from where they show when new data lands before a frame", async () => {
    // Strøm's 50 of 100 runs to 180°, and its 612 of 1,386 to 159°. The press lands before any
    // frame, so the tween starts at 180° and the slice still covers 170° until frames run.
    useFakeFrames();
    const host = mountPie({ data: "halves", swaps: ["bill"] });
    const covers170 = () => sectors(host)[0]?.isPointInFill(dialPoint(170, 0.75));
    press("data-bill");
    await vi.advanceTimersByTimeAsync(0);
    // The bill has committed, so a slice drawn at its rest would end at 159°.
    expect(host.querySelector('[data-slot="chart-description"]')?.textContent).toContain("Strøm: 612");
    expect(covers170()).toBe(true);
    await vi.advanceTimersByTimeAsync(16 * 60);
    expect(covers170()).toBe(false);
  });

  it("writes data-drawn once the entrance starts", async () => {
    const host = mountPie({ intro: true });
    await expect.poll(() => figureOf(host).hasAttribute("data-drawn")).toBe(true);
  });
});

/** The popup, which is aria-hidden, so its slot is the only locator. */
const popup = () => document.querySelector<HTMLElement>('[data-slot="chart-tooltip"]');
/** The popup's positioner. */
const positionerOf = (): HTMLElement => {
  const node = popup()?.parentElement;
  if (node == null) throw new Error("no popup");
  return node;
};
/** The lane the positioner rests in. */
const side = () => positionerOf().getAttribute("data-side");
/** The popup's label and its rows' text. */
const readout = () => {
  const node = popup();
  return {
    label: node?.querySelector('[data-slot="chart-tooltip-label"]')?.textContent ?? null,
    rows: [...(node?.querySelectorAll('[data-slot="chart-tooltip-item"]') ?? [])].map(
      (row) => row.textContent
    ),
  };
};
/** Whether the popup shows: its positioner is open and it paints. */
const shows = () => {
  const node = popup();
  return node !== null && positionerOf().matches(":popover-open") && getComputedStyle(node).opacity === "1";
};
/** The dial's box, the listbox's. */
const dial = () => page.getByRole("listbox").element().getBoundingClientRect();
/** Hovers a point on the dial, in degrees clockwise from 12 o'clock and units of the outer radius. */
const hoverDial = async (host: HTMLElement, angle: number, radius: number) => {
  const point = dialPoint(angle, radius);
  await hoverAt(...clientPoint(pieSvg(host), point.x, point.y));
};
/** A viewport wide enough for the side lanes, put back after the test. */
const wideViewport = async () => {
  await page.viewport(1024, 768);
  onTestFinished(() => page.viewport(414, 896));
};

describe("the pie's tooltip", () => {
  it("rests in the side lane on the active slice's half, outside the rim, with the active slice's row alone", async () => {
    await wideViewport();
    const host = mountPie({ body: "tooltip", width: 800 });
    await nextFrames(1);
    // Strøm spans 0° to 180°, so 90° rests its popup to the right of the dial.
    await hoverDial(host, 90, 0.75);
    await pollFrames(shows, true);
    // One row, the swatch's empty span, then Strøm's label and its value.
    expect(readout()).toEqual({ label: "Strøm", rows: ["Strøm50"] });
    expect(side()).toBe("right");
    expect(positionerOf().getBoundingClientRect().left).toBeGreaterThan(dial().right);
    // Nettleie spans 180° to 288°, so 260° turns the popup into the left lane.
    await hoverDial(host, 260, 0.75);
    await pollFrames(() => readout().label, "Nettleie");
    await pollFrames(side, "left");
    expect(positionerOf().getBoundingClientRect().right).toBeLessThan(dial().left);
    // A pie's popup rests at the dial's height whatever slice its lane shows: Avgifter, 288° to
    // 342°, keeps Nettleie's place.
    const top = positionerOf().getBoundingClientRect().top;
    await hoverDial(host, 315, 0.75);
    await pollFrames(() => readout().label, "Avgifter");
    await nextFrames(2);
    expect(positionerOf().getBoundingClientRect().top).toBeCloseTo(top, 0);
  });

  it("keeps the slice while the pointer crosses the gap past the rim to its popup", async () => {
    await wideViewport();
    useFakeTimeouts();
    const host = mountPie({ body: "tooltip", width: 800 });
    await nextFrames(1);
    const start = clientPoint(pieSvg(host), dialPoint(90, 0.75).x, dialPoint(90, 0.75).y);
    await pointHeld(...start);
    await pollFrames(shows, true);
    const box = positionerOf().getBoundingClientRect();
    const target = { x: box.left + 12, y: (box.top + box.bottom) / 2 };
    // Two thirds of the way, past the rim and the surface's edge, inside the corridor to the popup.
    const gap = {
      x: start[0] + ((target.x - start[0]) * 2) / 3,
      y: start[1] + ((target.y - start[1]) * 2) / 3,
    };
    expect(gap.x).toBeGreaterThan(dial().right);
    await pointHeld(gap.x, gap.y);
    await pointHeld(target.x, target.y);
    // Past the 120 ms a mouse that leaves the dial keeps its slice, then a render.
    vi.advanceTimersByTime(200);
    await nextFrames(2);
    expect([readout().label, popup()?.hasAttribute("data-open")]).toEqual(["Strøm", true]);
  });

  it("closes when the pointer leaves its popup for the page outside the figure", async () => {
    await wideViewport();
    useFakeTimeouts();
    const host = mountPie({ body: "tooltip", width: 800 });
    await nextFrames(1);
    const start = clientPoint(pieSvg(host), dialPoint(90, 0.75).x, dialPoint(90, 0.75).y);
    await pointHeld(...start);
    await pollFrames(shows, true);
    const box = positionerOf().getBoundingClientRect();
    await pointHeld(box.left + 12, (box.top + box.bottom) / 2);
    vi.advanceTimersByTime(200);
    await nextFrames(2);
    expect(popup()?.hasAttribute("data-open")).toBe(true);
    // Below the figure, which the popup's pointerout reaches and the surface's pointerleave does not.
    await pointHeld(box.left + 12, figureOf(host).getBoundingClientRect().bottom + 40);
    vi.advanceTimersByTime(200);
    await nextFrames(2);
    expect(popup()?.hasAttribute("data-open") ?? false).toBe(false);
  });

  it("closes a popup a click pinned on a press outside the figure", async () => {
    // Oracle: React Fuse's dismissal suite, which closes a pinned popup on a press outside the chart.
    const host = mountPie({ body: "tooltip" });
    await nextFrames(1);
    await hoverDial(host, 90, 0.75);
    await pollFrames(shows, true);
    // The click lands in the hole, where the held slice stays.
    await userEvent.click(page.getByRole("listbox"));
    await pollFrames(() => figureOf(host).hasAttribute("data-pinned"), true);
    // The page to the right of the figure, which holds nothing of the chart. Its mousedown keeps
    // focus where it is, as a toolbar button's does, so no blur closes the popup first.
    document.body.addEventListener("mousedown", (event) => event.preventDefault(), { once: true });
    const figure = figureOf(host).getBoundingClientRect();
    const pageBox = document.body.getBoundingClientRect();
    await userEvent.click(document.body, {
      position: { x: figure.right + 20 - pageBox.left, y: figure.top + 10 - pageBox.top },
    });
    await pollFrames(() => [shows(), figureOf(host).hasAttribute("data-pinned")], [false, false]);
  });

  it.each([
    ["no rows", "none"],
    ["only zeros", "zeros"],
  ] as const)("lets go of a pin on data with %s, and a hover opens once it fills again", async (_, gap) => {
    const host = mountPie({ body: "tooltip", swaps: [gap, "halves"] });
    await nextFrames(1);
    await hoverDial(host, 90, 0.75);
    await pollFrames(() => readout().label, "Strøm");
    await userEvent.click(page.getByRole("listbox"));
    await pollFrames(() => figureOf(host).hasAttribute("data-pinned"), true);
    press(`data-${gap}`);
    await pollFrames(() => page.getByRole("listbox").elements().length, 0);
    press("data-halves");
    await pollFrames(() => page.getByRole("listbox").elements().length, 1);
    // The options can be back a frame before the pin lets go, and a pinned chart ignores hovers.
    await pollFrames(() => figureOf(host).hasAttribute("data-pinned"), false);
    // Nettleie spans 180° to 288°.
    await hoverDial(host, 260, 0.75);
    await pollFrames(() => readout().label, "Nettleie");
    await pollFrames(shows, true);
  });

  it("rests below the dial where the figure leaves no side lane room", async () => {
    const host = mountPie({ body: "tooltip" });
    await nextFrames(1);
    await hoverDial(host, 90, 0.75);
    await pollFrames(shows, true);
    expect(side()).toBe("bottom");
    expect(positionerOf().getBoundingClientRect().top).toBeGreaterThanOrEqual(dial().bottom);
  });

  it("opens on a key fully opaque in every frame it shows, and Escape closes it and keeps focus", async () => {
    await wideViewport();
    mountPie({ body: "tooltip", width: 800 });
    const opened = recordFrames(
      () => {
        const node = popup();
        return node === null ? 0 : Number(getComputedStyle(node).opacity);
      },
      () => popup() !== null && shows()
    );
    await tabIntoPlot();
    const frames = await opened;
    const shown = frames.filter((opacity) => opacity > 0);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.filter((opacity) => opacity !== 1)).toEqual([]);
    expect(readout().label).toBe("Strøm");
    await userEvent.keyboard("{Escape}");
    await pollFrames(() => popup()?.hasAttribute("data-open") ?? false, false);
    // Focus stays on Strøm's option, the first of four.
    expect([document.activeElement?.getAttribute("role"), ...focused().slice(1)]).toEqual([
      "option",
      "1",
      "4",
    ]);
  });

  it("places a Tooltip that the view adds while a key holds a slice, with no other change", async () => {
    await wideViewport();
    mountPie({ width: 800 });
    await tabIntoPlot();
    expect(popup()).toBe(null);
    // The click moves no pointer and no focus, so the active slice and the chart's args stay.
    press("add-tooltip");
    await pollFrames(shows, true);
    expect([readout().label, side()]).toEqual(["Strøm", "right"]);
  });

  it("keeps a default slice's popup shut below the scroller's fold, and opens it once it scrolls into view", async () => {
    await wideViewport();
    mountPie({ body: "tooltip", width: 800, below: 900, defaultActiveKey: "nettleie" });
    // The observer's first reports land in tasks after the mount's frames.
    await nextTaskAfterFrame();
    await nextFrames(4);
    expect(positionerOf().matches(":popover-open")).toBe(false);
    page.getByTestId("scroller").element().scrollTop = 900;
    await pollFrames(shows, true, 120);
    expect(readout().label).toBe("Nettleie");
  });
});

/** Two parts of a bill, the first with a name long enough to wrap over many lines in a narrow popup. */
const LONG_BILL = [
  { part: "nettleie", kr: 900 },
  { part: "fast", kr: 100 },
];

const LONG_BILL_CONFIG = {
  nettleie: {
    label: "Nettleie, energiledd og fastledd inkludert forbruksavgift og Enova-avgift",
    color: "chart-1",
  },
  fast: { label: "Fastledd", color: "chart-2" },
} as const satisfies ChartConfig;

/**
 * A pie fixed 120 px above the viewport's bottom edge, with its long part's popup open by default:
 * the popup fits below the dial at its own width and not at the lane's 128 px floor.
 */
const LowPieScene = Html.component({
  name: "LowPieScene",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: {},
  view: (h) =>
    h.div.attr("style", "position:fixed;left:8px;bottom:120px;width:359px").children(
      PieChart(h, {
        label: "Regning",
        props: {
          data: LONG_BILL,
          config: LONG_BILL_CONFIG,
          nameKey: "part",
          valueKey: "kr",
          intro: "none",
          defaultActiveKey: "nettleie",
        },
        view: (parts) => parts.root(h.figure, parts.pie(), parts.tooltip()),
      })
    ),
});

describe("the pie's tooltip at a phone's width", () => {
  it("rests below the dial where it fits at its own width, though not at the lane's floor", async () => {
    // Oracle: React Fuse's polar anchor, whose first lane reads the popup laid out at its own width
    // with its content, and keeps the bottom lane while it fits. Fake frames hold back the content
    // measure queued for the next frame, so the positioner's resize report runs first, the order a
    // draw inside a frame gives.
    await page.viewport(375, 667);
    onTestFinished(() => page.viewport(414, 896));
    useFakeFrames();
    mountEffect((container, key) => BrowserHost.mount(LowPieScene, {}, container, { key }));
    await vi.advanceTimersByTimeAsync(16);
    // Resize observers report in the order they were made, so once this one sees the positioner laid
    // out, the placement's own observer, made when the popup opened, has measured it.
    await new Promise<void>((resolve) => {
      const watch = new ResizeObserver((entries) => {
        if (!entries.some((entry) => entry.contentRect.width > 0)) return;
        watch.disconnect();
        resolve();
      });
      watch.observe(positionerOf());
    });
    for (let frame = 0; frame < 8; frame += 1) await vi.advanceTimersByTimeAsync(16);
    const box = positionerOf().getBoundingClientRect();
    // The fixture's precondition: at the 128 px floor the popup is taller than the room below the
    // dial, and at its own width it fits there.
    const width = positionerOf().style.width;
    positionerOf().style.width = "128px";
    const atFloor = positionerOf().offsetHeight;
    positionerOf().style.width = width;
    expect(atFloor).toBeGreaterThan(window.innerHeight - dial().bottom);
    expect([side(), box.top >= dial().bottom, box.bottom <= window.innerHeight]).toEqual([
      "bottom",
      true,
      true,
    ]);
  });
});

const Nesting = Schema.Literals(["pie-in-bar", "bar-in-pie"]);
const NestedMessage = UiSchema.TaggedEnum({ Pressed: {} });

/** A chart with no toggle group whose body holds a chart of the other family with one. */
const NestedScene = Html.component({
  name: "NestedChartScene",
  props: Schema.Struct({ nesting: Nesting }),
  model: Schema.Struct({ presses: Schema.Finite }),
  message: NestedMessage,
}).make({
  init: () => ({ presses: 0 }),
  update: { Pressed: ($) => $.evolve({ presses: (presses) => presses + 1 }) },
  view: (h) => {
    const toggled = h.props.nesting === "pie-in-bar" ? "pie" : "bar";
    const pie = (...inner: ReadonlyArray<View.Input<typeof NestedMessage.Type, never>>) =>
      PieChart(h, {
        label: "Regning",
        props: {
          data: HALVES,
          config: HALVES_CONFIG,
          nameKey: "part",
          valueKey: "kr",
          intro: "none",
          selectedKey: null,
        },
        view: (parts) =>
          parts.root(h.figure, parts.pie(), toggled === "pie" ? parts.legendToggleGroup() : null, ...inner),
      });
    const bar = (...inner: ReadonlyArray<View.Input<typeof NestedMessage.Type, never>>) =>
      BarChart(h, {
        label: "Forbruk",
        props: {
          data: HALVES,
          config: { kr: { label: "Kroner", color: "chart-1" } },
          xKey: "part",
          intro: "none",
          selectedKey: null,
        },
        view: (chart) =>
          chart.root(
            h.figure,
            chart.bar({ dataKey: "kr" }),
            toggled === "bar" ? chart.legendToggleGroup() : null,
            ...inner
          ),
      });
    const scene = toggled === "pie" ? bar(pie()) : pie(bar());
    return LocaleProvider(h, {
      props: { locale: "nb-NO" },
      view: () => h.div.attr("style", "width:400px").children(scene),
    });
  },
});

describe("inside a chart of the other family", () => {
  it.each([
    ["a cartesian chart", "pie-in-bar", '[data-slot="chart"]'],
    ["a pie", "bar-in-pie", "[data-polar]"],
  ] as const)("pins on Enter in %s whose nested chart has a toggle group", async (_, nesting, outer) => {
    const { host } = mountEffect((container, key) =>
      BrowserHost.mount(NestedScene, { nesting }, container, { key })
    );
    await nextFrames(2);
    // The outer chart's surface is the page's first tab stop.
    await tabIntoPlot();
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => host.querySelector(outer)?.hasAttribute("data-pinned")).toBe(true);
  });
});
