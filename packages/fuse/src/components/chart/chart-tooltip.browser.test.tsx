// WCAG 1.4.13 for the chart tooltip, in Chromium. Every expected label is written by hand from the
// committed Elhub rows.
import type { ReactElement } from "react";

import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { createTooltipGlider } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-glide";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { nextFrames, pollFrames, recordFrames } from "../../../test/animation-frames";
import { S06Chart } from "../../../test/chart/bar-charts";
import {
  bars as drawnBars,
  framesThroughReport,
  label,
  mountedPopup,
  pointerAt,
  popup,
  popupFrame,
  popupOpen,
  popupPaints,
  shownFrames,
  surface,
  surfaceBox,
  visible,
} from "../../../test/chart/marks";
import { saveFailure } from "../../../test/failure-capture";
import {
  adoptPageStyles,
  CROSS_ORIGIN,
  SAME_ORIGIN,
  frameRoot,
  navigableFrame,
} from "../../../test/navigable-frame";
import { renderIn, restoreDocumentThemeAroundEach, srgb, surfaceAt } from "../../../test/surface-paint";
import { fkasBranded, fkasPrivate } from "../../../test/theme-fixtures";
import { cssVarColor, renderThemed } from "../../../test/themed-browser-render";
import { withTouchscreen } from "../../../test/touch-input";
import { LocaleProvider } from "../../intl/locale-context";
import { ThemeScope } from "../../theme/theme-scope";
import { Chart } from "./chart-namespace";
import type { ChartConfig } from "./chart-types";
import "./chart.css";
import { PieChart } from "./pie-chart-namespace";
import { ScatterChart } from "./scatter-chart-namespace";
import { useChartPoint } from "./use-chart-point";

afterEach(async ({ task }) => {
  await saveFailure(task);
  await page.viewport(1024, 768);
});

/** Wait for two animation frames and the popup's open fade, so Base UI has placed it. */
async function settle(): Promise<void> {
  await nextFrames(2);
  // The popup portals to the theme scope container, outside the render host.
  const open = document.querySelector('[data-slot="chart-tooltip"]');
  await Promise.allSettled(
    open?.getAnimations({ subtree: true }).map((animation) => animation.finished) ?? []
  );
}

/** The open popup, which the test keeps to follow through its close and its reopening. */
function openPopup(): HTMLElement {
  const open = popup();
  if (open === null) throw new Error("no open popup");
  return open;
}

/** Move the pointer to a point in client coordinates, as `pointerAt` does, and let the popup settle. */
async function pointerTo(x: number, y: number): Promise<void> {
  await pointerAt(x, y);
  await settle();
}

function chart() {
  return renderThemed(
    <div style={{ padding: "160px 24px 24px", width: "min(600px, 100%)", boxSizing: "border-box" }}>
      <S06Chart>
        <Chart.Bar dataKey="household" />
        <Chart.Tooltip />
      </S06Chart>
    </div>
  );
}

describe.each([
  ["at the desktop width", 1024],
  ["in a 320 px viewport, WCAG 1.4.10's reflow width", 320],
])("the tooltip %s", (_, width) => {
  it("is hoverable, persistent and dismissible", async () => {
    await page.viewport(width, 768);
    const { host } = chart();
    const plot = surfaceBox(host);
    const slotWidth = plot.width / 24;
    // Slot 14 is 14:00 to 15:00.
    const x = plot.left + slotWidth * 14.5;
    await pointerTo(x, plot.top + plot.height * 0.8);
    expect(label()).toBe("14–15");
    const open = openPopup();
    expect(visible(open)).toBe(true);
    // The popup sits above the column, or beside it when the root has no room above. Straight
    // up or down the column stays on the slot, so the pointer reaches the popup's height and then
    // the popup itself without the content changing.
    const box = popup()?.getBoundingClientRect() ?? new DOMRect();
    const side = popup()?.getAttribute("data-side");
    const middle = box.top + box.height / 2;
    // A popup beside the column touches it on its near edge, the right edge of a popup on the left.
    const near = side === "left" ? box.right - 4 : box.left + 4;
    await pointerTo(x, side === "top" ? box.bottom + 2 : middle);
    expect(label()).toBe("14–15");
    await pointerTo(side === "top" ? x : near, side === "top" ? box.bottom - 4 : middle);
    expect(label()).toBe("14–15");
    // Sideways inside the popup keeps it, over whatever slots lie beneath.
    await pointerTo(box.right - 4, middle);
    expect(label()).toBe("14–15");
    await pointerTo(box.left + 4, middle);
    expect(label()).toBe("14–15");
    // Back onto another slot updates it in place.
    await pointerTo(plot.left + slotWidth * 3.5, plot.top + plot.height * 0.9);
    expect(label()).toBe("03–04");
    // Leaving the plot and the popup closes it, out of view once its exit ends.
    await pointerTo(4, 4);
    await expect.poll(() => visible(open)).toBe(false);
    expect(popup()).toBeNull();
    // Coming back opens the same popup into view.
    await pointerTo(plot.left + slotWidth * 3.5, plot.top + plot.height * 0.9);
    expect(popup()).toBe(open);
    await expect.poll(() => visible(open)).toBe(true);
  });

  it("closes on Escape with the pointer still, and stays closed until the slot changes", async () => {
    await page.viewport(width, 768);
    const { host } = chart();
    const plot = surfaceBox(host);
    const slotWidth = plot.width / 24;
    await pointerTo(plot.left + slotWidth * 5.5, plot.top + plot.height * 0.9);
    expect(label()).toBe("05–06");
    const open = openPopup();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => visible(open)).toBe(false);
    expect(popup()).toBeNull();
    await pointerTo(plot.left + slotWidth * 5.5, plot.top + plot.height * 0.85);
    expect(popup()).toBeNull();
    expect(visible(open)).toBe(false);
    await pointerTo(plot.left + slotWidth * 6.5, plot.top + plot.height * 0.9);
    expect(label()).toBe("06–07");
    expect(popup()).toBe(open);
    await expect.poll(() => visible(open)).toBe(true);
  });

  it("reopens on the dismissed slot after the pointer leaves the plot and comes back", async () => {
    // After Escape, a pointer that leaves the plot and returns to the same slot must reopen the
    // popup, as 1.4.13's sequence asks at the 320 px reflow width.
    await page.viewport(width, 768);
    const { host } = chart();
    const plot = surfaceBox(host);
    const slotWidth = plot.width / 24;
    await pointerTo(plot.left + slotWidth * 5.5, plot.top + plot.height * 0.9);
    const open = openPopup();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => visible(open)).toBe(false);
    expect(popup()).toBeNull();
    await pointerTo(4, 4);
    await pointerTo(plot.left + slotWidth * 5.5, plot.top + plot.height * 0.9);
    expect(label()).toBe("05–06");
    expect(popup()).toBe(open);
    await expect.poll(() => visible(open)).toBe(true);
  });
});

