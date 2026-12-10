import type { ReactElement } from "react";

import { PieChart } from "@elmeragroup/fuse/chart";
import "@elmeragroup/fuse/chart.css";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { PIE_CONFIG, PIE_FORMAT, PIE_LABEL, pieRows } from "../effect/pie-chart";
import type { PieChartFixtureOptions } from "../effect/pie-chart";
import { renderIn } from "../render-in";

// React Fuse drawing the PieChart of `../effect/pie-chart.ts`.

function PieChartBody({ state }: PieChartFixtureOptions): ReactElement {
  switch (state) {
    case "legend":
      return (
        <>
          <PieChart.Pie />
          <PieChart.Legend />
          <PieChart.LegendToggleGroup />
        </>
      );
    case "fold":
      return (
        <>
          <PieChart.Pie cornerRadius={4} />
          <PieChart.Legend />
        </>
      );
    case "table":
      return (
        <>
          <PieChart.Pie />
          <PieChart.Table />
        </>
      );
    case "tooltip":
      return (
        <>
          <PieChart.Pie />
          <PieChart.Tooltip />
        </>
      );
    case "decor":
      return (
        <>
          <PieChart.Background />
          <PieChart.Glow dataKey="a" />
          <PieChart.Pie />
          <PieChart.Labels position="outside" />
        </>
      );
    default:
      return (
        <>
          <PieChart.Pie />
          <PieChart.Center>
            <PieChart.CenterValue />
            <PieChart.CenterShare />
            <PieChart.CenterName>Total</PieChart.CenterName>
          </PieChart.Center>
        </>
      );
  }
}

function PieChartOracle({ state }: PieChartFixtureOptions): ReactElement {
  if (state === "skeleton")
    return (
      <LocaleProvider locale="en-US">
        <div style={{ width: 320 }}>
          <PieChart.Skeleton innerRadius={0.62} />
        </div>
      </LocaleProvider>
    );
  return (
    <LocaleProvider locale="en-US">
      <div style={{ width: 320 }}>
        <PieChart.Root
          aria-label={PIE_LABEL}
          data={pieRows(state)}
          config={PIE_CONFIG}
          nameKey="part"
          valueKey="kr"
          valueFormat={PIE_FORMAT}
          innerRadius={0.62}
          defaultActiveKey={state === "tooltip" ? "b" : undefined}
          data-intro="none">
          <PieChartBody state={state} />
        </PieChart.Root>
      </div>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's PieChart, as `mountPieChart` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderPieChartOracle = (options: PieChartFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<PieChartOracle {...options} />, theme);
