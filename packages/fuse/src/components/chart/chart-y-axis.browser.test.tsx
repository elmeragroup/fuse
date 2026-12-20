// A YAxis whose own format prints coarser steps than its series. Units under test: Chart.Root,
// Chart.Panel and Chart.YAxis. Oracles: whole øre written by hand, from one whole step past the
// neighbours of a flat −0.5 øre, and, for an axis no coarser than its series, the same chart drawn
// with no axis format, whose domain no axis moves.
import { describe, expect, it } from "vitest";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { bars } from "../../../test/chart/marks";
import { renderThemed } from "../../../test/themed-browser-render";
import { LocaleProvider } from "../../intl/locale-context";
import { Chart } from "./chart-namespace";
import type { ValueFormat } from "./chart-types";
import "./chart.css";

/** A price in øre with one fraction digit, the unit-price preset's own. */
const ORE = { preset: "unit-price", currency: "NOK", minor: true, vat: "included" } as const;
/** The same price in whole øre. */
const WHOLE_ORE = { ...ORE, maximumFractionDigits: 0 } as const;
const FLAT = Array.from({ length: 4 }, (_, index) => ({ name: `R${String(index)}`, price: -0.5 }));
/** The labels print the unit after a no-break space. */
const ore = (value: string) => `${value}\u00a0øre/kWh`;
const WHOLE_LABELS = ["−2", "−1", "0", "1"].map(ore);

const labelsOf = (host: HTMLElement) =>
  [...host.querySelectorAll('[data-slot="chart-y-tick"]')].map((tick) => tick.textContent);

describe("Chart.YAxis coarser than its series", () => {
  it("leaves whole øre either side of a flat −0.5 øre line in Root's layout", async () => {
    const { host } = renderThemed(
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 400 }}>
          <Chart.Root
            data={FLAT}
            config={{ price: { label: "Pris", color: "chart-1", format: ORE } }}
            xKey="name"
            yBaseline="none"
            aria-label="Pris">
            <Chart.Grid />
            <Chart.YAxis format={WHOLE_ORE} />
            <Chart.Line dataKey="price" />
          </Chart.Root>
        </div>
      </LocaleProvider>
    );
    await expect.poll(() => labelsOf(host)).toEqual(WHOLE_LABELS);
    expect(host.querySelectorAll('[data-slot="chart-grid-line"]')).toHaveLength(WHOLE_LABELS.length);
  });

  it("leaves whole øre either side of a flat −0.5 øre line in a Panel", async () => {
    const { host } = renderThemed(
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 400 }}>
          <Chart.Root
            data={FLAT}
            config={{ price: { label: "Pris", color: "chart-1", format: ORE } }}
            xKey="name"
            aria-label="Pris">
            <Chart.Panel series={["price"]} yBaseline="none">
              <Chart.YAxis format={WHOLE_ORE} />
              <Chart.Line dataKey="price" />
            </Chart.Panel>
          </Chart.Root>
        </div>
      </LocaleProvider>
    );
    await expect.poll(() => labelsOf(host)).toEqual(WHOLE_LABELS);
  });

  it("keeps the ticks and bars of an axis no coarser than its series", async () => {
    const rows = [0.42, 0.47, 0.44].map((price, index) => ({ name: `R${String(index)}`, price }));
    const chart = (format: ValueFormat | undefined) => (
      <LocaleProvider locale="nb-NO">
        <div style={{ width: 400 }}>
          <Chart.Root
            data={rows}
            config={{ price: { label: "Pris", color: "chart-1", format: ORE } }}
            xKey="name"
            aria-label="Pris">
            <Chart.YAxis format={format} />
            <Chart.Bar dataKey="price" />
          </Chart.Root>
        </div>
      </LocaleProvider>
    );
    const plain = renderThemed(chart(undefined));
    const finer = renderThemed(chart({ ...ORE, maximumFractionDigits: 2 }));
    await expect.poll(() => bars(finer.host)).toHaveLength(rows.length);
    await expect.poll(() => bars(plain.host)).toHaveLength(rows.length);
    expect(labelsOf(plain.host)).toEqual(["0", "0,1", "0,2", "0,3", "0,4", "0,5"].map(ore));
    expect(labelsOf(finer.host)).toHaveLength(6);
    const heights = (host: HTMLElement) => bars(host).map((bar) => bar.getBoundingClientRect().height);
    expect(heights(finer.host)).toEqual(heights(plain.host));
  });
});
