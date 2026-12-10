import type { ReactElement } from "react";

import { ScatterChart } from "@elmeragroup/fuse/chart";
import "@elmeragroup/fuse/chart.css";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { SCATTER_CONFIG, SCATTER_LABEL, SCATTER_ROWS } from "../effect/scatter-chart";
import type { ScatterChartFixtureOptions } from "../effect/scatter-chart";
import { renderIn } from "../render-in";

// React Fuse drawing the ScatterChart of `../effect/scatter-chart.ts`.

function ScatterChartBody({ state }: ScatterChartFixtureOptions): ReactElement {
  switch (state) {
    case "guides":
      return (
        <>
          <ScatterChart.Grid />
          <ScatterChart.XAxis label="°C" />
          <ScatterChart.YAxis />
          <ScatterChart.ReferenceLine y={90_000} label="Target {value}" />
          <ScatterChart.ReferenceLine x={0} variant="dashed" />
          <ScatterChart.Points dataKey="now" />
        </>
      );
    case "readouts":
      return (
        <>
          <ScatterChart.Points dataKey="now" />
          <ScatterChart.Legend />
          <ScatterChart.Table />
        </>
      );
    case "decor":
      return (
        <>
          <ScatterChart.Background variant="grid" />
          <ScatterChart.Points dataKey="now" />
          <ScatterChart.Headline />
          <ScatterChart.Takeaway>Colder weeks use more.</ScatterChart.Takeaway>
        </>
      );
    case "empty":
      return (
        <>
          <ScatterChart.Points dataKey="now" />
          <ScatterChart.Empty />
        </>
      );
    default:
      return (
        <>
          <ScatterChart.Points dataKey="now" size="lg" />
          <ScatterChart.Points dataKey="last" size="sm" variant="quiet" />
          <ScatterChart.Line dataKey="normal" curve="monotone" variant="dashed" />
          <ScatterChart.ActiveDot />
        </>
      );
  }
}

function ScatterChartOracle({ state }: ScatterChartFixtureOptions): ReactElement {
  if (state === "skeleton")
    return (
      <LocaleProvider locale="en-US">
        <div style={{ width: 320 }}>
          <ScatterChart.Skeleton />
        </div>
      </LocaleProvider>
    );
  return (
    <LocaleProvider locale="en-US">
      <div style={{ width: 320 }}>
        <ScatterChart.Root
          aria-label={SCATTER_LABEL}
          data={state === "empty" ? [] : SCATTER_ROWS}
          config={SCATTER_CONFIG}
          xKey="t"
          yKey="kwh"
          seriesKey="s"
          xLabel="Temperature"
          yLabel="Use"
          data-intro="none"
          style={{ "--chart-plot-height": "160px" }}>
          <ScatterChartBody state={state} />
        </ScatterChart.Root>
      </div>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's ScatterChart, as `mountScatterChart` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderScatterChartOracle = (
  options: ScatterChartFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<ScatterChartOracle {...options} />, theme);
