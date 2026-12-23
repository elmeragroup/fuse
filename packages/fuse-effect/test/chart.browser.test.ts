import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import year from "../../fuse-core/src/components/chart/format/fixtures/elhub/no1-household-hourly-2025-10_2026-09.json" with { type: "json" };
import { nextFrames, nextTaskAfterFrame, pollFrames, useFakeFrames } from "../../fuse/test/animation-frames";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { BarChart } from "../src/chart";
import type { ChartConfig } from "../src/chart";
import { serveAndHydrate } from "./hydrate";
import { mountEffect } from "./mount";
import { tabIntoPlot } from "./plot-tab";

// Expectations come from React Fuse's chart browser tests (chart-bar, chart-keyboard, chart-panel)
// and from the data each fixture draws: a bar's drawn height is its value over the axis's span, so
// two bars on a zero baseline stand in the ratio of their values.

const TWO = {
  a: { label: "A", color: "chart-1" },
  b: { label: "B", color: "chart-2" },
} as const satisfies ChartConfig;

const Row = Schema.Struct({ name: Schema.String, a: Schema.Finite, b: Schema.Finite });
type Row = typeof Row.Type;

const rowsOf = (values: readonly number[]): Row[] =>
  values.map((a, index) => ({ name: `k${String(index + 1)}`, a, b: a / 2 }));

const FixtureProps = Schema.Struct({
  rows: Schema.Array(Row),
  intro: Schema.Literals(["none", "left"]),
  /** The marks the chart draws of series `a`. */
  marks: Schema.Literals(["bar", "line", "both"]),
  /** Whether the chart draws a legend with values and the legend toggles. */
  legend: Schema.Boolean,
  /** The side of the legend toggles. */
  side: Schema.Literals(["top", "bottom", "start", "end"]),
});

const REORDERED = { b: TWO.b, a: TWO.a };
/** The config without b. Its wide type lets `selectedKey` keep naming b. */
const ONLY_A: ChartConfig = { a: TWO.a };

const FixtureMessage = UiSchema.TaggedEnum({
  Selected: { key: Schema.NullOr(Schema.String) },
  Pointed: { index: Schema.NullOr(Schema.Finite), key: Schema.NullOr(Schema.String) },
  Replaced: { rows: Schema.Array(Row) },
  Reordered: {},
  ToggledB: {},
});

const Fixture = Html.component({
  name: "ChartFixture",
  props: FixtureProps,
  model: Schema.Struct({
    selected: Schema.NullOr(Schema.String),
    pointed: Schema.NullOr(Schema.Finite),
    series: Schema.NullOr(Schema.String),
    rows: Schema.NullOr(Schema.Array(Row)),
    reordered: Schema.Boolean,
    withoutB: Schema.Boolean,
  }),
  message: FixtureMessage,
}).make({
  init: () => ({
    selected: null,
    pointed: null,
    series: null,
    rows: null,
    reordered: false,
    withoutB: false,
  }),
  update: {
    Selected: ($, { key }) => $.evolve({ selected: key }),
    Pointed: ($, { index, key }) => $.evolve({ pointed: index, series: key }),
    Replaced: ($, { rows }) => $.evolve({ rows }),
    Reordered: ($) => $.evolve({ reordered: (reordered) => !reordered }),
    ToggledB: ($) => $.evolve({ withoutB: (withoutB) => !withoutB }),
  },
  view: (h, model) =>
    h.div.children(
      h.button.attrs({ type: "button", id: "before" }).children("before"),
      h.output.attr("id", "pointed").children(model.pointed === null ? "none" : String(model.pointed)),
      h.output.attr("id", "pointed-series").children(model.series ?? "none"),
      h.output.attr("id", "selected-series").children(model.selected ?? "none"),
      BarChart(h, {
        label: "Energy",
        props: {
          data: model.rows ?? h.props.rows,
          config: model.withoutB ? ONLY_A : model.reordered ? REORDERED : TWO,
          xKey: "name",
          selectedKey: model.selected === "a" || model.selected === "b" ? model.selected : null,
          intro: h.props.intro,
          locale: "en-US",
        },
        onEmit: {
          RequestedSelectedKey: ({ key }) => FixtureMessage.Selected({ key }),
          ChangedActivePoint: ({ point }) =>
            FixtureMessage.Pointed({ index: point?.index ?? null, key: point?.key ?? null }),
        },
        view: (chart) =>
          chart.root(
            h.figure.style({ width: "400px", height: "240px" }),
            chart.yAxis(),
            chart.xAxis(),
            chart.crosshair(),
            h.props.marks === "line" ? null : chart.bar({ dataKey: "a" }),
            h.props.marks === "bar" ? null : chart.line({ dataKey: "a", curve: "linear" }),
            h.props.legend
              ? chart.legend({
                  item: (li, entry) => li.children(entry.swatch(), entry.label(), entry.value()),
                })
              : null,
            h.props.legend ? chart.legendToggleGroup({ side: h.props.side }) : null
          ),
      }),
      h.button
        .attrs({ type: "button", id: "reorder" })
        .on("click", FixtureMessage.Reordered())
        .children("reorder"),
      h.button
        .attrs({ type: "button", id: "toggle-b" })
        .on("click", FixtureMessage.ToggledB())
        .children("toggle b"),
      h.button
        .attrs({ type: "button", id: "erase" })
        .on("click", FixtureMessage.Replaced({ rows: [] }))
        .children("erase"),
      h.button
        .attrs({ type: "button", id: "replace" })
        .on("click", FixtureMessage.Replaced({ rows: rowsOf([4, 1, 2, 4]) }))
        .children("replace")
    ),
});

