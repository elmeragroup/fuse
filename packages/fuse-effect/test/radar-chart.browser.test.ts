// RadarChart in Chromium, over its markup and chart.css. Units under test: the polar core's mounts
// with the radar marks and the angle follower, and the Grid, Line, Area, ActiveDot, Tooltip and
// Table parts. Oracles, written by hand as React Fuse's radar suites write them: the vertices of
// values 1 to 4 on a [0, 4] domain, (0, −R/4), (R/2, 0), (0, 3R/4) and (−R, 0); the [−2, 1, 3]
// fixture, whose domain is [−2, 3] with the zero ring solid; the nearest spoke by angle and the
// nearest drawn vertex, found by brute force; the radar key map over three letter spokes, whose
// options read "a: Forbruk 1, Pris 3"; the hand's angle, 90° on the second of four spokes; and the
// description, which states a series' unit once after its label.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { nextFrames, pollFrames, wait } from "../../fuse/test/animation-frames";
import { clientPoint, hoverAt } from "../../fuse/test/chart/pie";
import { layerPath, pathPoints, radarLayer, radarLayers } from "../../fuse/test/chart/radar";
import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import { RadarChart } from "../src/chart";
import type { ChartConfig, RadarChartParts } from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";
import { mountEffect } from "./mount";
import { tabIntoPlot } from "./plot-tab";

const ONE = { a: { label: "A", color: "chart-1" } } as const satisfies ChartConfig;
const TWO = { ...ONE, b: { label: "B", color: "chart-2" } } as const satisfies ChartConfig;
const SPOKE_CONFIG = {
  v: { label: "Forbruk", color: "chart-1" },
  w: { label: "Pris", color: "chart-2" },
} as const satisfies ChartConfig;
const ZONE_CONFIG = {
  kwh: { label: "Forbruk", color: "chart-1", format: { preset: "energy", unit: "kWh" } },
} as const satisfies ChartConfig;

const Data = Schema.Literals([
  "none",
  "ramp",
  "ramp3",
  "signed",
  "pick",
  "letters",
  "zones",
  "halves",
  "small",
]);
type Data = typeof Data.Type;

/** A spoke row: its name and the readings of whichever series a fixture names. */
type SpokeRow = { readonly spoke: string } & Readonly<Record<string, string | number | null>>;

/** Rows named s0, s1, … for each value of series a, and of b when given. */
const rows = (a: readonly (number | null)[], b?: readonly (number | null)[]): SpokeRow[] =>
  a.map((value, index) => ({ spoke: `s${String(index)}`, a: value, b: b?.[index] ?? null }));

/** Each fixture's rows, by its name. */
type Fixtures = Readonly<Record<Data, readonly SpokeRow[]>>;

const DATA: Fixtures = {
  none: [],
  ramp: rows([1, 2, 3, 4]),
  ramp3: rows([1, 2, 3]),
  signed: rows([-2, 1, 3]),
  pick: rows([3, 1, 4, 2, 5, 1], [1, 4, 2, 5, 2, 3]),
  letters: [
    { spoke: "a", v: 1, w: 3 },
    { spoke: "b", v: 2, w: 2 },
    { spoke: "c", v: 3, w: 1 },
  ],
  zones: [
    { spoke: "NO1", kwh: 3 },
    { spoke: "NO2", kwh: 1.5 },
    { spoke: "NO3", kwh: 7 },
  ],
  // Under the `tenths` config the radius ticks every 0.5 from 0 to 2.
  halves: rows([0.5, 1, 2]),
  // Under the `whole` config the radius steps to [0, 1], and a `max` of 0.5 ends it there.
  small: rows([0.2, 0.3, 0.4]),
};

const Config = Schema.Literals(["one", "two", "spokes", "zones", "tenths", "whole"]);
/** Each fixture's config, by its name. */
type Configs = Readonly<Record<typeof Config.Type, ChartConfig>>;