describe("the tooltip after Escape and a blur", () => {
  it("opens on the slot Escape closed once focus has left the chart", async () => {
    // From the button before the chart, Tab and five steps reach 05 to 06, and Escape closes it. The
    // dismissal lasts only while the reader stays, so after Tab moves on to the button after the
    // chart, a pointer that moves over 05 to 06 opens it.
    const { host } = chart();
    page.getByRole("button", { name: "før" }).element().focus();
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}");
    await expect.poll(label).toBe("05–06");
    await userEvent.keyboard("{Escape}");
    await expect.poll(popup).toBeNull();
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe("etter");
    const plot = surfaceBox(host);
    const slotWidth = plot.width / 24;
    await pointerTo(plot.left + slotWidth * 5.4, plot.top + plot.height * 0.9);
    await pointerTo(plot.left + slotWidth * 5.6, plot.top + plot.height * 0.85);
    await expect.poll(label).toBe("05–06");
  });
});

describe("the tooltip over a plot a transform collapses", () => {
  it("rests above the plot while the plot has no width, and where it rested once it shows again", async () => {
    // The test scales the plot surface alone, so Root keeps its client box, and the roof's stretch
    // over Root's box would go infinite, as when the drawn frame lags a layout collapse. The anchor
    // then threw. The keyboard opens the popup, so no pointer leaves the collapsed plot and closes
    // it. The oracles are the plot's top, which the popup's bottom meets while it keeps the top
    // lane, Base UI's `data-anchor-hidden`, which it must not gain, and the popup's place before
    // the collapse, which nothing else moves.
    await page.viewport(1024, 768);
    const { host } = chart();
    page.getByRole("button", { name: "før" }).element().focus();
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}");
    await expect.poll(label).toBe("05–06");
    await settle();
    const positioner = openPopup().parentElement;
    if (positioner === null) throw new Error("no popup positioner");
    const before = openPopup().getBoundingClientRect();
    const thrown: unknown[] = [];
    const caught = (event: ErrorEvent) => thrown.push(event.error);
    const rejected = (event: PromiseRejectionEvent) => thrown.push(event.reason);
    window.addEventListener("error", caught);
    window.addEventListener("unhandledrejection", rejected);
    onTestFinished(() => {
      window.removeEventListener("error", caught);
      window.removeEventListener("unhandledrejection", rejected);
    });
    const plot = surface(host);
    if (!(plot instanceof HTMLElement)) throw new Error("no plot surface element");
    // A transform leaves the layout box, so the drawn frame keeps its width, and a resize of the
    // viewport's height alone has Base UI measure the anchor again.
    plot.style.transform = "scaleX(0)";
    await page.viewport(1024, 700);
    expect(plot.getBoundingClientRect().width).toBe(0);
    const plotTop = plot.getBoundingClientRect().top;
    const meetsPlot = () => Math.abs(openPopup().getBoundingClientRect().bottom - plotTop) < 0.5;
    await expect.poll(() => ({ thrown, meetsPlot: meetsPlot() })).toEqual({ thrown: [], meetsPlot: true });
    expect(positioner.hasAttribute("data-anchor-hidden")).toBe(false);
    plot.style.transform = "";
    await page.viewport(1024, 768);
    expect(label()).toBe("05–06");
    await expect.poll(() => openPopup().getBoundingClientRect().left).toBeCloseTo(before.left, 0);
    await expect.poll(() => openPopup().getBoundingClientRect().bottom).toBeCloseTo(before.bottom, 0);
    expect(thrown).toEqual([]);
  });
});

describe("the tooltip under touch after a mouse", () => {
  it("lets taps through to the plot from a touch on the slot the mouse showed", async () => {
    // CONTRACT section 9.5: under touch the popup passes taps through to the plot. A touch on the
    // slot the mouse already shows moves no active slot, so only the input kind changes.
    const { host } = chart();
    const plot = surfaceBox(host);
    const x = plot.left + (plot.width / 24) * 14.5;
    const y = plot.top + plot.height * 0.8;
    await pointerTo(x, y);
    const open = openPopup();
    expect(getComputedStyle(open).pointerEvents).toBe("auto");
    // A synthetic touch press is the only way to give Chromium a touch pointer type without
    // emulating a touch device for the whole file.
    page
      .getByRole("listbox")
      .element()
      .dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true, clientX: x, clientY: y, pointerType: "touch" })
      );
    await expect.poll(() => getComputedStyle(open).pointerEvents).toBe("none");
    expect(label()).toBe("14–15");
  });
});