const mountChart = async (
  values: readonly number[],
  intro: "none" | "left" = "none",
  marks: "bar" | "line" | "both" = "bar",
  legend = false,
  side: "top" | "bottom" | "start" | "end" = "bottom"
) => {
  mountEffect((container, key) =>
    BrowserHost.mount(Fixture, { rows: rowsOf(values), intro, marks, legend, side }, container, { key })
  );
  await nextFrames(2);
  return document.querySelector<HTMLElement>('[data-slot="chart"]');
};

const bars = () => Array.from(document.querySelectorAll<SVGPolygonElement>('[data-slot="chart-bar"]'));
const heights = () => bars().map((bar) => Math.round(bar.getBBox().height * 10) / 10);

/** Each bar's top center, in its layer's user units, which are the plot's CSS pixels. */
const barTops = () =>
  bars().map((bar) => {
    const box = bar.getBBox();
    return [box.x + box.width / 2, box.y] as const;
  });

/** The vertices of the line's solid path, which a linear curve draws as `M x,y L x,y …`. */
const lineVertices = () => {
  const d = document.querySelector('[data-slot="chart-line"][data-part="solid"]')?.getAttribute("d") ?? "";
  return Array.from(d.matchAll(/[ML]\s*(-?[\d.]+)[,\s]+(-?[\d.]+)/gu), (match) => [
    Number(match[1]),
    Number(match[2]),
  ]);
};

/**
 * Replaces the rows with the page's frames and clock faked, and reads `read` 7 frames into the
 * update and again once it has ended. The frames run at 16 ms however slow the runner, so the
 * first reading lands at 112 ms of the 480 ms update.
 */
const sampleUpdate = async <T>(read: () => T): Promise<{ readonly mid: T; readonly after: T }> => {
  useFakeFrames();
  document.querySelector<HTMLButtonElement>("#replace")?.click();
  // The new rows commit with no frame, so the update starts at the commit's instant on the fake clock.
  await vi.advanceTimersByTimeAsync(0);
  expect(document.querySelector('[role="option"]')?.getAttribute("aria-label")).toBe("k1: A 4, B 2");
  for (let frame = 0; frame < 7; frame += 1) await vi.advanceTimersByTimeAsync(16);
  const mid = read();
  await vi.advanceTimersByTimeAsync(16 * 40);
  return { mid, after: read() };
};

