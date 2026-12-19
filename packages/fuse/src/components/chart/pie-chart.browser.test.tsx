import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { nextFrames, pollFrames, recordFrames, useFakeFrames } from "../../../test/animation-frames";
import { pressOnOption, runningTransitions, transitionStarts } from "../../../test/chart/marks";
import {
  activeSlice,
  centerText,
  clientPoint,
  dialPoint,
  hoverAt,
  pieSvg,
  toggleColumn,
  polarFigure,
  sectors,
} from "../../../test/chart/pie";
import { renderThemed } from "../../../test/themed-browser-render";
import { LocaleProvider } from "../../intl/locale-context";
import type { ChartConfig, ChartQuality, ValueFormat } from "./chart-types";
import "./chart.css";
import { PieChart } from "./pie-chart-namespace";
import { RadialChart } from "./radial-chart-namespace";
import { useChartPoint } from "./use-chart-point";

/**
 * Shares of 100, so slice i spans its value as a share of 360°: 0 to 180, 180 to 288, 288 to 342
 * and 342 to 360.
 */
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
} as const;

/** October's bill, 1,386 kr: shares 44.16, 31.60, 20.71 and 3.54, rounding together to 44, 32, 21 and 3. */
const BILL = [
  { part: "strom", kr: 612 },
  { part: "nettleie", kr: 438 },
  { part: "avgifter", kr: 287 },
  { part: "fast", kr: 49 },
];

const NOK = { style: "currency", currency: "NOK", maximumFractionDigits: 0 } as const;

function Halves({ children }: { readonly children?: React.ReactNode }) {
  return (
    <LocaleProvider locale="nb-NO">
      <div style={{ width: 320 }}>
        <PieChart.Root
          data={HALVES}
          config={HALVES_CONFIG}
          nameKey="part"
          valueKey="kr"
          innerRadius={0.5}
          data-intro="none"
          aria-label="Regning">
          <PieChart.Pie />
          {children}
        </PieChart.Root>
      </div>
    </LocaleProvider>
  );
}

/** Finish every running transition in the host, so styles show their rest. */
function settle(host: HTMLElement): void {
  for (const animation of host.getAnimations({ subtree: true })) animation.finish();
}

describe("the slices, by d3's pie rule", () => {
  it("fills each slice where its share puts it, and picks the slice whose fill holds the pointer", async () => {
    const { host } = renderThemed(<Halves />);
    const svg = pieSvg(host);
    const drawn = sectors(host);
    expect(drawn).toHaveLength(4);
    // The frame writes the slices in a microtask after the commit.
    await nextFrames(1);

    // Each slice's bisector, three quarters out, lies in its own fill and in no other.
    const bisectors = [90, 234, 315, 351];
    bisectors.forEach((angle, index) => {
      const radians = (angle * Math.PI) / 180;
      // Rounded, as Chromium's fill test reads a coordinate of 1e-17 off its true side.
      const round = (value: number) => Math.round(value * 1e9) / 1e9;
      const point = new DOMPoint(round(0.75 * Math.sin(radians)), round(-0.75 * Math.cos(radians)));
      expect(drawn.map((path) => path.isPointInFill(point))).toEqual(
        drawn.map((_, other) => other === index)
      );
    });
    // Every point of a 13 × 13 grid that lies in one slice's fill, half a pixel clear of its edges,
    // picks that slice.
    const unit = svg.getBoundingClientRect().width / 2;
    const clear = 0.5 / unit;
    let checked = 0;
    for (let row = 0; row < 13; row += 1) {
      for (let column = 0; column < 13; column += 1) {
        const x = Math.round((-0.96 + (column * 1.92) / 12) * 1e6) / 1e6;
        const y = Math.round((-0.96 + (row * 1.92) / 12) * 1e6) / 1e6;
        const owner = drawn.findIndex((path) =>
          [
            [0, 0],
            [clear, 0],
            [-clear, 0],
            [0, clear],
            [0, -clear],
          ].every(([dx = 0, dy = 0]) => path.isPointInFill(new DOMPoint(x + dx, y + dy)))
        );
        if (owner === -1) continue;
        await hoverAt(...clientPoint(svg, x, y));
        expect(activeSlice(host), `${String(x)},${String(y)}`).toBe(owner);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(40);
  });

  it("dims every slice but the selected category's, and names its toggles with the category word", async () => {
    const { host } = renderThemed(
      <Halves>
        <PieChart.LegendToggleGroup />
      </Halves>
    );
    expect(page.getByRole("group", { name: "Kategorier" }).elements()).toHaveLength(1);
    await userEvent.click(page.getByRole("button", { name: "Nettleie" }));
    settle(host);
    expect(sectors(host).map((path) => getComputedStyle(path).opacity)).toEqual([
      "0.45",
      "1",
      "0.45",
      "0.45",
    ]);
  });
});

describe("the Other fold", () => {
  it("lists the kept categories and then Other with its count in the Legend", () => {
    // Seven rows past a cap of 6: the two smallest, 4 and 6 of 110, fold into Other.
    renderThemed(
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 360 }}>
          <PieChart.Root
            data={["a", "b", "c", "d", "e", "f", "g"].map((part, index) => ({
              part,
              kr: [30, 25, 20, 15, 6, 4, 10][index] ?? 0,
            }))}
            config={{
              a: { label: "A", color: "chart-1" },
              b: { label: "B", color: "chart-2" },
              c: { label: "C", color: "chart-3" },
              d: { label: "D", color: "chart-4" },
              e: { label: "E", color: "chart-5" },
              f: { label: "F", color: "chart-6" },
              g: { label: "G", color: "chart-7" },
            }}
            nameKey="part"
            valueKey="kr"
            data-intro="none"
            aria-label="Regning">
            <PieChart.Pie />
            <PieChart.Legend />
          </PieChart.Root>
        </div>
      </LocaleProvider>
    );
    expect(
      page
        .getByRole("listitem")
        .elements()
        .map((item) => item.textContent)
    ).toEqual(["A", "B", "C", "D", "G", "Annet, 2\u00a0kategorier"]);
  });
});