describe("the tooltip under a touch the browser takes over", () => {
  const ROWS = [
    { name: "a", v: 40, w: 1 },
    { name: "b", v: 30, w: 5 },
    { name: "c", v: 20, w: 9 },
  ];
  const SERIES = { v: { label: "V", color: "chart-1" } } as const satisfies ChartConfig;
  const SLICES = {
    a: { label: "A", color: "chart-1" },
    b: { label: "B", color: "chart-2" },
    c: { label: "C", color: "chart-3" },
  } as const satisfies ChartConfig;

  // Each surface handles its own pointers. A finger on a dial scrubs and never pans, so the browser
  // takes a dial's touch over for a pinch alone.
  it.each([
    [
      "a bar chart",
      "a scroll",
      1,
      <Chart.Root key="bar" data={ROWS} config={SERIES} xKey="name" data-intro="none" aria-label="Touch">
        <Chart.Bar dataKey="v" />
        <Chart.Tooltip />
      </Chart.Root>,
    ],
    [
      "a pie chart",
      "a pinch",
      2,
      <PieChart.Root
        key="pie"
        data={ROWS}
        config={SLICES}
        nameKey="name"
        valueKey="v"
        data-intro="none"
        aria-label="Touch">
        <PieChart.Pie />
        <PieChart.Tooltip />
      </PieChart.Root>,
    ],
    [
      "a scatter chart",
      "a scroll",
      1,
      <ScatterChart.Root
        key="scatter"
        data={ROWS.map((row) => ({ ...row, s: "v" }))}
        config={SERIES}
        xKey="w"
        yKey="v"
        seriesKey="s"
        data-intro="none"
        aria-label="Touch">
        <ScatterChart.Points dataKey="v" />
        <ScatterChart.Tooltip />
      </ScatterChart.Root>,
    ],
  ])("closes over %s once the touch turns into %s", async (_chart, _gesture, count, root) => {
    const { host } = renderThemed(
      <div style={{ height: 400, overflow: "auto" }}>
        <div style={{ width: 320, padding: "120px 24px 1000px" }}>
          <LocaleProvider locale="en-US">{root}</LocaleProvider>
        </div>
      </div>
    );
    await nextFrames(2);
    // Just right of the center: the middle bar, the first slice and the middle point.
    const plot = surfaceBox(host);
    const x = plot.left + plot.width * 0.54;
    const y = plot.top + plot.height * 0.5;
    const fingers = (step: number) =>
      [
        { x, y: y - step },
        { x, y: y + 6 + step },
      ].slice(0, count);
    await withTouchscreen(async (screen) => {
      await screen.place(fingers(0));
      await expect.poll(popupOpen).toBe(true);
      for (const step of [6, 12, 18, 24, 30, 36]) await screen.move(fingers(step));
      await expect.poll(popupOpen).toBe(false);
    });
  });
});

describe("tooltip readings", () => {
  it("adds the projection word after a projected value, as the option and the table do", async () => {
    // B is projected, and en-US spells the word "projected".
    renderThemed(
      <div style={{ width: 400 }}>
        <LocaleProvider locale="en-US">
          <Chart.Root
            data={[
              { name: "a", v: 1 },
              { name: "b", v: 2 },
            ]}
            config={{ v: { label: "V", color: "chart-1", projectedFrom: "b" } }}
            xKey="name"
            defaultActiveX="b"
            aria-label="Projection">
            <Chart.Bar dataKey="v" />
            <Chart.Tooltip />
          </Chart.Root>
        </LocaleProvider>
      </div>
    );
    // The popup opens once the plot's first in-view report lands. It portals out of the host, and its
    // value slot holds the reading.
    await expect
      .poll(() => document.querySelector('[data-slot="chart-tooltip-value"]')?.textContent)
      .toBe("2 (projected)");
  });
});

