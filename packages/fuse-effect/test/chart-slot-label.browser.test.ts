// The cartesian chart's SlotLabel in Chromium: the pill rolls each part of the active slot's label
// to its value, and a compact pill fades the tick labels its box covers. Expectations come from
// React Fuse's SlotLabel suite: the labels Intl prints for each slot, and the browser's own boxes
// of the pill and the ticks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import { nextFrames } from "../../fuse/test/animation-frames";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { BarChart, LineChart } from "../src/chart";
import { mountEffect } from "./mount";
import { tabIntoPlot } from "./plot-tab";

const ZONE = "Europe/Oslo";

/** `count` Oslo days from 20 September 2026 at local midnight, UTC+2 until 25 October, UTC+1 after. */
const days = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    day: new Date(Date.UTC(2026, 8, 20 + index) - (index <= 35 ? 2 : 1) * 3_600_000),
    kwh: 10 + ((index * 7) % 13),
  }));

/** Every kind of space as a plain one, since Fuse prints canonical spaces where Intl may not. */
const spaced = (text: string) => text.replace(/\s/gu, " ");

/** Day `index` as Intl prints it in Oslo. */
const intl = (index: number, options: Intl.DateTimeFormatOptions) =>
  spaced(
    new Intl.DateTimeFormat("nb-NO", { ...options, timeZone: ZONE }).format(days(index + 1)[index]?.day)
  );

const NAMES = ["North", "North East", "North West", "South"];
const LONG = { weekday: "long", day: "numeric", month: "long" } as const;

const Scene = Schema.Literals(["names", "days", "horizontal"]);
type Scene = typeof Scene.Type;

const Noop = UiSchema.TaggedEnum({ Noop: {} });

/** A chart 640 px wide with an x axis, a crosshair and a SlotLabel, the scene the props pick. */
const SlotLabelFixture = Html.component({
  name: "ChartSlotLabelScene",
  props: Schema.Struct({ scene: Scene }),
  model: Schema.Struct({}),
  message: Noop,
}).make({
  init: () => ({}),
  update: { Noop: ($) => $.model },
  view: (h) => {
    const figure = h.figure.style({ width: "640px", height: "240px" });
    const chart = (() => {
      switch (h.props.scene) {
        case "names":
        case "horizontal":
          return BarChart(h, {
            label: "Regioner",
            props: {
              data: NAMES.map((name, index) => ({ name, v: index + 1 })),
              config: { v: { label: "V", color: "chart-1" } },
              xKey: "name",
              selectedKey: null,
              intro: "none",
              locale: "nb-NO",
              orientation: h.props.scene === "names" ? "vertical" : "horizontal",
            },
            view: (chart) =>
              chart.root(
                figure,
                chart.xAxis(),
                chart.bar({ dataKey: "v" }),
                chart.crosshair(),
                chart.slotLabel()
              ),
          });
        case "days":
          return LineChart(h, {
            label: "Forbruk per dag",
            props: {
              data: days(90),
              config: { kwh: { label: "Forbruk", color: "chart-1" } },
              xKey: "day",
              interval: "day",
              timeZone: ZONE,
              selectedKey: null,
              intro: "none",
              locale: "nb-NO",
            },
            view: (chart) =>
              chart.root(
                figure,
                chart.xAxis(),
                chart.line({ dataKey: "kwh" }),
                chart.crosshair(),
                chart.slotLabel({ format: LONG })
              ),
          });
      }
    })();
    return h.div.children(h.button.attrs({ type: "button", id: "before" }).children("før"), chart);
  },
});

const mountScene = async (scene: Scene) => {
  mountEffect((container, key) => BrowserHost.mount(SlotLabelFixture, { scene }, container, { key }));
  await nextFrames(2);
};

const slotLabel = () => document.querySelector<HTMLElement>('[data-slot="chart-slot-label"]');
const parts = () => [...(slotLabel()?.querySelectorAll<HTMLElement>('[data-part="part"]') ?? [])];

/** Plays every glide and fade to its end. */
const settle = () => {
  for (const animation of document.getAnimations()) animation.finish();
};

/** The value each part shows: the item of its stack that sits in the part's clipped line. */
const shownText = () =>
  spaced(
    parts()
      .flatMap((part) => {
        const top = part.getBoundingClientRect().top;
        const item = [...part.querySelectorAll<HTMLElement>('[data-part="stack"] > span')].find(
          (candidate) => Math.abs(candidate.getBoundingClientRect().top - top) < 0.5
        );
        return item === undefined ? [] : [item.textContent];
      })
      .join("")
  );