describe("BarChart", () => {
  it("reports the focused series key after the config order changes, and a press that moves the pin keeps it", async () => {
    // Oracle: React Fuse's surface, which keeps the focused series by key across a new config, and
    // its store, whose press moves the active slot alone.
    const figure = await mountChart([1, 3]);
    document.querySelector<HTMLButtonElement>("#before")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    const pointedSeries = () => document.querySelector("#pointed-series")?.textContent;
    const near = () => figure?.getAttribute("data-near");
    await pollFrames(() => [pointedSeries(), near()], ["a", "0"]);
    document.querySelector<HTMLButtonElement>("#reorder")?.click();
    await pollFrames(() => [pointedSeries(), near()], ["a", "1"]);
    const surface = page.getByRole("listbox");
    const box = surface.element().getBoundingClientRect();
    await userEvent.click(surface, { position: { x: box.width * 0.75, y: box.height / 2 } });
    await pollFrames(
      () => [
        figure?.getAttribute("data-active"),
        document.querySelector("#pointed")?.textContent,
        pointedSeries(),
        near(),
      ],
      ["pointer", "1", "a", "1"]
    );
  });

  it("clears the series a press selected when it comes again in place, after the config order changed", async () => {
    // Oracle: a press on the selected series clears the selection, and the pointer never left it.
    await mountChart([1, 3], "none", "bar", true);
    const selected = () => document.querySelector("#selected-series")?.textContent;
    const toggles = () =>
      page
        .getByRole("group")
        .getByRole("button")
        .elements()
        .map((toggle) => toggle.textContent);
    // The top of the second slot, where a's 3 lies and b's 1.5 does not.
    const surface = page.getByRole("listbox");
    const box = surface.element().getBoundingClientRect();
    await userEvent.click(surface, { position: { x: box.width * 0.75, y: 4 } });
    await pollFrames(() => [selected(), toggles()], ["a", ["A", "B"]]);
    document.querySelector<HTMLButtonElement>("#reorder")?.click();
    await pollFrames(toggles, ["B", "A"]);
    // The mouse stays where it is, so no move picks again.
    await commands.pointerDown();
    await commands.pointerUp();
    await pollFrames(selected, "none");
  });

  it("keeps all-series focus after the focused series leaves the config and returns", async () => {
    // Oracle: React Fuse's surface, which revises the option to every series when its series
    // leaves, so Enter clears the selection and the series' return restores no focus.
    const figure = await mountChart([1, 3], "none", "bar", true);
    const selected = () => document.querySelector("#selected-series")?.textContent;
    const pointedSeries = () => document.querySelector("#pointed-series")?.textContent;
    const near = () => figure?.getAttribute("data-near");
    document.querySelector<HTMLButtonElement>("#before")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await pollFrames(selected, "a");
    await userEvent.keyboard("{ArrowDown}");
    await pollFrames(() => [pointedSeries(), near()], ["b", "1"]);
    const toggle = document.querySelector<HTMLButtonElement>("#toggle-b");
    toggle?.click();
    await pollFrames(() => [pointedSeries(), near()], ["none", null]);
    await userEvent.keyboard("{Enter}");
    await pollFrames(selected, "none");
    toggle?.click();
    await pollFrames(() => page.getByRole("button", { name: "B", exact: true }).elements().length, 1);
    // A revived focus reports in the task after the series' frame.
    await nextTaskAfterFrame();
    await pollFrames(() => [pointedSeries(), near()], ["none", null]);
  });

  it("leaves a point inactive after all rows disappear and later return", async () => {
    // Oracle: React Fuse's Root, which clears the active slot when the rows leave no window.
    const figure = await mountChart([1, 3]);
    document.querySelector<HTMLButtonElement>("#before")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    const active = () => figure?.getAttribute("data-active");
    const pointed = () => document.querySelector("#pointed")?.textContent;
    await pollFrames(() => [active(), pointed()], ["keyboard", "1"]);
    document.querySelector<HTMLButtonElement>("#erase")?.click();
    await pollFrames(() => [active(), pointed()], [null, "none"]);
    document.querySelector<HTMLButtonElement>("#replace")?.click();
    await pollFrames(() => bars().length, 4);
    // The rows' return reports any point it revives in the task after its frame.
    await nextTaskAfterFrame();
    await pollFrames(() => [active(), pointed()], [null, "none"]);
  });

  it("draws one bar per reading, each as tall as its value over the axis", async () => {
    const figure = await mountChart([1, 3, 3, 2]);
    expect(figure?.getAttribute("aria-label")).toBe("Energy");
    await pollFrames(() => bars().length, 4);
    const [one = 0, three = 0, threeAgain = 0, two = 0] = heights();
    expect(three / one).toBeCloseTo(3, 1);
    expect(threeAgain).toBe(three);
    expect(two / one).toBeCloseTo(2, 1);
  });

  it("names the plot's listbox and steps its options with the arrow keys", async () => {
    await mountChart([1, 3, 3, 2]);
    await pollFrames(() => bars().length, 4);
    const surface = document.querySelector('[data-slot="chart-surface"]');
    expect(surface?.getAttribute("role")).toBe("listbox");
    expect(surface?.getAttribute("aria-label")).toBe("Energy, data points");
    document.querySelector<HTMLButtonElement>("#before")?.focus();
    await tabIntoPlot();
    expect(document.activeElement?.getAttribute("role")).toBe("option");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("k1: A 1, B 0.5");
    await userEvent.keyboard("{ArrowRight}");
    await pollFrames(() => document.activeElement?.getAttribute("aria-label"), "k2: A 3, B 1.5");
    await pollFrames(() => document.querySelector("#pointed")?.textContent, "1");
    await userEvent.keyboard("{End}");
    await pollFrames(() => document.activeElement?.getAttribute("aria-label"), "k4: A 2, B 1");
  });

  it("keeps focus in the listbox through two arrow steps that land before a render", async () => {
    await mountChart([1, 3, 3, 2]);
    await pollFrames(() => bars().length, 4);
    document.querySelector<HTMLButtonElement>("#before")?.focus();
    await tabIntoPlot();
    expect(document.activeElement?.getAttribute("aria-label")).toBe("k1: A 1, B 0.5");
    // Two keydowns in one task, so the second steps before the first step's option renders.
    const step = () =>
      document.activeElement?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true })
      );
    step();
    step();
    await pollFrames(() => document.activeElement?.getAttribute("aria-label"), "k3: A 3, B 1.5");
    expect(document.activeElement?.getAttribute("role")).toBe("option");
  });

  it("moves each bar from where it is drawn to its new height on a data update", async () => {
    await mountChart([1, 3, 3, 2]);
    await pollFrames(() => bars().length, 4);
    const before = heights();
    const { mid, after } = await sampleUpdate(heights);
    // The second bar falls from 3 to 1 and the first rises from 1 to 4, through heights between.
    expect(after[0]).toBeGreaterThan(before[0] ?? 0);
    expect(mid[0]).toBeGreaterThan(before[0] ?? 0);
    expect(mid[0]).toBeLessThan(after[0] ?? 0);
    expect(mid[1]).toBeLessThan(before[1] ?? 0);
    expect(mid[1]).toBeGreaterThan(after[1] ?? 0);
  });

  it("never shows a bar's new height before its tween reaches it", async () => {
    await mountChart([1, 3, 3, 2]);
    await pollFrames(() => bars().length, 4);
    const frames: number[][] = [];
    let sampling = true;
    const sample = () => {
      frames.push(heights());
      if (sampling) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    document.querySelector<HTMLButtonElement>("#replace")?.click();
    await nextFrames(40);
    sampling = false;
    // The first bar rises from 1 to 4 and the second falls from 3 to 1, each in one direction.
    const first = frames.map((frame) => frame[0] ?? 0);
    const second = frames.map((frame) => frame[1] ?? 0);
    expect(first.every((height, index) => index === 0 || height >= (first[index - 1] ?? 0) - 0.1)).toBe(true);
    expect(second.every((height, index) => index === 0 || height <= (second[index - 1] ?? 0) + 0.1)).toBe(
      true
    );
  });
});