describe("the default item's popup while its plot is out of view", () => {
  it("paints no popup under display: none, and paints its first frame over the default bar once it shows", async () => {
    // B is active by default, and the chart starts under display: none. The oracle is the rule that
    // a default item's popup shows only while the plot is in view, and `anchor="point"`'s documented
    // rest: centered on the active slot, 8 px above its bar. The top padding leaves room above, and
    // the bars skip their entrance, so they stand at their full height on the first frame.
    let host: HTMLElement = document.body;
    const mounted = await framesThroughReport(popupFrame, () => {
      ({ host } = renderThemed(
        <div data-testid="hidden" style={{ display: "none", width: 400, paddingTop: 160 }}>
          <LocaleProvider locale="en-US">
            <Chart.Root
              data={[
                { name: "a", v: 1 },
                { name: "b", v: 2 },
              ]}
              config={{ v: { label: "V", color: "chart-1" } }}
              xKey="name"
              defaultActiveX="b"
              data-intro="none"
              aria-label="Hidden">
              <Chart.Bar dataKey="v" />
              <Chart.Tooltip />
            </Chart.Root>
          </LocaleProvider>
        </div>
      ));
      expect(popup()).toBeNull();
      return surface(host);
    });
    expect(shownFrames(mounted)).toEqual([]);
    const hidden = host.querySelector<HTMLElement>('[data-testid="hidden"]');
    if (hidden === null) throw new Error("no hidden wrapper");
    /** The popup's positioner box and bar B's box, on the first frame the popup paints. */
    const first = recordFrames(() => {
      const positioner = mountedPopup()?.parentElement;
      const bar = drawnBars(host)[1];
      return popupPaints() && positioner != null && bar !== undefined
        ? { placed: positioner.getBoundingClientRect(), bar: bar.getBoundingClientRect() }
        : null;
    }, popupPaints);
    hidden.style.display = "";
    const frame = (await first).at(-1);
    if (frame == null) throw new Error("no painted frame");
    expect(frame.placed.bottom).toBeCloseTo(frame.bar.top - 8, 0);
    expect((frame.placed.left + frame.placed.right) / 2).toBeCloseTo(
      (frame.bar.left + frame.bar.right) / 2,
      0
    );
    expect(label()).toBe("b");
  });

  it("opens the popup of a plot wider than twice a phone viewport once half the viewport's width of it shows", async () => {
    // A 950 px chart sits 800 px into a horizontal scroller at a 390 px viewport, so at most 41% of
    // its plot is ever in view. The oracle is the rule that a plot larger than the viewport on an
    // axis is in view once half the viewport's extent on that axis shows it: 195 px across here,
    // with the whole plot's height in view. The scroll positions come from the plot's box: 120 px
    // of it in view, then 300 px, then 120 px again.
    await page.viewport(390, 844);
    let host: HTMLElement = document.body;
    const mounted = await framesThroughReport(popupFrame, () => {
      ({ host } = renderThemed(
        <div data-testid="scroller" style={{ overflowX: "auto" }}>
          <div style={{ display: "flex", width: 1750 }}>
            <div style={{ flex: "0 0 800px" }} />
            <div style={{ flex: "0 0 950px" }}>
              <LocaleProvider locale="en-US">
                <Chart.Root
                  data={["a", "b", "c", "d", "e", "f"].map((name, index) => ({ name, v: index + 1 }))}
                  config={{ v: { label: "V", color: "chart-1" } }}
                  xKey="name"
                  defaultActiveX="a"
                  aria-label="Wide">
                  <Chart.Bar dataKey="v" />
                  <Chart.Tooltip />
                </Chart.Root>
              </LocaleProvider>
            </div>
          </div>
        </div>
      ));
      expect(popup()).toBeNull();
      return surface(host);
    });
    expect(shownFrames(mounted)).toEqual([]);
    const scroller = host.querySelector<HTMLElement>('[data-testid="scroller"]');
    if (scroller === null) throw new Error("no scroller");
    const plot = surface(host);
    const { width, height } = plot.getBoundingClientRect();
    expect(width).toBeGreaterThan(2 * window.innerWidth);
    expect(height).toBeLessThan(window.innerHeight);
    /** Scrolls the scroller so `shown` px of the plot's left edge show at its right edge. */
    const reveal = (shown: number): void => {
      scroller.scrollLeft +=
        plot.getBoundingClientRect().left - (scroller.getBoundingClientRect().right - shown);
    };
    const revealed = await framesThroughReport(popupFrame, () => {
      reveal(120);
      return plot;
    });
    expect(shownFrames(revealed)).toEqual([]);
    reveal(300);
    await expect.poll(label).toBe("a");
    await expect.poll(popupPaints).toBe(true);
    // Back at 120 px the popup closes, so a cutoff under 120 px fails here even when its wrong open
    // is still transparent. A close because the plot left view paints no exit, so the popup stops
    // painting on the frame it closes.
    const closing = recordFrames(popupFrame, () => !popupFrame().open);
    reveal(120);
    expect((await closing).at(-1)).toEqual({ open: false, painted: false });
  });

  /** A chart 1,500 px down the page, with `b` active by default. */
  function BelowFold({ data }: { readonly data: readonly { readonly name: string; readonly v: number }[] }) {
    return (
      <>
        <div style={{ height: 1500 }} />
        <div style={{ width: 400 }}>
          <LocaleProvider locale="en-US">
            <Chart.Root
              data={data}
              config={{ v: { label: "V", color: "chart-1" } }}
              xKey="name"
              defaultActiveX="b"
              data-intro="none"
              aria-label="Below">
              <Chart.Bar dataKey="v" />
              <Chart.Tooltip />
            </Chart.Root>
          </LocaleProvider>
        </div>
        <div style={{ height: 1500 }} />
      </>
    );
  }

  it("keeps the popup of a default whose rows arrive below the fold closed, and opens it once the plot scrolls into view", async () => {
    // The chart mounts with no rows below a 700 px viewport, and rows that hold b arrive there. The
    // oracle is the rule that a default applies when its rows first arrive, and that its popup
    // shows only while the plot is in view.
    await page.viewport(800, 700);
    onTestFinished(() => {
      window.scrollTo(0, 0);
    });
    const { host, rerender } = renderThemed(<BelowFold data={[]} />);
    // Each frame records whether the popup is open, so one that opens and has not faded in yet counts.
    const arrived = await framesThroughReport(
      () => popup() !== null,
      () => {
        rerender(
          <BelowFold
            data={[
              { name: "a", v: 1 },
              { name: "b", v: 2 },
            ]}
          />
        );
        return surface(host);
      }
    );
    // Root writes the active source on data-active, "default" for the default slot.
    expect(host.querySelector('[data-slot="chart"]')?.getAttribute("data-active")).toBe("default");
    expect(arrived.filter(Boolean)).toEqual([]);
    surface(host).scrollIntoView({ block: "center" });
    await expect.poll(popupPaints).toBe(true);
    expect(label()).toBe("b");
  });
});

describe("the anchor prop on a vertical chart", () => {
  it("moves one open popup between the short bar and the plot top as `anchor` changes", async () => {
    // Oracle: `Chart.Tooltip`'s `anchor` JSDoc. "point" rests the popup 8 px above the highest mark
    // under it, and "top" pins it to the plot top whatever the marks under it.
    // One data array and config for every render, so a rerender changes `anchor` alone.
    const data = [
      { name: "a", v: 1 },
      { name: "b", v: 8 },
    ];
    const config = { v: { label: "V", color: "chart-1" } } satisfies ChartConfig;
    const view = (anchor: "point" | "top") => (
      <div style={{ padding: "160px 24px 24px", width: 400, boxSizing: "border-box" }}>
        <LocaleProvider locale="en-US">
          <Chart.Root data={data} config={config} xKey="name" data-intro="none" aria-label="Anchor">
            <Chart.Bar dataKey="v" />
            <Chart.Tooltip anchor={anchor} />
          </Chart.Root>
        </LocaleProvider>
      </div>
    );
    const { host, rerender } = renderThemed(view("point"));
    const plot = surfaceBox(host);
    await pointerTo(plot.left + plot.width * 0.25, plot.bottom - 2);
    expect(label()).toBe("a");
    const open = openPopup();
    const bar = drawnBars(host)[0]?.getBoundingClientRect();
    if (bar === undefined) throw new Error("no bar");
    /** The bottom edge of the open popup's positioner. */
    const bottom = () => open.parentElement?.getBoundingClientRect().bottom ?? Number.NaN;
    expect(bottom()).toBeCloseTo(bar.top - 8, 0);
    rerender(view("top"));
    await expect.poll(bottom).toBeCloseTo(plot.top, 0);
    expect(popup()).toBe(open);
    rerender(view("point"));
    await expect.poll(bottom).toBeCloseTo(bar.top - 8, 0);
    expect(popup()).toBe(open);
  });
});