describe("a slice that leaves a folding pie", () => {
  // Unit under test: where PieChart.Pie collapses a leaving slice. Oracle: the seam where the next
  // slice that stays starts in the new pie, worked from the data below. The eight rows total 100.
  // Under the default cap of 6, the five largest stay and gebyr, rente and avrunding fold into
  // Other, so nettleie spans 36° to 180°, its middle at 108°. The new data drops nettleie's row, so
  // nettleie does not fold. Seven rows of 60 remain: gebyr now stays, rente and avrunding fold, and
  // avgifter, the next slice that stays, starts after strøm's 10 of 60, at 60°. Other starts after
  // 54 of 60, at 324°. A collapse onto Other pulls the ghost's end edge up toward 324°, and a
  // collapse onto the old middle pulls its start edge past 60° toward 108°.
  const config = {
    strom: { label: "Strøm", color: "chart-1" },
    nettleie: { label: "Nettleie", color: "chart-2" },
    avgifter: { label: "Avgifter", color: "chart-3" },
    fast: { label: "Fastledd", color: "chart-4" },
    mva: { label: "Mva", color: "chart-5" },
    gebyr: { label: "Gebyr", color: "chart-6" },
    rente: { label: "Rente", color: "chart-7" },
    avrunding: { label: "Avrunding", color: "chart-8" },
  } satisfies ChartConfig;
  const before = [
    { part: "strom", kr: 10 },
    { part: "nettleie", kr: 40 },
    { part: "avgifter", kr: 20 },
    { part: "fast", kr: 10 },
    { part: "mva", kr: 8 },
    { part: "gebyr", kr: 6 },
    { part: "rente", kr: 4 },
    { part: "avrunding", kr: 2 },
  ];
  const after = before.filter(({ part }) => part !== "nettleie");
  const SEAM = (10 / 60) * 360;
  function Bill({ data }: { readonly data: typeof before }) {
    return (
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 320 }}>
          <PieChart.Root
            data={data}
            config={config}
            nameKey="part"
            valueKey="kr"
            innerRadius={0.5}
            data-intro="none"
            aria-label="Regning">
            <PieChart.Pie />
          </PieChart.Root>
        </div>
      </LocaleProvider>
    );
  }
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

  // The page's frames and clock are fake, so the collapse moves 16 ms per step however slow the
  // runner is, and the test reads every frame the ghost draws, whatever the exit lasts.
  beforeEach(useFakeFrames);

  it("collapses a category removed outright onto the next slice that stays, not onto Other", async () => {
    const { host, rerender } = renderThemed(<Bill data={before} />);
    await vi.advanceTimersByTimeAsync(16);
    rerender(<Bill data={after} />);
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
    // The start edge climbs and the end edge falls, so the ghost shrinks, and in its last frame
    // both lie within a few degrees of the seam.
    expect(first[0]).toBeLessThan(last[0]);
    expect(first[1]).toBeGreaterThan(last[1]);
    expect(Math.abs(last[0] - SEAM)).toBeLessThan(6);
    expect(Math.abs(last[1] - SEAM)).toBeLessThan(6);
  });
});

/** Six slices whose labels are too long for the default gutter beside the dial. */
const LONG = {
  a: { label: "Nettleie, energiledd og fastledd inkludert forbruksavgift", color: "chart-1" },
  b: { label: "Sähköverkkopalvelumaksu (siirtomaksu)", color: "chart-2" },
  c: { label: "Bartholomew Fitzgerald – Northwind Industries Holdings", color: "chart-3" },
  d: { label: "Strømstøtte (kreditt) for husholdninger", color: "chart-4" },
  e: { label: "Avgift til Enova og andre offentlige avgifter", color: "chart-5" },
  f: { label: "Øvrige kostnader og gebyrer", color: "chart-6" },
} as const satisfies ChartConfig;

const LONG_ROWS = Object.keys(LONG).map((part, index) => ({ part, kr: 60 - index * 8 }));

/** The same six slices with short labels, which at 320 px still need more than the default gutter. */
const SHORT = {
  a: { label: "Strøm", color: "chart-1" },
  b: { label: "Nettleie", color: "chart-2" },
  c: { label: "Avgifter", color: "chart-3" },
  d: { label: "Fastledd", color: "chart-4" },
  e: { label: "Påslag", color: "chart-5" },
  f: { label: "Mva.", color: "chart-6" },
} as const satisfies ChartConfig;

/**
 * Twelve slices, one of nearly the whole bill and eleven small ones, whose labels bunch on one side
 * of 12 o'clock.
 */
const CROWDED = {
  k0: { label: "Nettleie, energiledd og fastledd inkludert forbruksavgift", color: "chart-1" },
  k1: { label: "Sähköverkkopalvelumaksu (siirtomaksu)", color: "chart-2" },
  k2: { label: "Elcertifikat", color: "chart-3" },
  k3: { label: "Mva.", color: "chart-4" },
  k4: { label: "Påslag", color: "chart-5" },
  k5: { label: "Avgift til Enova", color: "chart-6" },
  k6: { label: "Bartholomew Fitzgerald – Northwind Industries Holdings", color: "chart-7" },
  k7: { label: "Kapasitetsledd", color: "chart-8" },
  k8: { label: "Strømstøtte (kreditt)", color: "chart-1" },
  k9: { label: "Fastbeløp", color: "chart-2" },
  k10: { label: "Øvrige kostnader", color: "chart-3" },
  k11: { label: "Jo", color: "chart-4" },
} as const satisfies ChartConfig;

const CROWDED_ROWS = Object.keys(CROWDED).map((part, index) => ({
  part,
  kr: index === 0 ? 1_284_567_890 : index === 11 ? 1 : 12 + index * 7,
}));

/** One slice of 1.28 billion and eleven of at most 82 beside it, under a degree of the sweep together. */
const THIN = {
  big: {
    label: "Distribution Electricity Energy Consumption Transportation Household Charges Maintenance",
    color: "chart-1",
  },
  ...Object.fromEntries(
    Array.from({ length: 11 }, (_, index) => [
      `a${String(index + 1)}`,
      { label: `A${String(index + 1)}`, color: `chart-${String(((index + 1) % 8) + 1)}` as const },
    ])
  ),
} as const satisfies ChartConfig;

const THIN_ROWS = [
  { part: "big", kr: 1_280_000_000 },
  ...Array.from({ length: 10 }, (_, index) => ({ part: `a${String(index + 1)}`, kr: 19 + index * 7 })),
  { part: "a11", kr: 1 },
];

/** The rects of every shown label's text, each line or part of one. */
function shownText(host: HTMLElement): DOMRect[] {
  return [...host.querySelectorAll<HTMLElement>('[data-slot="pie-chart-label"]')]
    .filter((label) => label.checkVisibility({ visibilityProperty: true }))
    .flatMap((label) => {
      const range = document.createRange();
      range.selectNodeContents(label);
      return [...range.getClientRects()].filter(({ width, height }) => width > 0 && height > 0);
    });
}