describe("Chart axes", () => {
  it("names each slot under its bar and each value beside its height", async () => {
    await mountChart([1, 3, 3, 2]);
    await pollFrames(() => bars().length, 4);
    const ticks = Array.from(document.querySelectorAll<HTMLElement>('[data-slot="chart-x-tick"]'));
    expect(ticks.map((tick) => tick.textContent)).toEqual(["k1", "k2", "k3", "k4"]);
    const centers = bars().map((bar) => {
      const box = bar.getBoundingClientRect();
      return { x: box.left + box.width / 2, top: box.top };
    });
    ticks.forEach((tick, index) => {
      const box = tick.getBoundingClientRect();
      expect(Math.abs(box.left + box.width / 2 - (centers[index]?.x ?? 0))).toBeLessThan(1);
    });
    const three = Array.from(document.querySelectorAll<HTMLElement>('[data-slot="chart-y-tick"]')).find(
      (tick) => tick.textContent === "3"
    );
    const box = three?.getBoundingClientRect();
    expect(Math.abs((box?.top ?? 0) + (box?.height ?? 0) / 2 - (centers[1]?.top ?? 0))).toBeLessThan(1);
  });
});

describe("Chart crosshair", () => {
  it("covers the focused option's columns with its band on a key step", async () => {
    await mountChart([1, 3, 3, 2]);
    await pollFrames(() => bars().length, 4);
    document.querySelector<HTMLButtonElement>("#before")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowRight}");
    await pollFrames(() => document.activeElement?.getAttribute("aria-label"), "k2: A 3, B 1.5");
    const mark = document.querySelector('[data-slot="chart-crosshair-mark"]');
    await pollFrames(() => mark?.getAttribute("width") !== null, true);
    const band = mark?.getBoundingClientRect();
    const option = document.activeElement?.getBoundingClientRect();
    expect(Math.abs((band?.left ?? 0) - (option?.left ?? 0))).toBeLessThan(0.5);
    expect(Math.abs((band?.right ?? 0) - (option?.right ?? 0))).toBeLessThan(0.5);
  });
});

describe("LineChart", () => {
  it("draws a linear line through the top center of each bar of its series", async () => {
    await mountChart([1, 3, 3, 2], "none", "both");
    await pollFrames(() => lineVertices().length, 4);
    const tops = barTops();
    const vertices = lineVertices();
    expect(vertices).toHaveLength(tops.length);
    vertices.forEach(([x = 0, y = 0], index) => {
      const [left = 0, top = 0] = tops[index] ?? [];
      // Each snaps the slot's center to a pixel of its own: the bar its edges, the line its column.
      expect(Math.abs(x - left)).toBeLessThanOrEqual(1);
      expect(Math.abs(y - top)).toBeLessThan(0.5);
    });
  });

  it("moves the line from where it is drawn to the new readings on a data update", async () => {
    await mountChart([1, 3, 3, 2], "none", "line");
    await pollFrames(() => lineVertices().length, 4);
    const before = lineVertices().map(([, y = 0]) => y);
    const { mid, after } = await sampleUpdate(() => lineVertices().map(([, y = 0]) => y));
    // y grows downward: the first reading rises from 1 to 4, the second falls from 3 to 1.
    expect(after[0]).toBeLessThan(before[0] ?? 0);
    expect(mid[0]).toBeLessThan(before[0] ?? 0);
    expect(mid[0]).toBeGreaterThan(after[0] ?? 0);
    expect(mid[1]).toBeGreaterThan(before[1] ?? 0);
    expect(mid[1]).toBeLessThan(after[1] ?? 0);
  });
});

