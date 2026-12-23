// The legend toggles' target size, name and pressed cue, in Chromium. The
// target size expectations come from AGENTS.md's 24 px floor.
import { useState } from "react";

import { afterEach, describe, expect, it } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { S06Chart } from "../../../test/chart/bar-charts";
import { saveFailure } from "../../../test/failure-capture";
import { expectTargetBoxes } from "../../../test/target-size";
import { renderThemed, stampDensity } from "../../../test/themed-browser-render";
import { LocaleProvider } from "../../intl/locale-context";
import { DENSITIES } from "../../theme";
import { Chart } from "./chart-namespace";
import "./chart.css";
import { PieChart } from "./pie-chart-namespace";

afterEach(async ({ task }) => {
  await saveFailure(task);
  document.documentElement.removeAttribute("data-density");
});

function legend(side: "top" | "bottom" | "start" | "end" = "bottom") {
  return renderThemed(
    <S06Chart>
      <Chart.Bar dataKey="household" />
      <Chart.LegendToggleGroup side={side} />
    </S06Chart>
  );
}

describe("legend toggles", () => {
  it.each(DENSITIES)("hold the 24 px target floor at %s density", (density) => {
    stampDensity(density);
    legend();
    expectTargetBoxes(
      ["Husholdning", "Hytte"].map((name) => page.getByRole("button", { name }).element()),
      density
    );
  });

  it("names each toggle by its visible label and sits in a group named Serier", () => {
    legend();
    expect(page.getByRole("group", { name: "Serier" }).element()).toBeTruthy();
    expect(page.getByRole("button", { name: "Husholdning" }).element().textContent).toBe("Husholdning");
  });

  it("presses one toggle at a time, clears on a second press and announces each change", async () => {
    const { host } = legend();
    const status = host.querySelector('[role="status"]');
    await userEvent.click(page.getByRole("button", { name: "Hytte" }));
    expect(page.getByRole("button", { name: "Hytte" }).element().getAttribute("aria-pressed")).toBe("true");
    expect(status?.textContent).toBe("Hytte valgt");
    await userEvent.click(page.getByRole("button", { name: "Husholdning" }));
    expect(page.getByRole("button", { name: "Hytte" }).element().getAttribute("aria-pressed")).toBe("false");
    expect(status?.textContent).toBe("Husholdning valgt ");
    await userEvent.click(page.getByRole("button", { name: "Husholdning" }));
    expect(status?.textContent).toBe("Ingen serie valgt");
    // Root's data-selected attribute is its public paint contract.
    expect(host.querySelector('[data-slot="chart"]')?.hasAttribute("data-selected")).toBe(false);
  });

  // The column is the side legend's documented layout; the ToggleGroup recipe's row must not win it.
  it.each(["start", "end"] as const)("stack in one column beside the plot at the %s side", (side) => {
    legend(side);
    const [first, second] = ["Husholdning", "Hytte"].map((name) =>
      page.getByRole("button", { name }).element().getBoundingClientRect()
    );
    expect(second?.top).toBeGreaterThanOrEqual(first?.bottom ?? Number.POSITIVE_INFINITY);
  });

  // A side legend is a column, so Up and Down step it; a top or bottom one is a row, stepped by Left
  // and Right. Its data-orientation, which Base UI writes for its group, says which.
  it.each([
    ["start", "vertical", "{ArrowDown}", "{ArrowUp}"],
    ["end", "vertical", "{ArrowDown}", "{ArrowUp}"],
    ["top", "horizontal", "{ArrowRight}", "{ArrowLeft}"],
    ["bottom", "horizontal", "{ArrowRight}", "{ArrowLeft}"],
  ] as const)("steps a %s legend %s with %s and %s", async (side, orientation, next, previous) => {
    const { host } = legend(side);
    const group = host.querySelector('[data-slot="chart-legend-toggle-group"]');
    expect(group?.getAttribute("data-orientation")).toBe(orientation);
    const first = page.getByRole("button", { name: "Husholdning" });
    const second = page.getByRole("button", { name: "Hytte" });
    await expect.element(first).toBeVisible();
    first.element().focus();
    await userEvent.keyboard(next);
    await expect.element(second).toHaveFocus();
    await userEvent.keyboard(previous);
    await expect.element(first).toHaveFocus();
  });

  it("draws a 1 px outline on the pressed toggle, which survives forced colors", async () => {
    legend();
    const toggle = page.getByRole("button", { name: "Hytte" }).element();
    await userEvent.click(toggle);
    const style = getComputedStyle(toggle);
    expect(style.outlineStyle).toBe("solid");
    expect(style.outlineWidth).toBe("1px");
  });
});