describe("long outside labels through the entrance", () => {
  // At 340 px each label is too long for its gutter, so each wraps. A label follows the arc its
  // slice draws in each frame, so it hides exactly while that arc is empty.

  /** The arcs each slice draws and the labels that hide, frame by frame until every arc draws. */
  const entrance = async () => {
    const { host } = renderThemed(
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 340 }}>
          <PieChart.Root data={LONG_ROWS} config={LONG} nameKey="part" valueKey="kr" aria-label="Regning">
            <PieChart.Pie />
            <PieChart.Labels position="outside" />
          </PieChart.Root>
        </div>
      </LocaleProvider>
    );
    // Each frame reads the arcs and the labels the frames before it left, resize observers
    // included.
    return recordFrames(
      () => ({
        arcs: sectors(host).map((sector) => (sector.getAttribute("d") ?? "") !== ""),
        hidden: [...host.querySelectorAll<HTMLElement>('[data-slot="pie-chart-label"]')].map((label) =>
          label.hasAttribute("data-empty")
        ),
      }),
      () => sectors(host).every((sector) => (sector.getAttribute("d") ?? "") !== "")
    );
  };

  it("hides each label while its slice draws no arc, in every frame of the sweep", async () => {
    const sweeping = (await entrance()).filter(({ arcs }) => arcs.includes(true) && arcs.includes(false));
    expect(sweeping.length).toBeGreaterThan(0);
    for (const { arcs, hidden } of sweeping) expect(hidden).toEqual(arcs.map((drawn) => !drawn));
  });

  it("hides every label in the frames before the first arc draws", async () => {
    const waiting = (await entrance()).filter(({ arcs }) => !arcs.includes(true));
    expect(waiting.length).toBeGreaterThan(0);
    for (const { hidden } of waiting) expect(hidden).toEqual([true, true, true, true, true, true]);
  });

  /**
   * Runs the page's fake frames 16 ms at a time until every sector draws and no sector's path has
   * changed for two frames, and returns what each frame read.
   */
  const sweepToRest = async <T,>(host: HTMLElement, read: () => T): Promise<T[]> => {
    const paths = () => sectors(host).map((sector) => sector.getAttribute("d") ?? "");
    const held = { last: "", frames: 0, done: false };
    const sweep = recordFrames(read, () => {
      const now = paths();
      held.frames = !now.includes("") && now.join(" ") === held.last ? held.frames + 1 : 0;
      held.last = now.join(" ");
      return held.frames >= 2;
    }).finally(() => {
      held.done = true;
    });
    // Ten seconds of frames bound the loop well past the entrance.
    for (let frame = 0; frame < 625 && !held.done; frame += 1) await vi.advanceTimersByTimeAsync(16);
    return sweep;
  };

  it("never shows a label its side has no room for at rest, nor its leader, in any frame", async () => {
    // At 343 px the eleven small slices bunch their labels beside 12 o'clock, and their side holds
    // only some of them.
    useFakeFrames();
    const { host } = renderThemed(
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 343 }}>
          <PieChart.Root
            data={CROWDED_ROWS}
            config={CROWDED}
            nameKey="part"
            valueKey="kr"
            maxSlices={12}
            aria-label="Regning">
            <PieChart.Pie />
            <PieChart.Labels position="outside" />
          </PieChart.Root>
        </div>
      </LocaleProvider>
    );
    const labels = () => [...host.querySelectorAll<HTMLElement>('[data-slot="pie-chart-label"]')];
    const leaders = () => [...host.querySelectorAll<SVGElement>('[data-slot="pie-chart-leader"]')];
    const shows = (node: Element) => node.checkVisibility({ visibilityProperty: true });
    const frames = await sweepToRest(host, () => ({
      labels: labels().map(shows),
      leaders: leaders().map(shows),
    }));
    const crowded = labels().flatMap((label, index) => (label.hasAttribute("data-crowded") ? [index] : []));
    expect(crowded.length).toBeGreaterThan(0);
    expect(frames.length).toBeGreaterThan(1);
    for (const frame of frames)
      for (const index of crowded)
        expect([frame.labels[index], frame.leaders[index]]).toEqual([false, false]);
  });

  it.each([11, 21])("keeps every label inside the figure once a sweep from %i° settles", async (start) => {
    // One slice takes nearly the whole sweep and eleven thin ones share its last degree, which
    // the frame widens to a device pixel of rim each, so their labels bunch on one side.
    useFakeFrames();
    const { host } = renderThemed(
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 343 }}>
          <PieChart.Root
            data={THIN_ROWS}
            config={THIN}
            nameKey="part"
            valueKey="kr"
            maxSlices={12}
            startAngle={start}
            endAngle={start + 360}
            aria-label="Regning">
            <PieChart.Pie />
            <PieChart.Labels position="outside" />
            <PieChart.Legend />
          </PieChart.Root>
        </div>
      </LocaleProvider>
    );
    await sweepToRest(host, () => null);
    const figure = polarFigure(host).getBoundingClientRect();
    const text = shownText(host);
    expect(text.length).toBeGreaterThan(0);
    // Half a pixel lets rounding through.
    for (const rect of text) {
      expect(rect.left).toBeGreaterThanOrEqual(figure.left - 0.5);
      expect(rect.right).toBeLessThanOrEqual(figure.right + 0.5);
      expect(rect.top).toBeGreaterThanOrEqual(figure.top - 0.5);
      expect(rect.bottom).toBeLessThanOrEqual(figure.bottom + 0.5);
    }
  });
});