describe("Chart legend", () => {
  it("names each legend toggle by its visible label and sits in a group named Series", async () => {
    await mountChart([1, 3, 3, 2], "none", "bar", true);
    const group = page.getByRole("group", { name: "Series" }).element();
    expect(group.getAttribute("data-slot")).toBe("chart-legend-toggle-group");
    expect(page.getByRole("button", { name: "A" }).element().textContent).toBe("A");
    expect(page.getByRole("button", { name: "B" }).element().textContent).toBe("B");
  });

  it("presses one toggle at a time, clears on a second press and announces each change", async () => {
    const figure = await mountChart([1, 3, 3, 2], "none", "bar", true);
    const status = figure?.querySelector('[role="status"]');
    const toggleA = page.getByRole("button", { name: "A" });
    const toggleB = page.getByRole("button", { name: "B" });
    await userEvent.click(toggleB);
    await expect.poll(() => toggleB.element().getAttribute("aria-pressed")).toBe("true");
    expect(status?.textContent).toBe("B selected");
    expect(figure?.hasAttribute("data-selected")).toBe(true);
    await userEvent.click(toggleA);
    await expect.poll(() => toggleB.element().getAttribute("aria-pressed")).toBe("false");
    expect(toggleA.element().getAttribute("aria-pressed")).toBe("true");
    // Every second announcement ends with a no-break space, so a screen reader hears a repeat.
    expect(status?.textContent).toBe("A selected\u00a0");
    await userEvent.click(toggleA);
    await expect.poll(() => toggleA.element().getAttribute("aria-pressed")).toBe("false");
    expect(status?.textContent).toBe("No series selected");
    expect(figure?.hasAttribute("data-selected")).toBe(false);
  });

  // The column is the side legend's documented layout; the ToggleGroup recipe's row must not win it.
  it.each(["start", "end"] as const)(
    "stacks the toggles in one column beside the plot at the %s side",
    async (side) => {
      await mountChart([1, 3, 3, 2], "none", "bar", true, side);
      const [first, second] = ["A", "B"].map((name) =>
        page.getByRole("button", { name }).element().getBoundingClientRect()
      );
      expect(second?.top).toBeGreaterThanOrEqual(first?.bottom ?? Number.POSITIVE_INFINITY);
    }
  );

  // A side legend is a column, so Up and Down step it; a top or bottom one is a row, stepped by Left
  // and Right. Its data-orientation, which the kit writes for its group, says which.
  it.each([
    ["start", "vertical", "{ArrowDown}", "{ArrowUp}"],
    ["end", "vertical", "{ArrowDown}", "{ArrowUp}"],
    ["top", "horizontal", "{ArrowRight}", "{ArrowLeft}"],
    ["bottom", "horizontal", "{ArrowRight}", "{ArrowLeft}"],
  ] as const)("steps a %s legend %s with %s and %s", async (side, orientation, next, previous) => {
    await mountChart([1, 3, 3, 2], "none", "bar", true, side);
    const group = document.querySelector('[data-slot="chart-legend-toggle-group"]');
    expect(group?.getAttribute("data-orientation")).toBe(orientation);
    const first = page.getByRole("button", { name: "A" });
    const second = page.getByRole("button", { name: "B" });
    first.element().focus();
    await userEvent.keyboard(next);
    await expect.element(second).toHaveFocus();
    await userEvent.keyboard(previous);
    await expect.element(first).toHaveFocus();
  });

  it("drops the highlight for good when the hovered toggle's series leaves the config", async () => {
    const figure = await mountChart([1, 3, 3, 2], "none", "bar", true);
    const toggle = page.getByRole("button", { name: "B", exact: true });
    const highlighted = () => figure?.style.getPropertyValue("--chart-highlight");
    // The event is sent with no pointer move, so no toggle the new layout puts there takes the hover.
    toggle.element().dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    await expect.poll(highlighted).toBe("1");
    const press = () => document.querySelector<HTMLButtonElement>("#toggle-b")?.click();
    press();
    await expect.poll(() => toggle.elements()).toHaveLength(0);
    // B comes back with a new toggle, which no pointer has entered.
    press();
    await expect.poll(() => toggle.elements()).toHaveLength(1);
    await nextFrames(2);
    expect(highlighted()).toBe("");
  });

  it("dims the legend items of the series not selected", async () => {
    await mountChart([1, 3, 3, 2], "none", "bar", true);
    await userEvent.click(page.getByRole("button", { name: "B" }));
    const items = () =>
      Array.from(document.querySelectorAll('[data-slot="chart-legend-item"]'), (item) =>
        item.hasAttribute("data-dimmed")
      );
    await expect.poll(items).toEqual([true, false]);
  });

  it("prints the last reading in the legend, then the active slot's while one is active", async () => {
    await mountChart([1, 3, 3, 2], "none", "bar", true);
    const values = () =>
      Array.from(document.querySelectorAll('[data-slot="chart-legend-value"]'), (value) => value.textContent);
    // Series b holds half of a at every slot, so its last reading is 1.
    expect(values()).toEqual(["2", "1"]);
    await userEvent.click(document.querySelector("#before") ?? document.body);
    await tabIntoPlot();
    await expect.poll(values).toEqual(["1", "0.5"]);
  });
});

// The table's oracles, as React Fuse's chart-table tests write them by hand: an hourly year whose
// ISO weeks run from the week of 29 September 2025 to the week of 28 September 2026, and whose
// fall-back week from 20 to 26 October holds 7 × 24 + 1 = 169 hours.
const YEAR_CONFIG = {
  kwh: { label: "Forbruk", color: "chart-1", format: { preset: "energy", unit: "kWh" } },
} as const satisfies ChartConfig;