const CONFIGS: Configs = {
  one: ONE,
  two: TWO,
  spokes: SPOKE_CONFIG,
  zones: ZONE_CONFIG,
  tenths: { a: { label: "A", color: "chart-1", format: { maximumFractionDigits: 1 } } },
  whole: { a: { label: "A", color: "chart-1", format: { maximumFractionDigits: 0 } } },
};

const Body = Schema.Literals([
  "line",
  "lines",
  "follow",
  "grid",
  "tooltip",
  "turning",
  "table",
  "radius",
  "rings",
  "none",
]);
type Body = typeof Body.Type;

const body = <Msg>(radar: RadarChartParts<Msg>, parts: Body) => {
  switch (parts) {
    case "line":
      return [radar.line({ dataKey: "a" })];
    case "lines":
      return [radar.line({ dataKey: "a" }), radar.line({ dataKey: "b" })];
    case "follow":
      return [radar.grid(), radar.line({ dataKey: "a" }), radar.activeDot({ dataKey: "a" })];
    case "grid":
      return [radar.grid(), radar.area({ dataKey: "a" })];
    case "tooltip":
      return [radar.line({ dataKey: "v" }), radar.line({ dataKey: "w" }), radar.tooltip()];
    case "table":
      return [radar.line({ dataKey: "v" }), radar.table()];
    case "turning":
      return [radar.line({ dataKey: "a" }), radar.line({ dataKey: "b" }), radar.tooltip()];
    case "radius":
      return [radar.line({ dataKey: "a" }), radar.radiusAxis({ format: { maximumFractionDigits: 0 } })];
    case "rings":
      return [radar.grid(), radar.line({ dataKey: "a" }), radar.radiusAxis()];
    case "none":
      return [];
  }
};

const Scene = UiSchema.TaggedEnum({ SetData: { data: Data }, SetConfig: { config: Config } });

const SceneProps = Schema.Struct({
  body: Body,
  config: Config,
  data: Data,
  swaps: Schema.Array(Data),
  configs: Schema.Array(Config),
  max: Schema.UndefinedOr(Schema.Finite),
  /** The chart's width in CSS pixels. */
  width: Schema.Finite,
  defaultActiveName: Schema.UndefinedOr(Schema.String),
});
type SceneProps = typeof SceneProps.Type;