describe("outside labels at the edges of a narrow sweep", () => {
  /**
   * The leaders that show and do not start on their own painted slice, each read a little inside the
   * rim where it starts.
   */
  const offSlice = (host: HTMLElement): string[] => {
    const painted = sectors(host);
    return [...host.querySelectorAll<SVGPolylineElement>('[data-slot="pie-chart-leader"]')].flatMap(
      (leader) => {
        const points = (leader.getAttribute("points") ?? "").trim();
        if (points === "" || !leader.checkVisibility({ visibilityProperty: true })) return [];
        const [x = 0, y = 0] = (points.split(/\s+/u)[0] ?? "").split(",").map(Number);
        const sector = painted[Number(leader.dataset.index)];
        const toLeader = leader.getScreenCTM();
        const toSector = sector?.getScreenCTM();
        if (sector === undefined || toLeader === null || toSector === undefined || toSector === null)
          return [String(leader.dataset.index)];
        const at = new DOMPoint(x * 0.97, y * 0.97)
          .matrixTransform(toLeader)
          .matrixTransform(toSector.inverse());
        return sector.isPointInFill(at) ? [] : [String(leader.dataset.index)];
      }
    );
  };

  it("starts every leader on its own slice when the Pie draws with no seam, after a label resizes", async () => {
    // Eleven thin slices share the sweep's last degree, each widened to a device pixel of rim as the
    // Pie draws it, with no seam over its edges.
    const { host } = renderThemed(
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 343 }}>
          <PieChart.Root
            data={THIN_ROWS}
            config={THIN}
            nameKey="part"
            valueKey="kr"
            maxSlices={12}
            startAngle={21}
            endAngle={381}
            data-intro="none"
            aria-label="Regning">
            <PieChart.Pie style={{ "--chart-slice-seam": "0px" }} />
            <PieChart.Labels position="outside" />
            <PieChart.Legend />
          </PieChart.Root>
        </div>
      </LocaleProvider>
    );
    await nextFrames(3);
    const shown = () =>
      [...host.querySelectorAll<SVGElement>('[data-slot="pie-chart-leader"]')].filter((leader) =>
        leader.checkVisibility({ visibilityProperty: true })
      );
    expect(shown().length).toBeGreaterThan(1);
    expect(offSlice(host)).toEqual([]);
    // A label's box grows and shrinks back, so the labels place again on an unchanged pie.
    const label = host.querySelector<HTMLElement>('[data-slot="pie-chart-label"]:not([data-empty])');
    label?.style.setProperty("padding-right", "1px");
    await nextFrames(2);
    label?.style.removeProperty("padding-right");
    await nextFrames(3);
    expect(offSlice(host)).toEqual([]);
  });

  it("keeps every label on its own slice when the cell shrinks and the Labels come before the Pie", async () => {
    // One slice of a billion and eleven of 4 share the sweep's last degree, each widened to a device
    // pixel of rim. From 343 px to 260 px the rim shrinks from about 92 px to 57 px, and the labels
    // may place before the Pie measures the new rim.
    const { host } = renderThemed(
      <LocaleProvider locale="nb-NO">
        <div data-cell style={{ width: 343 }}>
          <PieChart.Root
            data={THIN_ROWS.map(({ part }, index) => ({ part, kr: index === 0 ? 1_000_000_000 : 4 }))}
            config={THIN}
            nameKey="part"
            valueKey="kr"
            maxSlices={12}
            startAngle={21}
            endAngle={381}
            data-intro="none"
            aria-label="Regning">
            <PieChart.Labels position="outside">
              <PieChart.LegendShare />
            </PieChart.Labels>
            <PieChart.Pie />
            <PieChart.Legend />
          </PieChart.Root>
        </div>
      </LocaleProvider>
    );
    const shownLabels = () =>
      [...host.querySelectorAll<HTMLElement>('[data-slot="pie-chart-label"]')].filter((label) =>
        label.checkVisibility({ visibilityProperty: true })
      ).length;
    await nextFrames(3);
    expect(shownLabels()).toBe(12);
    host.querySelector<HTMLElement>("[data-cell]")?.style.setProperty("width", "260px");
    await nextFrames(6);
    expect(shownLabels()).toBe(12);
    expect(offSlice(host)).toEqual([]);
  });

  it("keeps a label's share, which never wraps, inside the figure at a 32 px root", async () => {
    // A 30° sweep at a 32 px root leaves the lighter label about 34 px beside its leader, less than
    // its "0 %" takes on one line.
    document.documentElement.style.fontSize = "32px";
    onTestFinished(() => {
      document.documentElement.style.removeProperty("font-size");
    });
    const { host } = renderThemed(
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 343 }}>
          <PieChart.Root
            data={[
              { part: "a1", kr: 10_000 },
              { part: "a2", kr: 1 },
            ]}
            config={{ a1: { label: "A1", color: "chart-1" }, a2: { label: "A2", color: "chart-2" } }}
            nameKey="part"
            valueKey="kr"
            startAngle={-7}
            endAngle={23}
            data-intro="none"
            aria-label="Regning">
            <PieChart.Pie />
            <PieChart.Labels position="outside" />
            <PieChart.Legend />
          </PieChart.Root>
        </div>
      </LocaleProvider>
    );
    await nextFrames(3);
    const figure = polarFigure(host).getBoundingClientRect();
    const text = shownText(host);
    expect(text.length).toBeGreaterThan(0);
    // Half a pixel lets rounding through.
    for (const rect of text) {
      expect(rect.left).toBeGreaterThanOrEqual(figure.left - 0.5);
      expect(rect.right).toBeLessThanOrEqual(figure.right + 0.5);
    }
  });
});

describe("a LegendToggleGroup beside long outside labels", () => {
  // At 560 px the labels ask for more than the default gutter, so a start or end group moves under
  // the dial, as a start or end Legend does, and spans the dial's columns.
  const chart = (side?: "start" | "end") =>
    renderThemed(
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 560 }}>
          <PieChart.Root data={LONG_ROWS} config={LONG} nameKey="part" valueKey="kr" aria-label="Regning">
            <PieChart.Pie />
            <PieChart.Labels position="outside" />
            {side === undefined ? null : <PieChart.LegendToggleGroup side={side} />}
          </PieChart.Root>
        </div>
      </LocaleProvider>
    ).host;

  it.each(["start", "end"] as const)("moves a %s group under a dial as wide as with no group", (side) => {
    const alone = pieSvg(chart()).getBoundingClientRect();
    const host = chart(side);
    const dial = pieSvg(host).getBoundingClientRect();
    const figure = polarFigure(host).getBoundingClientRect();
    const toggles = [...host.querySelectorAll('[data-slot="chart-legend-toggle"]')].map((toggle) =>
      toggle.getBoundingClientRect()
    );
    expect(dial.width).toBe(alone.width);
    expect(toggles).toHaveLength(6);
    for (const toggle of toggles) {
      expect(toggle.top).toBeGreaterThanOrEqual(dial.bottom);
      expect(toggle.left).toBeGreaterThanOrEqual(figure.left);
      expect(toggle.right).toBeLessThanOrEqual(figure.right);
    }
  });
});

describe("a start LegendToggleGroup under the dial", () => {
  // At 320 px the outside labels name a room, so the group moves under the dial and stays a column,
  // one toggle per line, each centered under the dial at its own width.
  it("stacks its toggles one per line, each centered on the dial", async () => {
    const { host } = renderThemed(
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 320 }}>
          <PieChart.Root data={LONG_ROWS} config={SHORT} nameKey="part" valueKey="kr" aria-label="Regning">
            <PieChart.Pie />
            <PieChart.Labels position="outside" />
            <PieChart.LegendToggleGroup side="start" />
          </PieChart.Root>
        </div>
      </LocaleProvider>
    );
    // The labels name their room after they measure, and the group moves under the dial then.
    await expect.poll(() => host.querySelector("[data-room]")).not.toBeNull();
    const { tops, offsets, narrower } = toggleColumn(host);
    expect(tops.slice(1).map((top, index) => top > (tops[index] ?? top))).toEqual(Array(5).fill(true));
    for (const offset of offsets) expect(Math.abs(offset)).toBeLessThanOrEqual(1);
    expect(narrower).toEqual(Array(6).fill(true));
  });
});