const YEAR_START = Date.parse(year.start);
const HOURS = year.values.map((kwh, index) => ({ start: new Date(YEAR_START + index * 3_600_000), kwh }));

const YearFixture = Html.component({
  name: "ChartYearFixture",
  props: Schema.Struct({ locale: Schema.Literals(["nb-NO", "en-US"]) }),
  model: Schema.Struct({ selected: Schema.NullOr(Schema.String) }),
  message: FixtureMessage,
}).make({
  init: () => ({ selected: null }),
  update: {
    Selected: ($, { key }) => $.evolve({ selected: key }),
    Pointed: ($) => $.model,
    Replaced: ($) => $.model,
    Reordered: ($) => $.model,
    ToggledB: ($) => $.model,
  },
  view: (h) =>
    h.div.children(
      h.button.attrs({ type: "button", id: "before" }).children("før"),
      BarChart(h, {
        label: "Forbruk per time",
        props: {
          data: HOURS,
          config: YEAR_CONFIG,
          xKey: "start",
          interval: "hour",
          timeZone: "Europe/Oslo",
          selectedKey: null,
          locale: h.props.locale,
        },
        view: (chart) =>
          chart.root(
            h.figure,
            chart.table({ columns: [{ dataKey: "kwh", header: "Rå", format: { maximumFractionDigits: 3 } }] })
          ),
      })
    ),
});

const mountYear = async (locale: "nb-NO" | "en-US" = "nb-NO") => {
  mountEffect((container, key) => BrowserHost.mount(YearFixture, { locale }, container, { key }));
  await nextFrames(2);
};

/** The table's body rows, read by structure, since the table is visually hidden while collapsed. */
const bodyRows = () => document.querySelectorAll('[data-slot="chart-table-content"] tbody tr').length;

/** The visible page status, the pagination's only text. */
const pageText = () =>
  document.querySelector('[data-slot="chart-table-pagination"] > span')?.textContent ?? "";

const statusText = () =>
  document.querySelector('[data-slot="chart"] [role="status"]')?.textContent.trim() ?? "";

/** A bar chart's Table part alone, collapsed, between two buttons. */
const TablePage = Html.component({
  name: "ChartTablePage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      h.button.attrs({ type: "button", id: "before" }).children("before"),
      BarChart(h, {
        label: "Energy",
        props: { data: rowsOf([1, 3]), config: TWO, xKey: "name", selectedKey: null, locale: "en-US" },
        // The view returns content, and the Table part is `null` only for an empty chart.
        view: (chart) => h.div.children(chart.table()),
      }),
      h.button.attrs({ type: "button", id: "after" }).children("after")
    ),
});

/** Focuses `#before`, presses Tab twice and returns the `data-slot` or id each press reached. */
const twoTabs = async (host: HTMLElement): Promise<ReadonlyArray<string | null>> => {
  host.querySelector<HTMLButtonElement>("#before")?.focus();
  const reached: Array<string | null> = [];
  for (const _press of [1, 2]) {
    await userEvent.keyboard("{Tab}");
    reached.push(document.activeElement?.getAttribute("data-slot") ?? document.activeElement?.id ?? null);
  }
  return reached;
};