/** A radar in a 320 px box, in Bokmål, with the buttons that change its rows and its config after it. */
const RadarScene = Html.component({
  name: "RadarScene",
  props: SceneProps,
  model: Schema.Struct({ data: Data, config: Config }),
  message: Scene,
}).make({
  init: ({ props }) => ({ data: props.data, config: props.config }),
  update: {
    SetData: ($, { data }) => $.evolve({ data }),
    SetConfig: ($, { config }) => $.evolve({ config }),
  },
  view: (h, model) =>
    h.div.children(
      h.button.attrs({ type: "button", id: "before" }).children("før"),
      LocaleProvider(h, {
        props: { locale: "nb-NO" },
        view: () =>
          h.div.attr("style", `width:${String(h.props.width)}px`).children(
            RadarChart(h, {
              label: "Radar",
              props: {
                data: DATA[model.data],
                config: CONFIGS[model.config],
                nameKey: "spoke",
                max: h.props.max,
                defaultActiveName: h.props.defaultActiveName,
                intro: "none",
              },
              view: (radar) => radar.root(h.figure, ...body(radar, h.props.body)),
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
      ...h.props.configs.map((config) =>
        h.button
          .key(`config-${config}`)
          .attrs({ type: "button", id: `config-${config}` })
          .on("click", Scene.SetConfig({ config }))
          .children(config)
      )
    ),
});

const mountRadar = (scene: Partial<SceneProps> = {}) => {
  const props: SceneProps = {
    body: "line",
    config: "one",
    data: "ramp",
    swaps: [],
    configs: [],
    max: undefined,
    width: 320,
    defaultActiveName: undefined,
    ...scene,
  };
  const { host } = mountEffect((container, key) => BrowserHost.mount(RadarScene, props, container, { key }));
  return host;
};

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

const swap = async (host: HTMLElement, data: Data) => {
  host.querySelector<HTMLButtonElement>(`#data-${data}`)?.click();
  await nextFrames(1);
};

/** The point a path's first move draws, in the dial's units. */
const firstPoint = (d: string) => {
  const match = /M(-?[\d.]+(?:e-?\d+)?),(-?[\d.]+(?:e-?\d+)?)/u.exec(d);
  return match === null ? null : { x: Number(match[1]), y: Number(match[2]) };
};

describe("the radar's names and keys", () => {
  it("orients its listbox horizontally and reads the cartesian key help", () => {
    const host = mountRadar({ data: "letters", config: "spokes", body: "none" });
    expect(page.getByRole("listbox").element().getAttribute("aria-orientation")).toBe("horizontal");
    // The instructions are a described-by paragraph the stylesheet hides.
    expect(figureOf(host).querySelector('[data-slot="chart-instructions"]')?.textContent).toBe(
      "Bruk venstre og høyre pil for å gå mellom punktene, og opp og ned for å velge serie."
    );
  });

  it("states a series' unit once after its label in the description", () => {
    const host = mountRadar({ data: "zones", config: "zones", body: "none" });
    expect(host.querySelector('[data-slot="chart-description"]')?.textContent).toBe(
      "Radardiagram med 1 serie over 3 kategorier. Forbruk i kilowattimer: lavest 1,5 NO2, høyest 7 NO3."
    );
  });

  it("moves between spokes with Left and Right, wrapping, and between series with Up and Down", async () => {
    mountRadar({ data: "letters", config: "spokes", body: "none" });
    await userEvent.tab();
    await tabIntoPlot();
    expect(focused()).toEqual(["a: Forbruk 1, Pris 3", "1", "3"]);
    await userEvent.keyboard("{ArrowLeft}");
    expect(focused()[1]).toBe("3");
    await userEvent.keyboard("{ArrowRight}{ArrowDown}");
    // Right after Up or Down the series speaks first, so the part that changed comes first.
    expect(focused()).toEqual(["Forbruk 1, a", "1", "3"]);
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    // The series focus does not wrap past the last series.
    expect(focused()).toEqual(["Pris 3, a", "1", "3"]);
  });
});

describe("the radar's marks", () => {
  it("draws each spoke's vertex at its value's radius on a [0, 4] domain", async () => {
    const host = mountRadar({ max: 4 });
    await nextFrames(1);
    const points = pathPoints(
      layerPath(radarLayer(host, "radar-chart-line"), "solid").getAttribute("d") ?? ""
    );
    const expected = [
      { x: 0, y: -0.25 },
      { x: 0.5, y: 0 },
      { x: 0, y: 0.75 },
      { x: -1, y: 0 },
    ];
    expect(points.length).toBeGreaterThanOrEqual(4);
    for (const [index, point] of expected.entries()) {
      expect(points[index]?.x).toBeCloseTo(point.x, 3);
      expect(points[index]?.y).toBeCloseTo(point.y, 3);
    }
  });

  it("draws the zero ring solid when the domain reaches below 0", async () => {
    const host = mountRadar({ data: "signed", body: "grid" });
    await nextFrames(1);
    const rings = [...host.querySelectorAll('[data-slot="radar-chart-grid-ring"]')];
    expect(rings.filter((ring) => ring.hasAttribute("data-zero"))).toHaveLength(1);
    // The zero ring takes the zero line's color, the frame's muted foreground, where the rest are faint.
    const zero = rings.find((ring) => ring.hasAttribute("data-zero"));
    const other = rings.find((ring) => !ring.hasAttribute("data-zero"));
    if (zero === undefined || other === undefined) throw new Error("no rings");
    expect(getComputedStyle(zero).stroke).not.toBe(getComputedStyle(other).stroke);
  });

  it("crossfades the old drawing out over the new when the spoke count changes", async () => {
    const host = mountRadar({ swaps: ["ramp3"] });
    await nextFrames(1);
    const line = radarLayer(host, "radar-chart-line");
    await swap(host, "ramp3");
    // The outgoing group holds a copy of the old drawing while it fades.
    expect(line.querySelector(":scope > g:last-of-type > [data-outgoing]")).not.toBeNull();
    // The live drawing snaps to the three new spokes at once.
    expect(pathPoints(layerPath(line, "solid").getAttribute("d") ?? "")).toHaveLength(3);
  });
});

describe("the radar's radius axis", () => {
  it("keeps the ring values its own whole-number format prints", async () => {
    const host = mountRadar({ data: "halves", config: "tenths", body: "radius" });
    await nextFrames(1);
    // The series' tenths ring every 0.5, which whole numbers print as 0, 1, 1, 2 and 2.
    const labels = [...host.querySelectorAll('[data-slot="radar-chart-radius-label"]')];
    expect(labels.map((label) => label.textContent)).toEqual(["0", "1", "2"]);
  });

  it("keeps every ring up to max and labels only the whole ring values", async () => {
    const host = mountRadar({ data: "small", config: "whole", body: "rings", max: 0.5 });
    await nextFrames(1);
    // [0, 0.5] rings every 0.1, and only 0 among those values is whole.
    expect(host.querySelectorAll('[data-slot="radar-chart-grid-ring"]')).toHaveLength(5);
    const labels = [...host.querySelectorAll('[data-slot="radar-chart-radius-label"]')];
    expect(labels.map((label) => label.textContent)).toEqual(["0"]);
  });
});

describe("the radar's follower", () => {
  it("turns the hand to a key's spoke at once and puts the active dot on that vertex", async () => {
    const host = mountRadar({ body: "follow", max: 4 });
    await userEvent.tab();
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowRight}");
    const hand = host.querySelector<SVGElement>('[data-slot="radar-chart-spoke"][data-part="hand"]');
    await expect.poll(() => hand?.hasAttribute("data-shown")).toBe(true);
    // A key step lands the follower at once: the second of four spokes points to 3 o'clock.
    await expect.poll(() => hand?.style.getPropertyValue("rotate")).toBe("90deg");
    const dot = radarLayer(host, "radar-chart-active-dot");
    const point = () => firstPoint(layerPath(dot, "dots").getAttribute("d") ?? "");
    // Spoke 1 reads 2 of 4, so its vertex sits half the radius out along 3 o'clock.
    await expect.poll(() => point()?.x).toBeCloseTo(0.5, 2);
    await expect.poll(() => point()?.y).toBeCloseTo(0, 2);
  });

  it("hides the hand once nothing is active", async () => {
    const host = mountRadar({ body: "follow" });
    await userEvent.tab();
    await tabIntoPlot();
    const hand = host.querySelector('[data-slot="radar-chart-spoke"][data-part="hand"]');
    await expect.poll(() => hand?.hasAttribute("data-shown")).toBe(true);
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => hand?.hasAttribute("data-shown")).toBe(false);
  });
});

describe("the pick and hover", () => {
  it("picks the nearest spoke by angle and the series whose drawn vertex lies nearest, with hysteresis", async () => {
    const a = [3, 1, 4, 2, 5, 1];
    const host = mountRadar({ data: "pick", config: "two", body: "lines" });
    await nextFrames(1);
    const lines = radarLayers(host, "radar-chart-line");
    const drawn = lines.map((line) => pathPoints(layerPath(line, "solid").getAttribute("d") ?? ""));
    const figure = figureOf(host);
    let checked = 0;
    let held: number | null = null;
    for (let row = 0; row < 9; row += 1) {
      for (let column = 0; column < 9; column += 1) {
        const point = { x: -0.95 + column * 0.2375, y: -0.95 + row * 0.2375 };
        const radius = Math.hypot(point.x, point.y);
        if (radius > 1 || radius < 0.05) continue;
        // Brute force: the spoke at the least angular distance, then the drawn vertex there nearest.
        const angle = ((Math.atan2(point.x, -point.y) * 180) / Math.PI + 360) % 360;
        const distances = a.map((_, spoke) => {
          const gap = Math.abs(angle - spoke * 60) % 360;
          return Math.min(gap, 360 - gap);
        });
        const spoke = distances.indexOf(Math.min(...distances));
        // A point within the 2 px dead band of a spoke's edge may keep the last spoke.
        const edge = radius * Math.sin(((30 - Math.min(...distances)) * Math.PI) / 180);
        if (edge < 0.03) continue;
        const gaps = drawn.map((points) => {
          const vertex = points[spoke];
          return vertex === undefined
            ? Number.POSITIVE_INFINITY
            : Math.hypot(vertex.x - point.x, vertex.y - point.y);
        });
        // The series held from the last probe stays unless another lies nearer by more than 0.06 R.
        const nearest = gaps.indexOf(Math.min(...gaps));
        const kept: boolean = held !== null && (gaps[held] ?? Infinity) - Math.min(...gaps) <= 0.06;
        held = kept ? held : nearest;
        // A near series holds for 150 ms of event time after it changes, read from the events' own
        // timeStamp, which no fake clock reaches; the wait is a lower bound, so a slow runner only
        // widens the gap the hold needs.
        // oxlint-disable-next-line tests/no-fixed-delay -- the hold reads event timeStamps, not a fake clock
        await wait(160);
        await hoverAt(...clientPoint(radarLayer(host, "radar-chart-line"), point.x, point.y));
        await pollFrames(
          () => [figure.style.getPropertyValue("--chart-active"), figure.getAttribute("data-near")],
          [String(spoke), String(held)]
        );
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(30);
  });
});

const Selection = UiSchema.TaggedEnum({ Selected: { key: Schema.NullOr(Schema.String) } });

/** A radar whose app draws the selected series last, over the other, so a selection reorders `config`. */
const SelectedLast = Html.component({
  name: "SelectedLast",
  props: Schema.Struct({}),
  model: Schema.Struct({ selected: Schema.NullOr(Schema.Literals(["a", "b"])) }),
  message: Selection,
}).make({
  init: () => ({ selected: null }),
  update: { Selected: ($, { key }) => $.evolve({ selected: key === "a" || key === "b" ? key : null }) },
  view: (h, { selected }) =>
    h.div.attr("style", "width:320px").children(
      RadarChart(h, {
        label: "Radar",
        props: {
          data: rows([4, 4, 4], [1, 1, 1]),
          config: selected === "a" ? { b: TWO.b, a: TWO.a } : TWO,
          nameKey: "spoke",
          selectedKey: selected,
          intro: "none",
          locale: "nb-NO",
        },
        onEmit: ({ key }) => Selection.Selected({ key }),
        view: (radar) => radar.root(h.figure, ...body(radar, "lines"), radar.legendToggleGroup()),
      })
    ),
});

describe("a selection that changes the config order", () => {
  // Oracle: a press on the selected series clears the selection, and the reader never left it.
  const selected = () =>
    page
      .getByRole("button", { pressed: true })
      .elements()
      .map((toggle) => toggle.textContent);
  const mountSelectedLast = () =>
    mountEffect((container, key) => BrowserHost.mount(SelectedLast, {}, container, { key })).host;

  it("clears when the pointer presses again in place", async () => {
    const host = mountSelectedLast();
    await nextFrames(2);
    // Near the top of spoke 0, where a's 4 lies and b's 1 does not.
    const [x, y] = clientPoint(radarLayer(host, "radar-chart-line"), 0, -0.95);
    const surface = page.getByRole("listbox");
    const box = surface.element().getBoundingClientRect();
    await userEvent.click(surface, { position: { x: x - box.left, y: y - box.top } });
    await expect.poll(selected).toEqual(["A"]);
    // The mouse stays where it is, so no move picks again.
    await commands.pointerDown();
    await commands.pointerUp();
    await expect.poll(selected).toEqual([]);
  });

  it("clears on a second Enter, with focus still on the series", async () => {
    mountSelectedLast();
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect.poll(selected).toEqual(["A"]);
    await expect.poll(() => document.activeElement?.getAttribute("aria-label")).toBe("A 4, s0");
    await userEvent.keyboard("{Enter}");
    await expect.poll(selected).toEqual([]);
  });
});

describe("a focused series that leaves the config", () => {
  it("gives way to every series, and stays there when it comes back", async () => {
    // Oracle: s0 holds A 3 and B 1, and "Alle serier" is the Bokmål text for a focus on every series.
    const host = mountRadar({ data: "pick", config: "two", configs: ["one", "two"] });
    const reload = (config: "one" | "two") =>
      host.querySelector<HTMLButtonElement>(`#config-${config}`)?.click();
    const reader = () => [
      document.activeElement?.getAttribute("aria-label"),
      figureOf(host).getAttribute("data-near"),
    ];
    host.querySelector<HTMLElement>("#before")?.focus();
    await tabIntoPlot();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect.poll(reader).toEqual(["B 1, s0", "1"]);
    reload("one");
    await expect.poll(reader).toEqual(["Alle serier, s0: A 3", null]);
    reload("two");
    await expect.poll(reader).toEqual(["Alle serier, s0: A 3, B 1", null]);
  });
});

describe("the radar's tooltip lane", () => {
  it("moves its popup with the hand, to each spoke's height in the same side lane", async () => {
    await page.viewport(1024, 768);
    onTestFinished(() => page.viewport(414, 896));
    mountRadar({ data: "pick", config: "two", body: "turning", width: 800 });
    await userEvent.tab();
    await tabIntoPlot();
    const positioner = () => {
      const node = document.querySelector('[data-slot="chart-tooltip"]')?.parentElement;
      if (node == null) throw new Error("no popup");
      return node;
    };
    // A key step lands the hand at once: 60° meets the outer ring above the center, 120° below it.
    await userEvent.keyboard("{ArrowRight}");
    await expect.poll(() => positioner().getAttribute("data-side")).toBe("right");
    await nextFrames(2);
    const above = positioner().getBoundingClientRect();
    await userEvent.keyboard("{ArrowRight}");
    await nextFrames(2);
    const below = positioner().getBoundingClientRect();
    expect(positioner().getAttribute("data-side")).toBe("right");
    // The dial's middle, the listbox's.
    const dial = page.getByRole("listbox").element().getBoundingClientRect();
    const middle = dial.top + dial.height / 2;
    expect(above.top + above.height / 2).toBeLessThan(middle);
    expect(below.top + below.height / 2).toBeGreaterThan(middle);
  });
});

describe("the radar's readers", () => {
  it("shows the focused spoke's label over one row per series in the tooltip", async () => {
    const host = mountRadar({ data: "letters", config: "spokes", body: "tooltip" });
    await userEvent.tab();
    await tabIntoPlot();
    const popup = host.querySelector('[data-slot="chart-tooltip"]');
    await expect.poll(() => popup?.hasAttribute("data-open")).toBe(true);
    expect(popup?.querySelector('[data-slot="chart-tooltip-label"]')?.textContent).toBe("a");
    const rows = [...(popup?.querySelectorAll('[data-slot="chart-tooltip-item"]') ?? [])];
    expect(rows.map((row) => row.textContent)).toEqual(["Forbruk1", "Pris3"]);
  });

  it("lists one column per config series in the table, drawn or not", async () => {
    mountRadar({ data: "letters", config: "spokes", body: "table" });
    await userEvent.click(page.getByRole("button", { name: "Vis som tabell" }));
    const headers = page
      .getByRole("columnheader")
      .elements()
      .map((header) => header.textContent);
    expect(headers).toEqual(["Kategori", "Forbruk", "Pris"]);
    expect(page.getByRole("row").elements()).toHaveLength(4);
  });
});

describe("a default active spoke that the first data lacks", () => {
  it("becomes active once the rows name it, and the first Tab lands on it", async () => {
    const host = mountRadar({ data: "none", defaultActiveName: "s2", swaps: ["ramp"] });
    await swap(host, "ramp");
    // Root writes the active source on data-active, "default" for the default spoke.
    expect(figureOf(host).getAttribute("data-active")).toBe("default");
    host.querySelector<HTMLButtonElement>("#before")?.focus();
    await tabIntoPlot();
    expect(focused()[1]).toBe("3");
    expect(focused()[0]?.startsWith("s2")).toBe(true);
  });
});