// Where the popup rests as it steps, closes and reopens, and as its marks move. The oracle is
// `Chart.Tooltip`'s documented rest. The popup rests 8 px above the highest mark under it. On a
// step that would lower it by 16 px or less, it keeps the height it had before the step. Closing
// forgets that kept height, so a reopened popup rests 8 px above its own mark again. A mark that
// draws somewhere new moves the popup with it. Each band is a third of the plot and wider than the popup, so
// only the active slot's bar lies under it.
describe("the resting popup", () => {
  beforeEach(async () => {
    await page.viewport(1024, 768);
  });

  /**
   * Bar a is tall, b is 4% lower, which is under 16 px on the default plot, and c is short. The
   * chart sits in a scroller with room to scroll below it, and beside it when `width` passes the
   * viewport's.
   */
  function restChart(width = 840) {
    return renderThemed(
      <div data-testid="scroller" style={{ height: 600, overflow: "auto" }}>
        <div style={{ padding: "160px 24px 300px", width, boxSizing: "border-box" }}>
          <LocaleProvider locale="en-US">
            <Chart.Root
              data={[
                { name: "a", v: 100 },
                { name: "b", v: 96 },
                { name: "c", v: 20 },
              ]}
              config={{ v: { label: "V", color: "chart-1" } }}
              xKey="name"
              data-intro="none"
              aria-label="Rest">
              <Chart.Bar dataKey="v" />
              <Chart.Tooltip />
            </Chart.Root>
          </LocaleProvider>
        </div>
      </div>
    );
  }

  function scrollerOf(host: HTMLElement): HTMLElement {
    const scroller = host.querySelector<HTMLElement>('[data-testid="scroller"]');
    if (scroller === null) throw new Error("no scroller");
    return scroller;
  }

  /** The popup's positioner, which Base UI places and the glide moves. */
  function positioner(): HTMLElement {
    const node = mountedPopup()?.parentElement;
    if (node == null) throw new Error("no popup");
    return node;
  }

  /** Where the popup shows on this frame, from its positioner's box. */
  type Placed = {
    readonly left: number;
    readonly center: number;
    readonly right: number;
    readonly bottom: number;
  };

  function placed(): Placed {
    const box = positioner().getBoundingClientRect();
    return { left: box.left, center: (box.left + box.right) / 2, right: box.right, bottom: box.bottom };
  }

  function barBox(host: HTMLElement, index: number): DOMRect {
    const bar = drawnBars(host)[index];
    if (bar === undefined) throw new Error(`no bar ${String(index)}`);
    return bar.getBoundingClientRect();
  }

  function barTop(host: HTMLElement, index: number): number {
    return barBox(host, index).top;
  }

  function barCenter(host: HTMLElement, index: number): number {
    const box = barBox(host, index);
    return (box.left + box.right) / 2;
  }

  /** The pointer over a slot, low in its column, where every bar reaches. */
  function slotPoint(host: HTMLElement, index: number): [number, number] {
    const plot = surfaceBox(host);
    return [plot.left + (plot.width * (index + 0.5)) / 3, plot.bottom - 2];
  }

  /**
   * Every glide the positioner starts from now on, paused where it starts. A glide is the script
   * animation the glider starts as Base UI writes the positioner's style, so CSS transitions and
   * animations on the positioner stay out. The glider's observer was made when the positioner
   * mounted, and this observer, made later, runs after it in the same microtask checkpoint, so it
   * pauses the glide before any frame of it plays, however long the renderer stalls.
   */
  function pauseGlides(node: HTMLElement): Animation[] {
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
  }

  it("glides from a to the slightly lower b at the height it rested at over a", async () => {
    const { host } = restChart();
    const [aTop, bTop] = [barTop(host, 0), barTop(host, 1)];
    const [aCenter, bCenter] = [barCenter(host, 0), barCenter(host, 1)];
    // The fixture's precondition: b is lower than a, by no more than the 16 px a step keeps.
    expect(bTop - aTop).toBeGreaterThan(1);
    expect(bTop - aTop).toBeLessThanOrEqual(16);
    await pointerTo(...slotPoint(host, 0));
    expect(label()).toBe("a");
    const node = positioner();
    expect(node.getAnimations()).toEqual([]);
    const start = placed();
    expect(start.center).toBeCloseTo(aCenter, 0);
    expect(start.bottom).toBeCloseTo(aTop - 8, 0);
    const glides = pauseGlides(node);
    await pointerAt(...slotPoint(host, 1));
    await pollFrames(() => glides.length > 0, true, 120);
    // Two more frames, in which a second place Base UI wrote would start a second glide.
    await nextFrames(2);
    expect(label()).toBe("b");
    expect(glides).toHaveLength(1);
    const [glide] = glides;
    if (glide === undefined) throw new Error("no glide");
    const duration = Number(glide.effect?.getTiming().duration);
    expect(duration).toBeGreaterThan(0);
    // The glide's spring is critically damped, so it never passes b, and at these points of its
    // run it is still short of b by more than a pixel.
    for (const share of [0.2, 0.4, 0.6]) {
      glide.currentTime = duration * share;
      const frame = placed();
      expect(frame.bottom, `the bottom at ${String(share)} of the glide`).toBeCloseTo(aTop - 8, 0);
      expect(frame.center, `the center at ${String(share)} of the glide`).toBeGreaterThan(aCenter + 1);
      expect(frame.center, `the center at ${String(share)} of the glide`).toBeLessThan(bCenter - 1);
    }
    glide.finish();
    await glide.finished;
    // The glide lands over b, still at a's height, where Base UI placed the popup, and lets go of
    // the positioner, so it holds no place over the ones Base UI writes next.
    expect(node.getAnimations()).not.toContain(glide);
    const landed = placed();
    expect(landed.center).toBeCloseTo(bCenter, 0);
    expect(landed.bottom).toBeCloseTo(aTop - 8, 0);
  });

  // Closing over b after the step from a leaves a's height as the place b's step started from, and
  // closing over a leaves it as the place b's step would start from. Either one kept past the close
  // reopens the popup at a's height.
  it.each([
    ["over b after the step from a", [0, 1]],
    ["over a", [0]],
  ])(
    "forgets a's height once it closes %s, and paints its first frame reopened 8 px above b",
    async (_, path) => {
      const { host } = restChart();
      const [aTop, bTop] = [barTop(host, 0), barTop(host, 1)];
      expect(bTop - aTop).toBeGreaterThan(1);
      for (const slot of path) await pointerTo(...slotPoint(host, slot));
      expect(placed().bottom).toBeCloseTo(aTop - 8, 0);
      const open = openPopup();
      await pointerTo(4, 4);
      await expect.poll(() => visible(open)).toBe(false);
      expect(popup()).toBeNull();
      // Every frame from before the pointer moves back until the first frame the popup paints, which
      // is the only one whose place the reader sees.
      const frames = recordFrames(
        () => (popupPaints() ? { label: label(), bottom: placed().bottom } : null),
        popupPaints
      );
      await pointerAt(...slotPoint(host, 1));
      const first = (await frames).at(-1);
      expect(first?.label).toBe("b");
      expect(first?.bottom, "the first painted frame").toBeCloseTo(bTop - 8, 0);
    }
  );

  it("follows c's bar on the first frame after each scroll under a popup a key opened", async () => {
    // Wider than the viewport, so c's column passes its right edge until the scroller scrolls right.
    const { host } = restChart(1200);
    // Off the plot, so the scroll moves no slot under the pointer.
    await pointerAt(4, 4);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await expect.poll(label).toBe("c");
    await expect.poll(() => positioner().getAnimations().length).toBe(0);
    const scroller = scrollerOf(host);
    expect(scroller.scrollLeft).toBe(0);
    // The fixture's precondition: the popup over c stops 8 px inside the viewport's right edge,
    // left of c's center, and inside c's third of the plot, so c's bar is the only one under it.
    const viewport = document.documentElement.clientWidth;
    const plot = surfaceBox(host);
    const clamped = placed();
    expect(clamped.right).toBeCloseTo(viewport - 8, 0);
    expect(clamped.center).toBeLessThan(barCenter(host, 2) - 4);
    expect(clamped.left).toBeGreaterThan(plot.left + (plot.width * 2) / 3);
    expect(clamped.bottom).toBeCloseTo(barTop(host, 2) - 8, 0);
    const before = barTop(host, 2);
    // The scroll keeps the slot and the measures, so the popup's anchor is the one it already has.
    const down = recordFrames(
      () => ({ bar: barTop(host, 2), placed: placed() }),
      () => true
    );
    scroller.scrollTop = 40;
    const [afterDown] = await down;
    expect(afterDown?.bar).toBeCloseTo(before - 40, 0);
    expect(afterDown?.placed.right).toBeCloseTo(viewport - 8, 0);
    expect(afterDown?.placed.bottom).toBeCloseTo((afterDown?.bar ?? 0) - 8, 0);
    // A scroll right brings c's column into the viewport, where the popup centers on it again.
    const right = recordFrames(
      () => ({ bar: barTop(host, 2), center: barCenter(host, 2), placed: placed() }),
      () => true
    );
    scroller.scrollLeft = 200;
    const [afterRight] = await right;
    expect(label()).toBe("c");
    expect(afterRight?.placed.right).toBeLessThan(viewport - 9);
    expect(afterRight?.placed.center).toBeCloseTo(afterRight?.center ?? 0, 0);
    expect(afterRight?.placed.bottom).toBeCloseTo((afterRight?.bar ?? 0) - 8, 0);
  });

  it("rests 8 px above c's bar on the first frame after a transform raises the bar while the popup is open", async () => {
    const { host } = restChart();
    await pointerTo(...slotPoint(host, 2));
    expect(label()).toBe("c");
    const before = barTop(host, 2);
    expect(placed().bottom).toBeCloseTo(before - 8, 0);
    const bar = drawnBars(host)[2];
    if (bar === undefined) throw new Error("no bar c");
    // The roof's watch sees the transform as new geometry and places the popup again before the
    // next frame, so the first frame that draws the raised bar draws the popup over it.
    const frames = recordFrames(
      () => ({ bar: barTop(host, 2), bottom: placed().bottom }),
      () => barTop(host, 2) < before - 1
    );
    // A consumer's transform raises the bar 60 px.
    bar.setAttribute("transform", "translate(0 -60)");
    const first = (await frames).at(-1);
    expect(first?.bar).toBeCloseTo(before - 60, 0);
    expect(first?.bottom, "the first frame with the raised bar").toBeCloseTo((first?.bar ?? 0) - 8, 0);
  });
});

