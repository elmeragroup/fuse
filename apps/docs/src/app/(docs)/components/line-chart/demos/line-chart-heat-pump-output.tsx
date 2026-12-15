"use client";

import { LineChart } from "@elmeragroup/fuse/chart";
import type { ChartConfig } from "@elmeragroup/fuse/chart";

// An air-to-water heat pump's heating output at the outdoor temperatures it is rated at, which lie
// unevenly apart. A dot marks each rated temperature.
const data = [
  { outdoor: -15, output: 4.1 },
  { outdoor: -7, output: 5.2 },
  { outdoor: 2, output: 6.3 },
  { outdoor: 7, output: 7.8 },
  { outdoor: 12, output: 8.6 },
];

const config = {
  output: {
    label: "Heating output",
    color: "chart-1",
    format: { preset: "power", unit: "kW", maximumFractionDigits: 1 },
  },
} as const satisfies ChartConfig;

export function LineChartHeatPumpOutput() {
  return (
    <LineChart.Root
      data={data}
      config={config}
      xKey="outdoor"
      xScale="linear"
      xFormat={{ style: "unit", unit: "celsius" }}
      xLabel="Outdoor temperature"
      aria-label="Heat pump output by outdoor temperature">
      <LineChart.Grid orientation="both" />
      <LineChart.YAxis />
      <LineChart.XAxis label="Outdoor temperature" />
      <LineChart.Line dataKey="output" />
      <LineChart.Dots dataKey="output" />
      <LineChart.Crosshair />
      <LineChart.ActiveDot dataKey="output" />
      <LineChart.Tooltip />
      <LineChart.Table />
    </LineChart.Root>
  );
}