describe("Chart table", () => {
  it("names the button, points it at the table and states no expanded state", async () => {
    await mountYear();
    const button = page.getByRole("button", { name: "Vis som tabell" }).element();
    expect(button.hasAttribute("aria-expanded")).toBe(false);
    expect(button.hasAttribute("aria-pressed")).toBe(false);
    expect(button.getAttribute("aria-controls")).toBe(page.getByRole("table").element().id);
  });

  it("keeps the collapsed table's controls out of the Tab order and moves focus to the table when shown", async () => {
    await mountYear();
    const controls = [...document.querySelectorAll('[data-slot="chart-table-pagination"] button')];
    expect(controls.length).toBe(4);
    for (const control of controls) expect(control.getAttribute("tabindex")).toBe("-1");
    await userEvent.click(page.getByRole("button", { name: "Vis som tabell" }));
    await expect.poll(() => document.activeElement).toBe(page.getByRole("table").element());
    expect(page.getByRole("table").element().getAttribute("tabindex")).toBe("0");
    // Shown, the enabled controls take their natural place in the Tab order again.
    const enabled = controls.filter((control) => control.getAttribute("aria-disabled") !== "true");
    expect(enabled.length).toBe(2);
    for (const control of enabled) expect(control.getAttribute("tabindex") ?? "0").toBe("0");
    await userEvent.click(page.getByRole("button", { name: "Skjul tabell" }));
    expect(document.activeElement).toBe(page.getByRole("button", { name: "Vis som tabell" }).element());
  });

  // The unit is the Table part's Tab order in served and adopted HTML. The oracle is React Fuse,
  // whose server render writes `tabIndex={-1}` on the collapsed table's scroll container, so Tab
  // goes from the button before to the toggle and then to the button after.
  it("keeps the collapsed table and its box out of the Tab order before and after hydration", async () => {
    let served: ReadonlyArray<string | null> = [];
    const { host, rebuilt, stop } = await serveAndHydrate(
      (key) => HtmlServer.renderToHtml(TablePage, {}, { key }),
      (container, state) => HtmlHydrate.hydrateEffect(TablePage, {}, container, state),
      async (container) => {
        served = await twoTabs(container);
      }
    );
    expect(served).toEqual(["chart-table-toggle", "after"]);
    expect(rebuilt()).toEqual([]);
    expect(await twoTabs(host)).toEqual(["chart-table-toggle", "after"]);
    await stop();
  });

  it("keeps focus on the pager's button at the last page and at the first", async () => {
    await mountYear();
    await userEvent.click(page.getByRole("button", { name: "Vis som tabell" }));
    const last = page.getByRole("button", { name: "Gå til siste side" });
    last.element().focus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(pageText).toBe("Side 53 av 53 · uke\u00a040");
    await expect.element(last).toHaveFocus();
    const first = page.getByRole("button", { name: "Gå til første side" });
    first.element().focus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(pageText).toBe("Side 1 av 53 · uke\u00a040");
    await expect.element(first).toHaveFocus();
  });

  it("pages 8,760 hours by ISO week into 53 pages, with a 169-row fall-back week", async () => {
    await mountYear();
    // Page 1 is 1 to 5 October 2025, five days of the week of 29 September.
    expect(bodyRows()).toBe(120);
    expect(pageText()).toBe("Side 1 av 53 · uke\u00a040");
    await userEvent.click(page.getByRole("button", { name: "Vis som tabell" }));
    const next = page.getByRole("button", { name: "Gå til neste side" });
    await userEvent.click(next);
    await userEvent.click(next);
    await userEvent.click(next);
    await expect.poll(pageText).toBe("Side 4 av 53 · uke\u00a043");
    expect(bodyRows()).toBe(169);
    expect(statusText()).toBe("Side 4 av 53 · uke\u00a043");
    await userEvent.click(page.getByRole("button", { name: "Gå til siste side" }));
    await expect.poll(pageText).toBe("Side 53 av 53 · uke\u00a040");
  });

  it("announces the spoken week, not the visible abbreviation", async () => {
    await mountYear("en-US");
    await userEvent.click(page.getByRole("button", { name: "Show as table" }));
    await userEvent.click(page.getByRole("button", { name: "Go to next page" }));
    // The spoken period joins the word to its number with a no-break space.
    await expect.poll(statusText).toBe("Page 2 of 53 · week 41");
  });

  it("prints the unit once in the header and none in the cells, and an extra column in its own format", async () => {
    await mountYear();
    const headers = [...document.querySelectorAll('[data-slot="chart-table-content"] thead th')].map(
      (cell) => cell.querySelector('[aria-hidden="true"]')?.textContent ?? cell.textContent
    );
    expect(headers).toEqual(["Tidspunkt", "Forbruk (kWh)", "Rå"]);
    // The first hour reads 1.2734 kWh, which the energy preset's two digits print as 1,27, and the
    // extra column's three digits as 1,273.
    const cells = [...document.querySelectorAll('[data-slot="chart-table-content"] tbody tr:first-child td')];
    expect(cells.map((cell) => cell.textContent)).toEqual(["1,27", "1,273"]);
  });
});

const ONE = { v: { label: "V", color: "chart-1" } } as const satisfies ChartConfig;

const WindowMessage = UiSchema.TaggedEnum({
  Stepped: {},
  Pointed: { index: Schema.NullOr(Schema.Finite) },
});

/**
 * A chart over categories whose `xRange` steps through `ranges` on each press of "step". It mounts
 * with `mountedDefault` as its `defaultActiveX`, and passes `lateDefault` from the first step on.
 */
const WindowFixture = Html.component({
  name: "ChartWindowFixture",
  props: Schema.Struct({
    names: Schema.Array(Schema.String),
    ranges: Schema.Array(Schema.Tuple([Schema.String, Schema.String])),
    lateDefault: Schema.NullOr(Schema.String),
    mountedDefault: Schema.NullOr(Schema.String),
  }),
  model: Schema.Struct({
    rows: Schema.Array(Schema.Struct({ name: Schema.String, v: Schema.Finite })),
    step: Schema.Finite,
    pointed: Schema.NullOr(Schema.Finite),
  }),
  message: WindowMessage,
}).make({
  // The rows are one array for the chart's life, so each range is derived from the same data.
  init: ({ props }) => ({
    rows: props.names.map((name, index) => ({ name, v: index + 1 })),
    step: 0,
    pointed: null,
  }),
  update: {
    Stepped: ($) => $.evolve({ step: (step) => step + 1 }),
    Pointed: ($, { index }) => $.evolve({ pointed: index }),
  },
  view: (h, model) => {
    const { ranges, lateDefault, mountedDefault } = h.props;
    return h.div.children(
      h.button.attrs({ type: "button", id: "before" }).children("before"),
      h.output.attr("id", "step").children(String(model.step)),
      h.output.attr("id", "pointed").children(model.pointed === null ? "none" : String(model.pointed)),
      BarChart(h, {
        label: "Window",
        props: {
          data: model.rows,
          config: ONE,
          xKey: "name",
          xRange: ranges[Math.min(model.step, ranges.length - 1)],
          defaultActiveX: (model.step > 0 ? lateDefault : mountedDefault) ?? undefined,
          selectedKey: null,
          intro: "none",
          locale: "en-US",
        },
        onEmit: {
          RequestedSelectedKey: () => undefined,
          ChangedActivePoint: ({ point }) => WindowMessage.Pointed({ index: point?.index ?? null }),
        },
        view: (chart) =>
          chart.root(h.figure.style({ width: "400px", height: "240px" }), chart.bar({ dataKey: "v" })),
      }),
      h.button
        .attrs({ type: "button", id: "step-window" })
        .on("click", WindowMessage.Stepped())
        .children("step")
    );
  },
});