describe.each([
  ["at 1280 px", 1280],
  ["at 320 px", 320],
])("a pointer sweep %s", (_, width) => {
  afterEach(async ({ task }) => {
    await saveFailure(task);
    await page.viewport(414, 896);
  });

  it.each([
    ["above the bars", (box: DOMRect) => box.top + box.height * 0.04],
    ["3 px under the plot top, where the tallest columns end", (box: DOMRect) => box.top + 3],
    ["across the bars", (box: DOMRect) => box.top + box.height * 0.6],
  ])("names the slot under the pointer %s at every step", async (__, depth) => {
    // The popup sits off the pointer's path, so a sweep never names an older slot. The oracle is
    // the slot under the pointer, by x alone.
    await page.viewport(width, 720);
    const { host } = renderThemed(
      <div style={{ padding: "24px", width: "100%", boxSizing: "border-box" }}>
        <LocaleProvider locale="en-US">
          <Chart.Root
            data={["a", "b", "c", "d", "e", "f", "g", "h"].map((name, index) => ({
              name,
              v: 2 + (index % 3),
            }))}
            config={{ v: { label: "V", color: "chart-1" } }}
            xKey="name"
            aria-label="Sweep">
            <Chart.Bar dataKey="v" />
            <Chart.Tooltip />
          </Chart.Root>
        </LocaleProvider>
      </div>
    );
    const box = surfaceBox(host);
    const slots = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const seen: (string | null)[] = [];
    const bars = drawnBars(host);
    for (const [index] of slots.entries()) {
      await pointerTo(box.left + (box.width * (index + 0.5)) / slots.length, depth(box));
      seen.push(label());
      // The popup sits on its column's edge and never covers the column it reads.
      const own = bars[index]?.getBoundingClientRect() ?? new DOMRect();
      const shown = popup()?.getBoundingClientRect() ?? new DOMRect();
      const covers =
        shown.left < own.right &&
        own.left < shown.right &&
        shown.top < own.bottom - 0.5 &&
        own.top + 0.5 < shown.bottom;
      expect(covers, `${slots[index] ?? ""} at ${JSON.stringify(shown)} over ${JSON.stringify(own)}`).toBe(
        false
      );
    }
    expect(seen).toEqual(slots);
  });
});