describe("a folded category named by its key", () => {
  // Eight categories under the default cap of 6: the five largest draw, and f, g and h, 6, 4 and 2
  // of 112, fold into Other. Each config key keeps its config label and paint, the consumer's
  // --chart-color-<key> first, and its own reading in the point's values, which Other, naming no
  // config key, is not a key of.
  const KEYS = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
  const VALUES = [30, 25, 20, 15, 10, 6, 4, 2];
  const config = {
    a: { label: "A", color: "chart-1" },
    b: { label: "B", color: "chart-2" },
    c: { label: "C", color: "chart-3" },
    d: { label: "D", color: "chart-4" },
    e: { label: "E", color: "chart-5" },
    f: { label: "F", color: "chart-6" },
    g: { label: "G", color: "chart-7" },
    h: { label: "H", color: "chart-8" },
  } as const satisfies ChartConfig;
  const data = KEYS.map((part, index) => ({ part, kr: VALUES[index] ?? 0 }));

  /** Prints the active point's values, as a consumer's headline would read them. */
  function ValuesProbe() {
    const point = useChartPoint();
    return <output data-values="">{point === null ? "none" : JSON.stringify(point.values)}</output>;
  }

  it("shows the config label and paint in a LegendItem and a Swatch for a folded key", async () => {
    const { host } = renderThemed(
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 360 }}>
          <PieChart.Root
            data={data}
            config={config}
            nameKey="part"
            valueKey="kr"
            data-intro="none"
            aria-label="Regning">
            <PieChart.Pie />
            <ul>
              <PieChart.LegendItem dataKey="g" />
            </ul>
          </PieChart.Root>
        </div>
      </LocaleProvider>
    );
    await nextFrames(1);
    const item = page.getByRole("listitem").element();
    expect(item.textContent).toBe("G");
    // A folded key draws no slice, so it carries no series ordinal.
    expect(item.hasAttribute("data-series")).toBe(false);
    // The swatch is aria-hidden decoration, read by its slot.
    const swatch = host.querySelector<HTMLElement>('[data-slot="chart-swatch"]');
    expect(swatch?.style.getPropertyValue("--chart-swatch-paint")).toBe(
      "var(--chart-color-g, var(--chart-7))"
    );
    expect(swatch?.hasAttribute("data-series")).toBe(false);
  });

  it("keys the point's values by config key, the folded ones included, and Other by none", async () => {
    renderThemed(
      <LocaleProvider locale="nb-NO">
        <PieChart.Root data={data} config={config} nameKey="part" valueKey="kr" aria-label="Regning">
          <ValuesProbe />
        </PieChart.Root>
      </LocaleProvider>
    );
    await userEvent.tab();
    // The probe is the test's own output, read by its attribute.
    const shown = document.querySelector("[data-values]")?.textContent ?? "";
    expect(JSON.parse(shown)).toEqual({ a: 30, b: 25, c: 20, d: 15, e: 10, f: 6, g: 4, h: 2 });
  });
});

describe("Other's quality", () => {
  // A household's consumption of 60, 30 and 10 kWh under a cap of 2: 30 and 10 fold into Other's
  // 40. Folding is a drawing rule, so Other keeps the quality of the readings it holds: estimated
  // when any is estimated, corrected when any is corrected and none estimated, measured otherwise,
  // and missing only when every one is missing.
  it.each([
    [
      "estimated when one reading it holds is estimated",
      "measured",
      "estimated",
      "estimated",
      "40\u00a0kilowattimer, estimert, 40\u00a0prosent",
    ],
    [
      "estimated over corrected",
      "corrected",
      "estimated",
      "estimated",
      "40\u00a0kilowattimer, estimert, 40\u00a0prosent",
    ],
    [
      "corrected when one reading it holds is corrected",
      "corrected",
      "measured",
      "corrected",
      "40\u00a0kilowattimer, korrigert, 40\u00a0prosent",
    ],
    [
      "measured when every reading it holds is",
      "measured",
      "measured",
      undefined,
      "40\u00a0kilowattimer, 40\u00a0prosent",
    ],
  ] as const)("draws and names Other %s", async (_, second, third, drawn, spoken) => {
    const rows: { readonly use: string; readonly kwh: number; readonly q: ChartQuality }[] = [
      { use: "varme", kwh: 60, q: "measured" },
      { use: "lys", kwh: 30, q: second },
      { use: "elbil", kwh: 10, q: third },
    ];
    const { host } = renderThemed(
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 320 }}>
          <PieChart.Root
            data={rows}
            config={{
              varme: { label: "Varme", color: "chart-1", format: { preset: "energy", unit: "kWh" } },
              lys: { label: "Lys", color: "chart-2", format: { preset: "energy", unit: "kWh" } },
              elbil: { label: "Elbil", color: "chart-3", format: { preset: "energy", unit: "kWh" } },
            }}
            nameKey="use"
            valueKey="kwh"
            qualityKey="q"
            maxSlices={2}
            valueFormat={{ preset: "energy", unit: "kWh" }}
            data-intro="none"
            aria-label="Forbruk">
            <PieChart.Pie />
          </PieChart.Root>
        </div>
      </LocaleProvider>
    );
    // The slices are aria-hidden plot output, read by their slot.
    expect(sectors(host).at(-1)?.getAttribute("data-quality") ?? undefined).toBe(drawn);
    // Other is the second option, a step from the first.
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement?.getAttribute("aria-label")).toBe(`Annet, 2\u00a0kategorier: ${spoken}`);
  });
});