describe("a highlighted series whose toggle changes", () => {
  const SERIES = {
    day: { label: "Dag", color: "chart-1" },
    night: { label: "Natt", color: "chart-2" },
  } as const;
  const { day, night } = SERIES;

  const cartesian = (toggles: boolean, config: Partial<typeof SERIES> = SERIES) => (
    <LocaleProvider locale="nb-NO">
      <Chart.Root
        data={[{ month: "jan", day: 2, night: 1 }]}
        config={config}
        xKey="month"
        aria-label="Forbruk">
        {toggles ? <Chart.LegendToggleGroup /> : null}
      </Chart.Root>
    </LocaleProvider>
  );
  const pie = (toggles: boolean) => (
    <LocaleProvider locale="nb-NO">
      <PieChart.Root
        data={[
          { part: "day", kwh: 2 },
          { part: "night", kwh: 1 },
        ]}
        config={SERIES}
        nameKey="part"
        valueKey="kwh"
        aria-label="Forbruk">
        {toggles ? <PieChart.LegendToggleGroup /> : null}
      </PieChart.Root>
    </LocaleProvider>
  );

  /** The highlighted series' index, which the chart's figure carries for every mark to dim by. */
  const highlighted = (host: HTMLElement) =>
    host.querySelector<HTMLElement>("figure")?.style.getPropertyValue("--chart-highlight");

  it.each([
    ["cartesian", cartesian],
    ["pie", pie],
  ])("ends the highlight when the hovered toggle leaves a %s chart", async (_family, chart) => {
    const { host, rerender } = renderThemed(chart(true));
    await userEvent.hover(page.getByRole("button", { name: "Natt" }));
    await expect.poll(() => highlighted(host)).toBe("1");
    rerender(chart(false));
    expect(highlighted(host)).toBe("");
  });

  it("follows the focused toggle's series to its new place in the config", () => {
    const { host, rerender } = renderThemed(cartesian(true));
    page.getByRole("button", { name: "Natt" }).element().focus();
    expect(highlighted(host)).toBe("1");
    rerender(cartesian(true, { night, day }));
    expect(highlighted(host)).toBe("0");
  });
});

describe("a LegendValue that falls back to now", () => {
  /** 1 to 10 October 2026 in Oslo, whose days start at 22:00 UTC the day before under summer time. */
  const DAYS = Array.from({ length: 10 }, (_, index) => ({
    day: new Date(Date.UTC(2026, 8, 30 + index, 22)),
    kwh: 101 + index,
  }));

  function valueAt(now: Date): string {
    const { host } = renderThemed(
      <LocaleProvider locale="nb-NO">
        <Chart.Root
          data={DAYS}
          config={{ kwh: { label: "Forbruk", color: "chart-1" } }}
          xKey="day"
          interval="day"
          timeZone="Europe/Oslo"
          xRange={[DAYS[0]?.day ?? new Date(0), DAYS[4]?.day ?? new Date(0)]}
          now={now}
          aria-label="Forbruk per dag">
          <Chart.Bar dataKey="kwh" />
          <Chart.Legend>
            <Chart.LegendItem>
              <Chart.LegendValue fallback="now" />
            </Chart.LegendItem>
          </Chart.Legend>
        </Chart.Root>
      </LocaleProvider>
    );
    // The value is plain text inside the legend item, with no role of its own.
    return host.querySelector('[data-slot="chart-legend-value"]')?.textContent ?? "";
  }

  it("prints the reading of the day that holds now inside the window", () => {
    // 3 October at noon in Oslo is the third day, whose reading is 103.
    expect(valueAt(new Date(Date.UTC(2026, 9, 3, 10)))).toContain("103");
  });

  it("prints nothing when now falls after the window", () => {
    // 8 October is in the data but outside the 1 to 5 October window.
    expect(valueAt(new Date(Date.UTC(2026, 9, 8, 10)))).toBe("");
  });
});

describe("a press on the plot", () => {
  const SERIES = {
    day: { label: "Dag", color: "chart-1" },
    night: { label: "Natt", color: "chart-2" },
  } as const;

  /** A chart that draws the selected series last, over the other. */
  function SelectedLast() {
    const [selected, setSelected] = useState<keyof typeof SERIES | null>(null);
    const { day, night } = SERIES;
    return (
      <LocaleProvider locale="nb-NO">
        <Chart.Root
          data={[{ month: "jan", day: 2, night: 1 }]}
          config={selected === "day" ? { night, day } : { day, night }}
          xKey="month"
          selectedKey={selected}
          onSelectedKeyChange={setSelected}
          aria-label="Forbruk">
          <Chart.LegendToggleGroup />
        </Chart.Root>
      </LocaleProvider>
    );
  }

  it("clears the series it selected when it comes again in place, after the selection changed the order", async () => {
    renderThemed(<SelectedLast />);
    const pressed = () =>
      page
        .getByRole("button", { pressed: true })
        .elements()
        .map((toggle) => toggle.textContent);
    // The top of the plot, where the day's 2 lies and the night's 1 does not.
    await userEvent.click(page.getByRole("listbox"), { position: { x: 100, y: 10 } });
    await expect.poll(pressed).toEqual(["Dag"]);
    // The mouse stays where it is, so no move picks again.
    await commands.pointerDown();
    await commands.pointerUp();
    await expect.poll(pressed).toEqual([]);
  });
});