// A closing tooltip keeps all its content. Units under test: every public part that can sit in a
// tooltip, with its dataKey left off where the part allows: TooltipLabel, TooltipItems with its
// default rows, Swatch, SeriesLabel, SeriesIcon, TooltipValue, TooltipShare, and where the family
// has them ActiveValue and TooltipTotal, and the center parts, Center, CenterValue, CenterName,
// CenterShare, CenterLabel and CenterMax, in custom tooltips over Chart, ClockChart, RadarChart,
// RadialChart and PieChart, and ScatterChart's own TooltipLabel and TooltipValue. Oracle: a
// closing tooltip keeps its place, width, lane and content until the popup has closed, so the popup's
// text, each swatch's series and each icon read on every frame from Escape until the popup has gone
// are the ones it showed open. Where the family has series, a non-default one has focus, and
// ActiveValue's fallback reading differs from the active one, so a reader that drops the held point
// shows on the first frame.
describe("a shut tooltip lets go of its point", () => {
  /** Two series in one stack, each with an icon, so every series part has something to show. */
  const SERIES = {
    heating: { label: "Oppvarming", color: "chart-1", stack: "use", icon: <svg data-icon="heating" /> },
    water: { label: "Varmtvann", color: "chart-2", stack: "use", icon: <svg data-icon="water" /> },
  } satisfies ChartConfig;

  /** The tooltip popup, portaled out of the host. */
  function popupNode(): HTMLElement | null {
    // The popup is aria-hidden and portaled, read by its slot.
    return document.querySelector<HTMLElement>('[data-slot="chart-tooltip"]');
  }

  /** What the popup shows: its text, each swatch's series and each icon. */
  function fingerprint(node: HTMLElement): string {
    // Swatches and icons are aria-hidden decoration, read by their slots.
    const swatches = [...node.querySelectorAll('[data-slot="chart-swatch"]')].map((swatch) =>
      swatch.getAttribute("data-series")
    );
    const icons = [...node.querySelectorAll('[data-slot="chart-series-icon"]')].map(
      (icon) => icon.querySelector("[data-icon]")?.getAttribute("data-icon") ?? null
    );
    return JSON.stringify({ text: node.textContent, swatches, icons });
  }

  /**
   * Open the tooltip by keyboard with the given keys, check what it shows, press Escape and read the
   * popup on every frame until it has gone.
   */
  async function closeAndRead(keys: string, expectOpen: (node: HTMLElement) => void) {
    await userEvent.tab();
    if (keys !== "") await userEvent.keyboard(keys);
    await expect.poll(() => Number(getComputedStyle(popupNode() ?? document.body).opacity)).toBe(1);
    await nextFrames(4);
    const open = popupNode();
    if (open === null) throw new Error("no popup");
    expectOpen(open);
    const shown = fingerprint(open);
    const recorded = recordFrames(
      () => ({
        print: fingerprint(open),
        shown: visible(open),
        closing: visible(open) && !open.hasAttribute("data-open"),
      }),
      () => !visible(open)
    );
    await userEvent.keyboard("{Escape}");
    const frames = await recorded;
    expect(visible(open)).toBe(false);
    expect(frames.some(({ closing }) => closing)).toBe(true);
    return {
      shown,
      changed: frames.filter((frame) => frame.shown && frame.print !== shown).map(({ print }) => print),
    };
  }

  function Locale({ children }: { readonly children: ReactElement }): ReactElement {
    return (
      <LocaleProvider locale="nb-NO" timeZone="Europe/Oslo">
        <div style={{ width: 640, padding: 160 }}>{children}</div>
      </LocaleProvider>
    );
  }

  /** Prints whether the enclosing chart has a point, as a custom tooltip child reads it. */
  function PointProbe(): ReactElement {
    const point = useChartPoint();
    return <span data-point-probe="">{point === null ? "none" : "point"}</span>;
  }

  it("so useChartPoint() in a custom child reads null once the popup has closed", async () => {
    renderThemed(
      <Locale>
        <Chart.Root
          data={["k0", "k1", "k2"].map((name, index) => ({ name, heating: index + 1, water: index }))}
          config={SERIES}
          xKey="name"
          aria-label="Forbruk">
          <Chart.Bar dataKey="heating" />
          <Chart.Tooltip>
            <PointProbe />
          </Chart.Tooltip>
        </Chart.Root>
      </Locale>
    );
    // The popup is aria-hidden and stays mounted once open, so the probe is read by its attribute.
    const probe = () => document.querySelector("[data-point-probe]")?.textContent;
    const { changed } = await closeAndRead("{ArrowRight}", () => {
      expect(probe()).toBe("point");
    });
    // The fade keeps the point it showed; the shut popup holds none.
    expect(changed).toEqual([]);
    await expect.poll(probe).toBe("none");
  });
});