describe("the center", () => {
  function Bill({ config }: { readonly config: ChartConfig }) {
    return (
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 320 }}>
          <PieChart.Root
            data={BILL}
            config={config}
            nameKey="part"
            valueKey="kr"
            valueFormat={NOK}
            innerRadius={0.62}
            data-intro="none"
            aria-label="Regning">
            <PieChart.Pie />
            <PieChart.Center>
              <PieChart.CenterValue />
              <PieChart.CenterShare />
              <PieChart.CenterMax />
            </PieChart.Center>
          </PieChart.Root>
        </div>
      </LocaleProvider>
    );
  }

  it("prints the total with nothing active, then the active slice's value and its share in the pie's set", async () => {
    const { host } = renderThemed(<Bill config={HALVES_CONFIG} />);
    expect(centerText(host, "pie-chart-center-value")).toBe("1 386 kr");
    expect(centerText(host, "pie-chart-center-share")).toBe("");
    expect(centerText(host, "pie-chart-center-max")).toBe("");
    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}");
    expect(centerText(host, "pie-chart-center-value")).toBe("438 kr");
    expect(centerText(host, "pie-chart-center-share")).toBe("32 %");
  });

  it("prints no total when the categories' formats differ", () => {
    const { host } = renderThemed(
      <Bill
        config={{
          ...HALVES_CONFIG,
          fast: { label: "Fastledd", color: "chart-4", format: { preset: "energy", unit: "kWh" } },
        }}
      />
    );
    expect(centerText(host, "pie-chart-center-value")).toBe("");
  });

  // Two formats that name the same options, in another key order or with an option set to
  // undefined, which prints as if omitted, are one format. Unit under test: the center's total,
  // maximum and share. Oracle: the same chart with identical formats.
  const energy: ValueFormat = { preset: "energy", unit: "kWh" };
  it.each(
    (["pie", "radial"] as const).flatMap((family) => [
      [family, "another key order", { unit: "kWh", preset: "energy" }] as const,
      [
        family,
        "an option set to undefined",
        { preset: "energy", unit: "kWh", maximumFractionDigits: undefined },
      ] as const,
    ])
  )(
    "prints a %s's totals for formats that differ only in %s, as for identical ones",
    (family, _, variant: ValueFormat) => {
      const center = (second: ValueFormat): string[] => {
        const config = {
          varme: { label: "Varme", color: "chart-1", format: energy },
          elbil: { label: "Elbil", color: "chart-2", format: second },
        } as const;
        const data = [
          { use: "varme", kwh: 100, limit: 200 },
          { use: "elbil", kwh: 50, limit: 100 },
        ];
        const parts = (
          <>
            <PieChart.CenterValue />
            <PieChart.CenterShare />
            <PieChart.CenterMax />
          </>
        );
        const { host, unmount } = renderThemed(
          <LocaleProvider locale="nb-NO">
            <div style={{ width: 320 }}>
              {family === "pie" ? (
                <PieChart.Root
                  data={data}
                  config={config}
                  nameKey="use"
                  valueKey="kwh"
                  innerRadius={0.6}
                  data-intro="none"
                  aria-label="Forbruk">
                  <PieChart.Pie />
                  <PieChart.Center>{parts}</PieChart.Center>
                </PieChart.Root>
              ) : (
                <RadialChart.Root
                  data={data}
                  config={config}
                  nameKey="use"
                  valueKey="kwh"
                  maxKey="limit"
                  data-intro="none"
                  aria-label="Forbruk">
                  <RadialChart.Bar />
                  <RadialChart.Center>{parts}</RadialChart.Center>
                </RadialChart.Root>
              )}
            </div>
          </LocaleProvider>
        );
        const texts = ["pie-chart-center-value", "pie-chart-center-share", "pie-chart-center-max"].map(
          (part) => centerText(host, part)
        );
        unmount();
        return texts;
      };
      const identical = center(energy);
      // 100 and 50 kWh print a total either way, and a radial chart their 150 of 300 too.
      expect(identical[0]).not.toBe("");
      if (family === "radial") expect(identical.slice(1).every((text) => text !== "")).toBe(true);
      expect(center(variant)).toEqual(identical);
    }
  );

  it("reads a gauge's total against its maximum, and marks a value past it", () => {
    function Gauge({ kwh }: { readonly kwh: number }) {
      return (
        <LocaleProvider locale="nb-NO">
          <div style={{ width: 320 }}>
            <PieChart.Root
              data={[{ measure: "peak", kwh }]}
              config={{
                peak: {
                  label: "Topp",
                  color: "chart-1",
                  format: { preset: "energy", unit: "kWh", maximumFractionDigits: 1 },
                },
              }}
              nameKey="measure"
              valueKey="kwh"
              max={5}
              startAngle={-135}
              endAngle={135}
              innerRadius={0.75}
              data-intro="none"
              aria-label="Effekttrinn">
              <PieChart.Track />
              <PieChart.Pie />
              <PieChart.Center>
                <PieChart.CenterValue format={{ maximumFractionDigits: 1 }} />
                <PieChart.CenterShare />
                <PieChart.CenterMax />
              </PieChart.Center>
            </PieChart.Root>
          </div>
        </LocaleProvider>
      );
    }
    const { host, rerender } = renderThemed(<Gauge kwh={3.9} />);
    // 3.9 of 5 is 78 %, which a gauge rounds alone.
    expect(centerText(host, "pie-chart-center-value")).toBe("3,9");
    expect(centerText(host, "pie-chart-center-share")).toBe("78 %");
    expect(centerText(host, "pie-chart-center-max")).toBe("5 kWh");
    // The pie layer states data-over-max, which the stylesheet and consumers read.
    expect(pieSvg(host).hasAttribute("data-over-max")).toBe(false);
    rerender(<Gauge kwh={6} />);
    expect(pieSvg(host).hasAttribute("data-over-max")).toBe(true);
  });
});

describe("the center's name line (CenterName)", () => {
  // Unit under test: CenterName. Oracle: the config's labels, "Nettleie" for the slice the pointer
  // is on and "Elbil" for the ring the keys reach, and the children with nothing active, as
  // CenterValue prints the active item's value and, at rest, the total.
  const nameOf = (host: HTMLElement): string | null =>
    // The center is aria-hidden plot text, read by its slot.
    host.querySelector('[data-slot="pie-chart-center-name"]')?.textContent ?? null;

  it("names the slice under the pointer, and prints its children at rest", async () => {
    const { host } = renderThemed(
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 320 }}>
          <PieChart.Root
            data={BILL}
            config={HALVES_CONFIG}
            nameKey="part"
            valueKey="kr"
            valueFormat={NOK}
            innerRadius={0.62}
            data-intro="none"
            aria-label="Regning">
            <PieChart.Pie />
            <PieChart.Center>
              <PieChart.CenterValue />
              <PieChart.CenterName>Totalt</PieChart.CenterName>
            </PieChart.Center>
          </PieChart.Root>
        </div>
      </LocaleProvider>
    );
    expect(nameOf(host)).toBe("Totalt");
    expect(centerText(host, "pie-chart-center-value")).toBe("1\u00a0386\u00a0kr");
    // Strøm's 44.16 % spans 0° to 159.0°, and Nettleie's 31.60 % from there to 272.7°.
    const point = dialPoint(215, 0.8);
    await hoverAt(...clientPoint(pieSvg(host), point.x, point.y));
    expect(nameOf(host)).toBe("Nettleie");
    expect(centerText(host, "pie-chart-center-value")).toBe("438\u00a0kr");
    // The pointer leaves the plot for the page, and after the leave's grace the center rests.
    page
      .getByRole("listbox")
      .element()
      .dispatchEvent(
        new PointerEvent("pointerout", {
          bubbles: true,
          relatedTarget: document.body,
          pointerType: "mouse",
          clientX: 0,
          clientY: 0,
        })
      );
    await expect.poll(() => nameOf(host)).toBe("Totalt");
    expect(centerText(host, "pie-chart-center-value")).toBe("1\u00a0386\u00a0kr");
  });

  it("names the active ring, beside a CenterLabel that keeps its children and its maximum", async () => {
    const { host } = renderThemed(
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 320 }}>
          <RadialChart.Root
            data={[
              { use: "varme", kwh: 100, limit: 200 },
              { use: "elbil", kwh: 50, limit: 100 },
            ]}
            config={{
              varme: { label: "Varme", color: "chart-1" },
              elbil: { label: "Elbil", color: "chart-2" },
            }}
            nameKey="use"
            valueKey="kwh"
            maxKey="limit"
            valueFormat={{ preset: "energy", unit: "kWh" }}
            data-intro="none"
            aria-label="Forbruk">
            <RadialChart.Bar />
            <RadialChart.Center>
              <RadialChart.CenterValue />
              <RadialChart.CenterName>I alt</RadialChart.CenterName>
              <RadialChart.CenterLabel>
                av <RadialChart.CenterMax />
              </RadialChart.CenterLabel>
            </RadialChart.Center>
          </RadialChart.Root>
        </div>
      </LocaleProvider>
    );
    // The center is aria-hidden plot text, read by its slot.
    const label = host.querySelector('[data-slot="pie-chart-center-label"]');
    expect(nameOf(host)).toBe("I alt");
    expect(label?.firstChild?.textContent).toBe("av ");
    expect(centerText(host, "pie-chart-center-max")).toBe("300\u00a0kWh");
    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}");
    expect([centerText(host, "pie-chart-center-value"), nameOf(host)]).toEqual(["50\u00a0kWh", "Elbil"]);
    expect(label?.firstChild?.textContent).toBe("av ");
    expect(centerText(host, "pie-chart-center-max")).toBe("100\u00a0kWh");
  });
});

