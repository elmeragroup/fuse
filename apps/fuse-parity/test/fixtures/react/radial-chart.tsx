import type { ReactElement } from "react";

import { RadialChart } from "@elmeragroup/fuse/chart";
import "@elmeragroup/fuse/chart.css";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { RADIAL_CONFIG, RADIAL_LABEL, RADIAL_ROWS } from "../effect/radial-chart";
import type { RadialChartFixtureOptions } from "../effect/radial-chart";
import { renderIn } from "../render-in";

// React Fuse drawing the RadialChart of `../effect/radial-chart.ts`.

function RadialChartBody({ state }: RadialChartFixtureOptions): ReactElement {
  switch (state) {
    case "dotted":
      return <RadialChart.Bar variant="dotted" />;
    case "tooltip":
      return (
        <>
          <RadialChart.Bar />
          <RadialChart.Tooltip />
        </>
      );
    case "decor":
      return (
        <>
          <RadialChart.Background variant="grid" />
          <RadialChart.Glow dataKey="heating" />
          <RadialChart.Bar />
        </>
      );
    case "readouts":
      return (
        <>
          <RadialChart.Bar />
          <RadialChart.Center>
            <RadialChart.CenterValue />
            <RadialChart.CenterMax />
          </RadialChart.Center>
          <RadialChart.Legend />
          <RadialChart.Table />
        </>
      );
    default:
      return (
        <>
          <RadialChart.Track />
          <RadialChart.Bar />
        </>
      );
  }
}

function RadialChartOracle({ state }: RadialChartFixtureOptions): ReactElement {
  if (state === "skeleton")
    return (
      <LocaleProvider locale="en-US">
        <div style={{ width: 320 }}>
          <RadialChart.Skeleton />
        </div>
      </LocaleProvider>
    );
  return (
    <LocaleProvider locale="en-US">
      <div style={{ width: 320 }}>
        <RadialChart.Root
          aria-label={RADIAL_LABEL}
          data={RADIAL_ROWS}
          config={RADIAL_CONFIG}
          nameKey="budget"
          valueKey="kwh"
          maxKey="limit"
          defaultActiveKey={state === "tooltip" ? "water" : undefined}
          data-intro="none">
          <RadialChartBody state={state} />
        </RadialChart.Root>
      </div>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's RadialChart, as `mountRadialChart` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderRadialChartOracle = (
  options: RadialChartFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<RadialChartOracle {...options} />, theme);