// Unit under test: the `--surface` the frosted popup states. Oracle: #553's rule that a translucent
// fill keeps the surface beneath it, here the surface of the element the popup portals into.
// Branded light paints its page in a tint and its popover white, so the two read apart.
describe("the frosted tooltip", () => {
  restoreDocumentThemeAroundEach();

  it("keeps the surface beneath its translucent fill", async () => {
    renderIn(
      fkasBranded,
      "light",
      <div style={{ width: 400 }}>
        <Chart.Root
          data={[
            { name: "a", v: 1 },
            { name: "b", v: 2 },
          ]}
          config={{ v: { label: "V", color: "chart-1" } }}
          xKey="name"
          defaultActiveX="b"
          aria-label="Frosted">
          <Chart.Bar dataKey="v" />
          <Chart.Tooltip variant="frosted" />
        </Chart.Root>
      </div>
    );
    // The popup opens once the plot's first in-view report lands.
    await expect.poll(popup).not.toBeNull();
    await settle();
    const open = openPopup();
    const beneath = open.parentElement;
    if (beneath === null) throw new Error("expected the popup's portal container");
    expect(srgb(surfaceAt(beneath))).not.toEqual(srgb(cssVarColor(open, "--popover")));
    expect(srgb(surfaceAt(open))).toEqual(srgb(surfaceAt(beneath)));
  });
});

describe("the tooltip in a frame that navigates", () => {
  it("unmounts without an error after the frame that showed a chart with a default item navigates to another origin", async () => {
    const navigate = navigableFrame();
    const first = await navigate(SAME_ORIGIN);
    // The frame's document takes the page's stylesheets, so the plot has the box the chart lays out.
    await adoptPageStyles(first);
    const chart = frameRoot(first);
    // The plot sits below the frame's fold, so the default item's popup stays shut while the chart
    // watches whether the plot comes into view. The scope is the frame's, so the popup would portal
    // into the frame's document.
    const popupMounted = await framesThroughReport(
      () => first.document.querySelector('[data-slot="chart-tooltip"]') !== null,
      () => {
        chart.render(
          <ThemeScope theme={fkasPrivate} style={{ width: 280, paddingTop: 1000 }}>
            <LocaleProvider locale="en-US">
              <Chart.Root
                data={[
                  { name: "a", v: 1 },
                  { name: "b", v: 2 },
                ]}
                config={{ v: { label: "V", color: "chart-1" } }}
                xKey="name"
                defaultActiveX="b"
                aria-label="Framed">
                <Chart.Bar dataKey="v" />
                <Chart.Tooltip />
              </Chart.Root>
            </LocaleProvider>
          </ThemeScope>
        );
        const plot = first.document.querySelector('[role="listbox"]');
        if (plot === null) throw new Error("expected the plot in the frame");
        const box = plot.getBoundingClientRect();
        expect(box.width * box.height, "the plot's area").toBeGreaterThan(0);
        expect(box.top, "the plot's top, against the frame's height").toBeGreaterThanOrEqual(
          first.innerHeight
        );
        return plot;
      }
    );
    // The Root writes the active source on data-active, "default" for the default slot.
    expect(first.document.querySelector('[data-slot="chart"]')?.getAttribute("data-active")).toBe("default");
    expect(popupMounted, "frames with the popup mounted, through the plot's in-view report").not.toContain(
      true
    );
    // As the document leaves its frame, a resize requests the frame that observes the plot again.
    // The leaving document never runs that frame, so the watch still holds its id at the unmount.
    const requestAnimationFrame = vi.spyOn(first, "requestAnimationFrame");
    first.addEventListener(
      "pagehide",
      () => {
        requestAnimationFrame.mockClear();
        first.dispatchEvent(new Event("resize"));
      },
      { once: true }
    );
    await navigate(CROSS_ORIGIN);
    expect(requestAnimationFrame, "frames the resize requested").toHaveBeenCalledOnce();
    chart.unmount();
    expect(chart.uncaught, "errors thrown by the chart's cleanup").toEqual([]);
  });

  it("cancels a glide still running when the glider stops watching after the frame that showed the popup navigates to another origin", async () => {
    // Base UI 1.9.0's positioner runs cleanup of its own that throws after a cross-origin
    // navigation, so the glider runs on a positioner of the test's own, which only the glider's
    // cleanup touches.
    const navigate = navigableFrame();
    const first = await navigate(SAME_ORIGIN);
    const positioner = first.document.createElement("div");
    positioner.style.setProperty("--_glide", "1000ms");
    positioner.style.transform = "translate(0px, 0px)";
    first.document.body.append(positioner);
    const glider = createTooltipGlider(positioner, null);
    glider.arm(() => ({ kind: "straight" }));
    // Observers hear a mutation in the order they were created, so this one, created after the
    // glider's, hears the write once the glider has started the glide.
    const heard = new Promise<void>((resolve) => {
      new MutationObserver((_, observer) => {
        observer.disconnect();
        resolve();
      }).observe(positioner, { attributes: true, attributeFilter: ["style"] });
    });
    // The next place written after an arming glides there.
    positioner.style.transform = "translate(100px, 0px)";
    await heard;
    const [glide, ...others] = positioner.getAnimations();
    if (glide === undefined || others.length > 0) throw new Error("expected the positioner's glide");
    // Paused before anything renders, the glide stays unfinished however long the navigation takes.
    glide.pause();
    await navigate(CROSS_ORIGIN);
    expect(() => glider.dispose(), "the glider's dispose").not.toThrow();
    expect(glide.playState, "the glide after the dispose").toBe("idle");
  });
});