describe("a default active category and the fold", () => {
  // Eight appliance categories and seven rows, so the default six-slice cap keeps five and folds the
  // two smallest, lys and lading, into Other. A folding pie starts on Other when
  // `defaultActiveKey` names a folded category. A category with no row is in no slice and folds into
  // nothing, so the pie starts with nothing active, and CenterName prints its children.
  const appliances = {
    varme: { label: "Varme", color: "chart-1" },
    vann: { label: "Varmtvann", color: "chart-2" },
    kjokken: { label: "Kjøkken", color: "chart-3" },
    vask: { label: "Vask", color: "chart-4" },
    tork: { label: "Tørk", color: "chart-5" },
    lys: { label: "Lys", color: "chart-6" },
    lading: { label: "Lading", color: "chart-7" },
    bad: { label: "Bad", color: "chart-8" },
  } satisfies ChartConfig;
  const rows = [
    { part: "varme", kwh: 420 },
    { part: "vann", kwh: 210 },
    { part: "kjokken", kwh: 120 },
    { part: "vask", kwh: 80 },
    { part: "tork", kwh: 60 },
    { part: "lys", kwh: 30 },
    { part: "lading", kwh: 20 },
  ];
  const centerName = (key: keyof typeof appliances) => {
    const host = document.createElement("div");
    host.innerHTML = renderToString(
      <LocaleProvider locale="nb-NO" timeZone="Europe/Oslo">
        <PieChart.Root
          data={rows}
          config={appliances}
          nameKey="part"
          valueKey="kwh"
          defaultActiveKey={key}
          aria-label="Forbruk per apparat">
          <PieChart.Pie />
          <PieChart.Center>
            <PieChart.CenterValue />
            <PieChart.CenterName>Totalt</PieChart.CenterName>
          </PieChart.Center>
        </PieChart.Root>
      </LocaleProvider>
    );
    // The center is aria-hidden plot output, read by its slot.
    return host.querySelector('[data-slot="pie-chart-center-name"]')?.textContent ?? null;
  };

  it("starts with nothing active when the default names a category with no row", () => {
    expect(centerName("bad")).toBe("Totalt");
  });

  it("starts on Other when the default names a folded category", () => {
    // The count joins its word with a no-break space.
    expect(centerName("lading")).toBe("Annet, 2\u00a0kategorier");
  });

  it("starts on the slice when the default names a kept category", () => {
    expect(centerName("vann")).toBe("Varmtvann");
  });
});

