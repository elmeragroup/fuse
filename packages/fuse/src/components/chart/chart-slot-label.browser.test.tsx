import { flushSync } from "react-dom";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { transitionStarts } from "../../../test/chart/marks";
import { DAY_AND_MONTH, DayChart, parts, settle, shownText, slotLabel } from "../../../test/chart/slot-label";
import { renderThemed } from "../../../test/themed-browser-render";
import { LocaleProvider } from "../../intl/locale-context";
import { Chart } from "./chart-namespace";
import "./chart.css";

/** Focus the plot and step to day `index`. */
async function stepTo(host: HTMLElement, index: number): Promise<void> {
  host.querySelector("button")?.focus();
  await userEvent.keyboard("{Tab}{Home}");
  for (let step = 0; step < index; step += 1) await userEvent.keyboard("{ArrowRight}");
  settle();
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

  it("hides and shows the ticks a compact label's new width covers at once on a key step", async () => {
    // Above 60 days the pill prints one label. Long weekdays and months change its width on nearly
    // every step, so some steps cover or leave a month tick by the width change alone.
    const LONG = { weekday: "long", day: "numeric", month: "long" } as const;
    // Oracle: the browser's own boxes. A compact pill is its one part, so a tick is covered when the
    // part's box overlaps the tick's; ticks within a pixel of an edge are left out as too close to call.
    const { host } = renderThemed(<DayChart count={90} slotFormat={LONG} />);
    await stepTo(host, 0);
    const ticks = [...host.querySelectorAll<HTMLElement>('[data-slot="chart-x-tick"]')];
    const pill = (): DOMRect => {
      const part = parts(host)[0];
      if (part === undefined) throw new Error("no pill");
      return part.getBoundingClientRect();
    };
    /** Each tick's coverage by a pill `width` wide around `center`, null within a pixel of an edge. */
    const overlaps = (center: number, width: number): (boolean | null)[] =>
      ticks.map((tick) => {
        const box = tick.getBoundingClientRect();
        const gap = Math.min(box.right - (center - width / 2), center + width / 2 - box.left);
        return Math.abs(gap) < 1 ? null : gap > 0;
      });
    const faded: string[] = [];
    const wrong: number[] = [];
    let resized = 0;
    let before = pill();
    for (let step = 1; step < 90; step += 1) {
      const started = await transitionStarts(host, () => userEvent.keyboard("{ArrowRight}"));
      faded.push(...started.filter((name) => name.startsWith("chart-x-tick")));
      const after = pill();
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