/** Whether a pill at box `pill` covers a tick at box `tick`, or null within a pixel of an edge. */
const covers = (pill: DOMRect, tick: DOMRect): boolean | null => {
  const gap = Math.min(tick.right - pill.left, pill.right - tick.left);
  return Math.abs(gap) < 1 ? null : gap > 0;
};

/** Focuses the plot on its first slot. */
const focusFirst = async () => {
  document.querySelector<HTMLButtonElement>("#before")?.focus();
  await tabIntoPlot();
  await userEvent.keyboard("{Home}");
  await nextFrames(2);
  settle();
};

describe("Chart SlotLabel", () => {
  it("shows the right value of every part when labels have different numbers of parts", async () => {
    // "North" has one part and the other two have three, so two stacks hold an empty value.
    await mountScene("names");
    await focusFirst();
    const seen = [shownText()];
    for (let step = 1; step < NAMES.length; step += 1) {
      await userEvent.keyboard("{ArrowRight}");
      await nextFrames(2);
      settle();
      seen.push(shownText());
    }
    expect(seen).toEqual(NAMES);
  });

  it("prints a compact label in its format, and covers exactly the ticks under its box on each key step", async () => {
    // Above 60 days the pill prints one label. Oracle: Intl's label for each day, and the browser's
    // own boxes: a tick is covered when the pill's box overlaps it, and a tick within a pixel of an
    // edge is too close to call.
    await mountScene("days");
    await focusFirst();
    const ticks = [...document.querySelectorAll<HTMLElement>('[data-slot="chart-x-tick"]')];
    expect(slotLabel()?.hasAttribute("data-compact")).toBe(true);
    const texts: string[] = [];
    const wrong: number[] = [];
    let coveredAny = false;
    for (let step = 0; step < 30; step += 1) {
      if (step > 0) {
        await userEvent.keyboard("{ArrowRight}");
        await nextFrames(2);
        settle();
      }
      texts.push(spaced(parts()[0]?.textContent ?? ""));
      const pill = parts()[0]?.getBoundingClientRect();
      if (pill === undefined) throw new Error("no pill");
      const expected = ticks.map((tick) => covers(pill, tick.getBoundingClientRect()));
      const marked = ticks.map((tick) => tick.hasAttribute("data-covered"));
      if (expected.some((covered, index) => covered !== null && covered !== marked[index])) wrong.push(step);
      coveredAny ||= marked.some(Boolean);
    }
    expect(texts).toEqual(Array.from({ length: 30 }, (_, index) => intl(index, LONG)));
    expect(wrong).toEqual([]);
    expect(coveredAny).toBe(true);
  });

  it("covers the ticks under its box after the chart resizes", async () => {
    // Oracle: the browser's own boxes after the figure narrows by 40 px, which moves every tick and
    // keeps the tick count.
    await mountScene("days");
    await focusFirst();
    const figure = document.querySelector<HTMLElement>('[data-slot="chart"]');
    if (figure === null) throw new Error("no figure");
    for (let step = 0; step < 8; step += 1) await userEvent.keyboard("{ArrowRight}");
    await nextFrames(2);
    settle();
    figure.style.width = "600px";
    await nextFrames(4);
    const wrong: number[] = [];
    for (let step = 0; step < 12; step += 1) {
      await userEvent.keyboard("{ArrowRight}");
      await nextFrames(2);
      settle();
      const pill = parts()[0]?.getBoundingClientRect();
      if (pill === undefined) throw new Error("no pill");
      const ticks = [...document.querySelectorAll<HTMLElement>('[data-slot="chart-x-tick"]')];
      const expected = ticks.map((tick) => covers(pill, tick.getBoundingClientRect()));
      const marked = ticks.map((tick) => tick.hasAttribute("data-covered"));
      if (expected.some((covered, index) => covered !== null && covered !== marked[index])) wrong.push(step);
    }
    expect(wrong).toEqual([]);
  });

  it("draws no pill on a horizontal chart, whose axis prints every category", async () => {
    await mountScene("horizontal");
    await focusFirst();
    expect(document.querySelector('[data-slot="chart-crosshair"]')).not.toBeNull();
    expect(slotLabel()).toBeNull();
  });
});