const mountWindow = async (
  names: readonly string[],
  ranges: ReadonlyArray<readonly [string, string]>,
  lateDefault: string | null = null,
  mountedDefault: string | null = null
) => {
  mountEffect((container, key) =>
    BrowserHost.mount(WindowFixture, { names, ranges, lateDefault, mountedDefault }, container, { key })
  );
  await pollFrames(() => bars().length > 0, true);
};

const stepWindow = () => document.querySelector<HTMLButtonElement>("#step-window")?.click();
const textOf = (selector: string) => document.querySelector(selector)?.textContent;
const entryOption = () => document.querySelector('[role="option"][tabindex="0"]');

describe("Chart window and active point", () => {
  it("draws the new window when a range differs only where its categories hold the delimiter", async () => {
    await mountWindow(
      ["a", "a|sb", "c", "b|sc"],
      [
        ["a|sb", "c"],
        ["a", "b|sc"],
      ]
    );
    await pollFrames(() => entryOption()?.getAttribute("aria-setsize"), "2");
    stepWindow();
    await pollFrames(() => entryOption()?.getAttribute("aria-setsize"), "4");
  });

  it("keeps the slot a narrowed window fell back to, and reports it, once the window widens again", async () => {
    await mountWindow(
      ["a", "b", "c"],
      [
        ["a", "c"],
        ["a", "a"],
        ["a", "c"],
      ]
    );
    document.querySelector<HTMLButtonElement>("#before")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowRight}");
    await pollFrames(
      () => [document.activeElement?.getAttribute("aria-label"), textOf("#pointed")],
      ["b: V 2", "1"]
    );
    stepWindow();
    await pollFrames(
      () => [document.activeElement?.getAttribute("aria-label"), textOf("#pointed")],
      ["a: V 1", "0"]
    );
    stepWindow();
    await pollFrames(
      () => [textOf("#step"), document.activeElement?.getAttribute("aria-label"), textOf("#pointed")],
      ["2", "a: V 1", "0"]
    );
  });

  it("keeps the slot a narrowed window fell back to from the mounted defaultActiveX", async () => {
    // Oracle: React Fuse's Root, which carries an active default like any active slot, so the
    // narrowed window's first slot stays active once the window widens.
    await mountWindow(
      ["a", "b", "c"],
      [
        ["a", "c"],
        ["a", "a"],
        ["a", "c"],
      ],
      null,
      "b"
    );
    await pollFrames(() => entryOption()?.getAttribute("aria-label"), "b: V 2");
    stepWindow();
    await pollFrames(() => [entryOption()?.getAttribute("aria-label"), textOf("#pointed")], ["a: V 1", "0"]);
    stepWindow();
    await pollFrames(
      () => [textOf("#step"), entryOption()?.getAttribute("aria-label"), textOf("#pointed")],
      ["2", "a: V 1", "0"]
    );
  });

  it("keeps the mounted defaultActiveX pending while the window leaves it out", async () => {
    // Oracle: React Fuse's Root, whose default turns active only once a window holds it, so the
    // window's fallback never takes a hidden default's place.
    await mountWindow(
      ["a", "b", "c"],
      [
        ["a", "a"],
        ["a", "c"],
      ],
      null,
      "b"
    );
    const active = () => document.querySelector('[data-slot="chart"]')?.getAttribute("data-active") ?? null;
    await pollFrames(() => [entryOption()?.getAttribute("aria-label"), active()], ["a: V 1", null]);
    stepWindow();
    await pollFrames(
      () => [entryOption()?.getAttribute("aria-label"), active(), textOf("#pointed")],
      ["b: V 2", "default", "1"]
    );
  });

  it("reads defaultActiveX at mount and ignores one added later", async () => {
    await mountWindow(["a", "b", "c"], [["a", "c"]], "b");
    await pollFrames(() => entryOption()?.getAttribute("aria-label"), "a: V 1");
    stepWindow();
    await pollFrames(() => [textOf("#step"), entryOption()?.getAttribute("aria-label")], ["1", "a: V 1"]);
  });
});