describe("a key step on a pie", () => {
  /**
   * October's bill, strøm active unless `first` is "none", with its center and the glow of nettleie,
   * the slice ArrowRight lands on, entering unless `intro` turns the entrance off.
   */
  function Bill({
    data = BILL,
    intro,
    first = "strom",
  }: {
    readonly data?: readonly { readonly part: string; readonly kr: number }[];
    readonly intro?: "none";
    readonly first?: "strom" | "none";
  }) {
    const root = {
      data,
      config: HALVES_CONFIG,
      nameKey: "part",
      valueKey: "kr",
      valueFormat: NOK,
      innerRadius: 0.62,
      "aria-label": "Regning",
      defaultActiveKey: first === "none" ? undefined : first,
      "data-intro": intro,
    } as const;
    return (
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 320 }}>
          <PieChart.Root {...root}>
            <PieChart.Glow dataKey="nettleie" />
            <PieChart.Pie />
            <PieChart.Center>
              <PieChart.CenterValue />
              <PieChart.CenterShare />
            </PieChart.Center>
          </PieChart.Root>
        </div>
      </LocaleProvider>
    );
  }

  /** The bill with nettleie raised from 438 to 539 kr. */
  const RAISED = BILL.map((row) => (row.part === "nettleie" ? { ...row, kr: 539 } : row));

  /** Three slices of one digit shape, 170, 260 and 310 kr, and the same without the last. */
  const THREE = [
    { part: "strom", kr: 170 },
    { part: "nettleie", kr: 260 },
    { part: "avgifter", kr: 310 },
  ];
  const TWO = THREE.slice(0, 2);

  /** Focuses the tabbable option, the listbox's focus target, with no key. */
  function focusOption(host: HTMLElement): void {
    const option = [...host.querySelectorAll<HTMLElement>('[role="option"]')].find(
      (candidate) => candidate.tabIndex === 0
    );
    if (option === undefined) throw new Error("no tabbable option");
    option.focus({ preventScroll: true });
  }

  /** The digit reels of a center part, in reading order. */
  function reels(host: HTMLElement, part: string): HTMLElement[] {
    // The center is aria-hidden plot output, read by its slot.
    return [...host.querySelectorAll<HTMLElement>(`[data-slot="${part}"] [data-part="reel"]`)];
  }

  /** Pauses every transition the reels run now, and returns those transitions. */
  function pauseReels(...parts: readonly HTMLElement[]): Animation[] {
    const paused = parts.flatMap((reel) => reel.getAnimations());
    for (const animation of paused) animation.pause();
    return paused;
  }

  /** Whether each paused transition still runs on its reel, held where the test paused it. */
  function stillPaused(paused: readonly Animation[]): boolean[] {
    return paused.map((animation) => {
      const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
      return animation.playState === "paused" && (target?.getAnimations().includes(animation) ?? false);
    });
  }

  /** Each slice's and glow's pop and opacity, in page order. */
  function slices(host: HTMLElement): string[] {
    // Slices and glows are aria-hidden plot output, read by their slots.
    return [...host.querySelectorAll('[data-slot="pie-chart-sector"], [data-slot="pie-chart-glow"]')].map(
      (node) => `${getComputedStyle(node).translate} ${getComputedStyle(node).opacity}`
    );
  }

  /** Waits for the entrance's count-up of the center value to run. */
  async function countingUp(host: HTMLElement): Promise<void> {
    await pollFrames(() => runningTransitions(host).includes("pie-chart-center-value reel translate"), true);
  }

  it("pops the next slice and its glow, dims the rest and swaps the center's digits at once, to where a pointer settles", async () => {
    const { host } = renderThemed(<Bill intro="none" />);
    await userEvent.tab();
    await nextFrames(2);
    settle(host);
    expect(await transitionStarts(host, () => pressOnOption("ArrowRight"))).toEqual([]);
    expect(activeSlice(host)).toBe(1);
    expect(centerText(host, "pie-chart-center-value")).toBe("438 kr");
    const keyed = slices(host);
    // The pointer's step to the same slice runs the pop and the dims, and settles where the key landed.
    pressOnOption("ArrowLeft");
    await nextFrames(2);
    settle(host);
    // Nettleie spans 159° to 273° of the dial.
    const point = dialPoint(215, 0.8);
    const started = await transitionStarts(host, () =>
      hoverAt(...clientPoint(pieSvg(host), point.x, point.y))
    );
    expect(activeSlice(host)).toBe(1);
    expect(started).toEqual(
      expect.arrayContaining([
        "pie-chart-glow translate",
        "pie-chart-sector opacity",
        "pie-chart-sector translate",
      ])
    );
    settle(host);
    expect(slices(host)).toEqual(keyed);
  });

  it("rolls the center's digits on a data update in the frame after a key step", async () => {
    const { host, rerender } = renderThemed(<Bill intro="none" />);
    await userEvent.tab();
    await nextFrames(2);
    settle(host);
    // The data commits in the next frame's callbacks, before that frame styles the key step.
    const started = await transitionStarts(host, async () => {
      pressOnOption("ArrowRight");
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          rerender(<Bill intro="none" data={RAISED} />);
          resolve();
        });
      });
    });
    expect(centerText(host, "pie-chart-center-value")).toBe("539 kr");
    expect(started).toContain("pie-chart-center-value reel translate");
    expect(started).toContain("pie-chart-center-share reel translate");
  });

  it("fades the slices and rolls the center's digits when the focused slice leaves in the frame after a key step", async () => {
    const { host, rerender } = renderThemed(<Bill intro="none" data={THREE} />);
    await userEvent.tab();
    await nextFrames(2);
    settle(host);
    const started = await transitionStarts(host, async () => {
      pressOnOption("End");
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          rerender(<Bill intro="none" data={TWO} />);
          resolve();
        });
      });
    });
    expect(activeSlice(host)).toBe(1);
    expect(centerText(host, "pie-chart-center-value")).toBe("260 kr");
    expect(started).toEqual(
      expect.arrayContaining([
        "pie-chart-center-value reel translate",
        "pie-chart-sector opacity",
        "pie-chart-sector translate",
      ])
    );
  });

  it("cancels a running roll whose digit the key step keeps", async () => {
    const rows = [
      { part: "strom", kr: 171 },
      { part: "nettleie", kr: 282 },
    ];
    const { host, rerender } = renderThemed(<Bill intro="none" data={rows} />);
    await userEvent.tab();
    await nextFrames(2);
    settle(host);
    // New data rolls strøm's 171 to 181, whose tens reel turns from 7 to 8.
    rerender(
      <Bill intro="none" data={rows.map((row) => (row.part === "strom" ? { ...row, kr: 181 } : row))} />
    );
    const tens = reels(host, "pie-chart-center-value")[1];
    if (tens === undefined) throw new Error("no tens reel");
    await pollFrames(() => tens.getAnimations().length, 1);
    const rolling = pauseReels(tens);
    // Nettleie's 282 keeps the 8.
    pressOnOption("ArrowRight");
    await nextFrames(2);
    expect(centerText(host, "pie-chart-center-value")).toBe("282 kr");
    expect(stillPaused(rolling)).toEqual([false]);
    expect(tens.getAnimations()).toEqual([]);
  });

  it("keeps counting the center up when a tab lands on its first slice and on a key step to the same number", async () => {
    const twins = BILL.map((row) => (row.part === "nettleie" ? { ...row, kr: 612 } : row));
    const { host } = renderThemed(<Bill data={twins} />);
    await countingUp(host);
    const counting = pauseReels(
      ...reels(host, "pie-chart-center-value"),
      ...reels(host, "pie-chart-center-share")
    );
    expect(counting.length).toBeGreaterThan(0);
    focusOption(host);
    await nextFrames(2);
    expect(document.activeElement?.getAttribute("role")).toBe("option");
    expect(stillPaused(counting)).toEqual(counting.map(() => true));
    pressOnOption("ArrowRight");
    await nextFrames(2);
    expect(activeSlice(host)).toBe(1);
    expect(stillPaused(counting)).toEqual(counting.map(() => true));
  });

  it("keeps counting up from the total to the first slice when a tab lands during the entrance", async () => {
    // 745 kr in all and 175 kr of strøm share a shape and their last digit.
    const rows = [
      { part: "strom", kr: 175 },
      { part: "nettleie", kr: 260 },
      { part: "avgifter", kr: 310 },
    ];
    const { host } = renderThemed(<Bill data={rows} first="none" />);
    await countingUp(host);
    const ones = reels(host, "pie-chart-center-value")[2];
    if (ones === undefined) throw new Error("no ones reel");
    const counting = pauseReels(ones);
    expect(counting).toHaveLength(1);
    const started = await transitionStarts(host, () => focusOption(host), 2);
    expect(activeSlice(host)).toBe(0);
    expect(centerText(host, "pie-chart-center-value")).toBe("175 kr");
    expect(stillPaused(counting)).toEqual([true]);
    expect(started).toContain("pie-chart-center-value reel translate");
  });

  it("counts the center up over the entrance after a key step while a slice holds focus", async () => {
    const spacer = document.createElement("div");
    spacer.style.height = "3000px";
    document.body.prepend(spacer);
    try {
      const { host } = renderThemed(<Bill />);
      // The chart waits off screen while a key steps to nettleie.
      focusOption(host);
      pressOnOption("ArrowRight");
      await nextFrames(3);
      expect(document.activeElement?.getAttribute("role")).toBe("option");
      expect(centerText(host, "pie-chart-center-value")).toBe("438 kr");
      // The entrance waits for the chart to come into view, so it starts after the focus.
      expect(host.querySelector("[data-polar]")?.hasAttribute("data-drawn")).toBe(false);
      host.scrollIntoView();
      await countingUp(host);
    } finally {
      spacer.remove();
      window.scrollTo(0, 0);
    }
  });
});
