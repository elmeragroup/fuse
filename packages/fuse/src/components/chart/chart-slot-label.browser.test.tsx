import type { ReactNode } from "react";

import interUrl from "@fontsource/inter/files/inter-latin-400-normal.woff2?url";
import { flushSync } from "react-dom";
import { renderToString } from "react-dom/server";
import { describe, expect, it, onTestFinished } from "vitest";
import { userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { nextTaskAfterFrame, pollFrames } from "../../../test/animation-frames";
import { pressOnOption, surfaceBox, transitionStarts } from "../../../test/chart/marks";
import {
  DAY_AND_MONTH,
  DayChart,
  intl,
  parts,
  settle,
  shownText,
  slotLabel,
} from "../../../test/chart/slot-label";
import { holdRequest } from "../../../test/request-hold";
import { renderThemed } from "../../../test/themed-browser-render";
import { LocaleProvider } from "../../intl/locale-context";
import { DirectionProvider } from "../../theme";
import { Chart } from "./chart-namespace";
import "./chart.css";

/** Focus the plot and step to day `index`. */
async function stepTo(host: HTMLElement, index: number): Promise<void> {
  host.querySelector("button")?.focus();
  await userEvent.keyboard("{Tab}{Home}");
  for (let step = 0; step < index; step += 1) await userEvent.keyboard("{ArrowRight}");
  settle();
}

/** The compact pill's box. */
function pillBox(host: HTMLElement): DOMRect {
  const part = parts(host)[0];
  if (part === undefined) throw new Error("no pill");
  return part.getBoundingClientRect();
}

/** Whether a pill at box `pill` covers a tick at box `tick`, or null within a pixel of an edge. */
function covers(pill: DOMRect, tick: DOMRect): boolean | null {
  const gap = Math.min(tick.right - pill.left, pill.right - tick.left);
  return Math.abs(gap) < 1 ? null : gap > 0;
}

/**
 * Requires the x ticks that a pill at box `from` and one at box `to` cover differently, by the
 * browser's own boxes, to show the coverage at `to` and to fade there. A tick too close to call for
 * either box is left out.
 */
async function expectFades(
  host: HTMLElement,
  fades: Set<EventTarget | null>,
  from: DOMRect,
  to: DOMRect
): Promise<void> {
  const flipped = [...host.querySelectorAll<HTMLElement>('[data-slot="chart-x-tick"]')].filter((tick) => {
    const box = tick.getBoundingClientRect();
    const before = covers(from, box);
    const after = covers(to, box);
    return box.width > 0 && before !== null && after !== null && before !== after;
  });
  expect(flipped.length).toBeGreaterThan(0);
  await pollFrames(
    () => flipped.map((tick) => tick.hasAttribute("data-covered")),
    flipped.map((tick) => covers(to, tick.getBoundingClientRect()))
  );
  await pollFrames(() => flipped.filter((tick) => !fades.has(tick)), []);
}

/** The bundled Inter regular face's URL, with `family` in its query, so each family loads its own. */
function interHref(family: string): string {
  const url = new URL(interUrl, location.href);
  url.searchParams.set("family", family);
  return url.href;
}

/**
 * Adds the bundled Inter regular face to the page as `family` until the test finishes. Every runner
 * then prints a label in it at the same width.
 *
 * @param family - The family name.
 * @param sizeAdjust - The face's size, as a percentage of the font size.
 * @returns The face, not yet loaded.
 */
function addInter(family: string, sizeAdjust = "100%"): FontFace {
  // TypeScript's DOM types lack `sizeAdjust`, which Chromium and WebKit read.
  const descriptors: FontFaceDescriptors & { readonly sizeAdjust: string } = { display: "swap", sizeAdjust };
  const face = new FontFace(family, `url(${interHref(family)})`, descriptors);
  document.fonts.add(face);
  onTestFinished(() => {
    document.fonts.delete(face);
  });
  return face;
}

/** Collects every element whose opacity transition starts in `host` from now on. */
function opacityFades(host: HTMLElement): Set<EventTarget | null> {
  const fades = new Set<EventTarget | null>();
  const listen = (event: TransitionEvent): void => {
    if (event.propertyName === "opacity") fades.add(event.target);
  };
  host.addEventListener("transitionrun", listen, true);
  onTestFinished(() => {
    host.removeEventListener("transitionrun", listen, true);
  });
  return fades;
}

describe("Chart.SlotLabel", () => {
  it("renders nothing on the server", () => {
    const html = renderToString(<DayChart count={20} />);
    expect(html).toContain('data-slot="chart-crosshair"');
    expect(html).not.toContain("chart-slot-label");
  });

  it("shows the right value of every part when labels have different numbers of parts", async () => {
    // "North" has one part and the other two have three, so two stacks hold an empty value.
    const names = ["North", "North East", "North West", "South"];
    const { host } = renderThemed(
      <LocaleProvider locale="nb-NO">
        <button type="button">før</button>
        <div style={{ width: 640 }}>
          <Chart.Root
            data={names.map((name, index) => ({ name, v: index + 1 }))}
            config={{ v: { label: "V", color: "chart-1" } }}
            xKey="name"
            data-intro="none"
            aria-label="Regioner">
            <Chart.XAxis />
            <Chart.Bar dataKey="v" />
            <Chart.Crosshair>
              <Chart.SlotLabel />
            </Chart.Crosshair>
          </Chart.Root>
        </div>
      </LocaleProvider>
    );
    await stepTo(host, 0);
    const seen = [shownText(host)];
    for (let step = 1; step < names.length; step += 1) {
      await userEvent.keyboard("{ArrowRight}");
      settle();
      seen.push(shownText(host));
    }
    expect(seen).toEqual(names);
  });

  const MONTHS = ["Jan 2026 (foreløpig)", "May 2026 (foreløpig)", "Jul 2026 (foreløpig)"];
  it.each([
    {
      name: "a label wider than the plot",
      width: 160,
      names: MONTHS,
      expected: { start: true, inFigure: true },
    },
    {
      name: "a label that fits beside a wider one",
      width: 320,
      names: ["North West", "North East", "North", "East", "West", "South"],
      expected: { inFigure: true, whole: true, inPlot: true },
    },
    {
      name: "a label wider than the plot beside an end-side value axis",
      width: 320,
      names: MONTHS,
      yAxis: "end",
      expected: { start: true, inFigure: true, whole: true, pastPlot: true },
    },
    {
      name: "a label wider than the plot beside a right-to-left value axis",
      width: 320,
      names: MONTHS,
      yAxis: "start",
      dir: "rtl",
      expected: { start: true, inFigure: true, whole: true, pastPlot: true },
    },
    {
      name: "a left-to-right chart inside a right-to-left page",
      width: 320,
      names: MONTHS,
      yAxis: "start",
      dir: "rtl",
      chartDir: "ltr",
      expected: { start: true, inFigure: true, pastPlot: false },
    },
  ] as const)(
    "keeps the pill inside the chart on the last slot with $name",
    async ({ width, names, expected, ...layout }) => {
      // Unit under test: the pill on the last slot of a chart whose root font is 32px. Its box
      // spans the widest label, which the paint clips to the active one, and each part's box spans
      // its widest value. Oracle: the browser's boxes and scroll sizes.
      // The chart sits in a scroller that stands for the page, and neither may scroll sideways. The
      // pill as painted is its box less the clip, cut by every ancestor that clips. It stays inside
      // the figure. A label that fits the plot shows whole inside it. A label wider than the plot
      // starts at the plot's left edge. Beside a value axis right of the plot, whose millions make
      // its column wide, that label shows whole past the plot's right edge. A left-to-right chart
      // inside a right-to-left page has its axis on the left, so the label stops at the plot.
      const dir = "dir" in layout ? layout.dir : "ltr";
      const chartDir = "chartDir" in layout ? layout.chartDir : dir;
      const yAxis = "yAxis" in layout ? layout.yAxis : null;
      onTestFinished(() => {
        document.documentElement.style.removeProperty("font-size");
      });
      document.documentElement.style.fontSize = "32px";
      const { host } = renderThemed(
        <LocaleProvider locale="nb-NO">
          <DirectionProvider direction={chartDir}>
            <button type="button">før</button>
            <div data-testid="page" dir={dir} style={{ width, overflowX: "auto" }}>
              <div dir={chartDir}>
                <Chart.Root
                  data={names.map((name, index) => ({ name, v: (index + 1) * 1_000_000 }))}
                  config={{ v: { label: "V", color: "chart-1" } }}
                  xKey="name"
                  data-intro="none"
                  aria-label="Pill">
                  {yAxis === null ? null : <Chart.YAxis side={yAxis} />}
                  <Chart.XAxis />
                  <Chart.Bar dataKey="v" />
                  <Chart.Crosshair>
                    <Chart.SlotLabel />
                  </Chart.Crosshair>
                </Chart.Root>
              </div>
            </div>
          </DirectionProvider>
        </LocaleProvider>
      );
      await stepTo(host, names.length - 1);
      expect(shownText(host)).toBe(names.at(-1));
      const scroller = host.querySelector<HTMLElement>('[data-testid="page"]');
      const figure = host.querySelector("figure");
      const plot = host.querySelector('[data-slot="chart-plot"]')?.getBoundingClientRect();
      const pill = slotLabel(host).querySelector<HTMLElement>('[data-part="pill"]');
      if (scroller === null || figure === null || plot === undefined || pill === null)
        throw new Error("no chart");
      expect(scroller.scrollWidth).toBe(scroller.clientWidth);
      expect(figure.scrollWidth).toBe(figure.clientWidth);
      // The widest label's clip reads back as `inset(0px round 9999px)`, with no side inset.
      const clip = /^inset\(0px(?: (?<x>[\d.]+)px)? round /u.exec(pill.style.clipPath);
      if (clip === null) throw new Error(`no inset clip: ${pill.style.clipPath}`);
      const inset = Number.parseFloat(clip.groups?.x ?? "0");
      const box = pill.getBoundingClientRect();
      const whole = { left: box.left + inset, right: box.right - inset };
      const painted = { ...whole };
      for (let node = pill.parentElement; node !== null && node !== figure; node = node.parentElement) {
        if (getComputedStyle(node).overflowX === "visible") continue;
        const edges = node.getBoundingClientRect();
        painted.left = Math.max(painted.left, edges.left);
        painted.right = Math.min(painted.right, edges.right);
      }
      const frame = figure.getBoundingClientRect();
      // The inset reads back at four decimals, so edges a hundredth of a pixel apart meet.
      const reaches = (edge: number, limit: number): boolean => edge <= limit + 0.01;
      expect({
        start: reaches(whole.left, plot.left) && reaches(plot.left, whole.left),
        inFigure: reaches(frame.left, painted.left) && reaches(painted.right, frame.right),
        whole: reaches(whole.right, painted.right),
        inPlot: reaches(plot.left, whole.left) && reaches(whole.right, plot.right),
        pastPlot: !reaches(painted.right, plot.right),
      }).toMatchObject(expected);
    }
  );

  it("hides and shows the ticks a compact label's new width covers at once on a key step", async () => {
    // Above 60 days the pill prints one label. Long weekdays and months change its width on nearly
    // every step, so some steps cover or leave a month tick by the width change alone.
    const LONG = { weekday: "long", day: "numeric", month: "long" } as const;
    // Oracle: the browser's own boxes. A compact pill is its one part, so a tick is covered when the
    // part's box overlaps the tick's; ticks within a pixel of an edge are left out as too close to call.
    const { host } = renderThemed(<DayChart count={90} slotFormat={LONG} />);
    await stepTo(host, 0);
    const ticks = [...host.querySelectorAll<HTMLElement>('[data-slot="chart-x-tick"]')];
    /** Each tick's coverage by a pill `width` wide around `center`. */
    const overlaps = (center: number, width: number): (boolean | null)[] =>
      ticks.map((tick) => covers(new DOMRect(center - width / 2, 0, width, 0), tick.getBoundingClientRect()));
    const faded: string[] = [];
    const wrong: number[] = [];
    let resized = 0;
    let before = pillBox(host);
    for (let step = 1; step < 90; step += 1) {
      const started = await transitionStarts(host, () => userEvent.keyboard("{ArrowRight}"));
      faded.push(...started.filter((name) => name.startsWith("chart-x-tick")));
      const after = pillBox(host);
      const center = after.left + after.width / 2;
      const expected = overlaps(center, after.width);
      const marked = ticks.map((tick) => tick.hasAttribute("data-covered"));
      if (expected.some((covered, index) => covered !== null && covered !== marked[index])) wrong.push(step);
      // A step whose new width alone covers or leaves a tick, against the old width at the same place.
      const old = overlaps(center, before.width);
      if (
        expected.some((covered, index) => covered !== null && old[index] !== null && covered !== old[index])
      )
        resized += 1;
      before = after;
    }
    expect(wrong).toEqual([]);
    expect(resized).toBeGreaterThan(0);
    expect(faded).toEqual([]);
  });

  it.each(["after the step's frame", "in the step's task"] as const)(
    "fades the ticks when new data resizes a compact pill %s, after a key step that kept its width",
    async (order) => {
      // Unit under test: a compact pill whose last key step kept its width, then a data update that
      // replaces its label, either after the step's frame or in the step's own task, before that
      // frame's resize report. Oracle: the browser's boxes of the pill before and after the update,
      // against the ticks. The pill sits at the plot's left edge on both slots, so only its width
      // changes. A tick that the width alone covers or leaves must fade, as #1000 requires of a data
      // update under keyboard focus. The pill prints in Inter with tabular figures, so "3. oktober"
      // and "4. oktober" print at the same width, and at 40px its right edge moves from about 205px
      // to about 275px, across the 2027 tick's left edge at about 249px.
      const LONG = { day: "numeric", month: "long" } as const;
      const family = "Fuse Slot Label Data Roll";
      await addInter(family).load();
      const chart = (from: number): ReactNode => (
        <DayChart
          count={90}
          from={from}
          slotFormat={LONG}
          slotStyle={{ fontFamily: `"${family}"`, fontSize: "40px", fontVariantNumeric: "tabular-nums" }}
        />
      );
      const { host, rerender } = renderThemed(chart(13));
      await stepTo(host, 0);
      // The pill's first width report has run, so it reads the width the step keeps.
      await nextTaskAfterFrame();
      expect(shownText(host)).toBe(intl(13, LONG));
      const first = pillBox(host).width;
      // The window rolls past 4 October, so the active slot falls to its first day, 26 November.
      const roll = () => {
        const stepped = { text: shownText(host), box: pillBox(host), fades: opacityFades(host) };
        rerender(chart(67));
        return stepped;
      };
      pressOnOption("ArrowRight");
      if (order === "after the step's frame") await nextTaskAfterFrame();
      const stepped = roll();
      expect(stepped.text).toBe(intl(14, LONG));
      expect(stepped.box.width).toBe(first);
      await nextTaskAfterFrame();
      expect(shownText(host)).toBe(intl(67, LONG));
      const after = pillBox(host);
      expect(after.left).toBe(stepped.box.left);
      await expectFades(host, stepped.fades, stepped.box, after);
    }
  );

  it("fades the ticks when a pointer step moves a compact pill before its key step's resize", async () => {
    // Unit under test: a compact pill whose key step writes a narrower label, then a pointer step to a
    // slot with the same label in the same task, before that frame's resize report. Oracle: the
    // browser's boxes of the pill before the key step and after the resize, against the ticks. The
    // pill sits at the plot's left edge on all three slots, so only its width changes, and it changes
    // at the resize. A pointer step glides, so a tick that the width alone covers or leaves must fade.
    // At 60px Inter, "september" ends at about 316px and "oktober" at about 230px, across the
    // November tick's left edge at about 294px.
    const MONTH = { month: "long" } as const;
    const family = "Fuse Slot Label Pointer";
    await addInter(family).load();
    const { host } = renderThemed(
      <DayChart count={90} slotFormat={MONTH} slotStyle={{ fontFamily: `"${family}"`, fontSize: "60px" }} />
    );
    await stepTo(host, 10);
    // The pill's first width report has run, so it reads the width of 30 September's label.
    await nextTaskAfterFrame();
    expect(shownText(host)).toBe(intl(10, MONTH));
    const before = pillBox(host);
    const fades = opacityFades(host);
    pressOnOption("ArrowRight");
    expect(shownText(host)).toBe(intl(11, MONTH));
    const surface = surfaceBox(host);
    host.querySelector('[role="listbox"]')?.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        pointerType: "mouse",
        clientX: surface.left + (surface.width * 13.5) / 90,
        clientY: surface.top + surface.height / 2,
      })
    );
    await nextTaskAfterFrame();
    expect(shownText(host)).toBe(intl(13, MONTH));
    const after = pillBox(host);
    expect(after.left).toBe(before.left);
    await expectFades(host, fades, before, after);
  });

  it("fades the ticks when a loaded web font resizes a compact pill, after a key step that kept its width", async () => {
    // Unit under test: a compact pill whose last key step kept its width, then a web font for its
    // text that finishes loading. Oracle: the browser's boxes of the pill before and after the load,
    // against the ticks, which keep their own font. The pill keeps its center, so only its width
    // changes. A tick that the width alone covers or leaves must fade, as a load is no step.
    const SHORT_MONTH = { day: "numeric", month: "short" } as const;
    const fallback = "Fuse Slot Label Fallback";
    const family = "Fuse Slot Label Font";
    await document.fonts.ready;
    await addInter(fallback).load();
    const release = await holdRequest(interHref(family));
    const face = addInter(family, "200%");
    void face.load();
    const { host } = renderThemed(
      <DayChart
        count={90}
        format={{ day: "numeric" }}
        slotFormat={SHORT_MONTH}
        slotStyle={{
          fontFamily: `"${family}", "${fallback}"`,
          fontSize: "28px",
          fontVariantNumeric: "tabular-nums",
        }}
      />
    );
    // The fallback, Inter at its own size with tabular figures, prints "17. okt." and "18. okt." at
    // the same width. At 28px, the font that loads at twice that size moves the pill's right edge
    // from about 260px to about 310px, past the 1 November tick's left edge at about 298px.
    await stepTo(host, 27);
    // The pill's first width report has run, so it reads the width the step keeps.
    await nextTaskAfterFrame();
    expect(shownText(host)).toBe(intl(27, SHORT_MONTH));
    const first = pillBox(host).width;
    await userEvent.keyboard("{ArrowRight}");
    await nextTaskAfterFrame();
    expect(shownText(host)).toBe(intl(28, SHORT_MONTH));
    const before = pillBox(host);
    expect(before.width).toBe(first);
    expect(face.status).toBe("loading");
    const fades = opacityFades(host);
    await release();
    await face.loaded;
    await nextTaskAfterFrame();
    const after = pillBox(host);
    expect(after.width).not.toBe(before.width);
    expect(after.left + after.width / 2).toBeCloseTo(before.left + before.width / 2, 1);
    await expectFades(host, fades, before, after);
  });

  it("measures with the latest format when a deferred measurement runs after a format change", async () => {
    // Unit under test: a pill whose measurement was deferred by a scale(0) ancestor, then whose
    // format changed before the deferral ran. Oracle: the same chart mounted in the new format.
    // The day alone rolls in one part, and the day with its month in four, so a model of the old
    // format measures too few parts for the new one.
    const DAY = { day: "numeric" } as const;
    const written = (host: HTMLElement) => ({
      text: shownText(host),
      full: slotLabel(host).style.getPropertyValue("--_full"),
      clip: slotLabel(host).querySelector<HTMLElement>('[data-part="pill"]')?.style.clipPath,
      parts: parts(host).map((part) => part.style.translate),
    });
    const fresh = renderThemed(<DayChart count={20} slotFormat={DAY_AND_MONTH} />);
    await stepTo(fresh.host, 9);
    const oracle = written(fresh.host);
    fresh.unmount();
    const { host, rerender } = renderThemed(<DayChart count={20} slotFormat={DAY} scale={0} />);
    await stepTo(host, 8);
    // This step finds nothing measured and defers a measurement to the task after the next frame.
    await userEvent.keyboard("{ArrowRight}");
    flushSync(() => {
      rerender(<DayChart count={20} slotFormat={DAY_AND_MONTH} scale={0} />);
    });
    const scaled = host.querySelector<HTMLElement>('[style*="scale(0)"]');
    if (scaled === null) throw new Error("no scaled wrapper");
    scaled.style.transform = "none";
    await expect.poll(() => slotLabel(host).hasAttribute("data-shown")).toBe(true);
    settle();
    expect(written(host)).toEqual(oracle);
  });
});
