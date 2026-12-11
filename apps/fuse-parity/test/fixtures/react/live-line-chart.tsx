import type { ReactElement } from "react";

import { LiveLineChart } from "@elmeragroup/fuse/chart";
import "@elmeragroup/fuse/chart.css";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import {
  LIVE_LABEL,
  LIVE_READINGS,
  LIVE_VALUE_LABEL,
  LIVE_WINDOW_MS,
  LIVE_ZONE,
} from "../effect/live-line-chart";
import type { LiveLineChartFixtureOptions } from "../effect/live-line-chart";
import { renderIn } from "../render-in";

// React Fuse drawing the LiveLineChart of `../effect/live-line-chart.ts`.

function LiveLineChartBody({ state }: LiveLineChartFixtureOptions): ReactElement {
  switch (state) {
    case "readouts":
      return (
        <>
          <LiveLineChart.Line />
          <LiveLineChart.Crosshair />
          <LiveLineChart.Tooltip />
          <LiveLineChart.Table />
        </>
      );
    case "decor":
      return (
        <>
          <LiveLineChart.Background variant="grid" />
          <LiveLineChart.Line />
          <LiveLineChart.Headline />
          <LiveLineChart.Takeaway>Prices rise toward evening.</LiveLineChart.Takeaway>
        </>
      );
    case "empty":
      return (
        <>
          <LiveLineChart.Line />
          <LiveLineChart.LiveDot variant="default" />
          <LiveLineChart.Badge />
        </>
      );
    default:
      return (
        <>
          <LiveLineChart.Grid />
          <LiveLineChart.YAxis />
          <LiveLineChart.XAxis />
          <LiveLineChart.Area curve="linear" />
          <LiveLineChart.Line curve="linear" />
          <LiveLineChart.LiveDot variant="default" />
          <LiveLineChart.Badge />
        </>
      );
  }
}

function LiveLineChartOracle({ state }: LiveLineChartFixtureOptions): ReactElement {
  return (
    <LocaleProvider locale="en-US">
      <div style={{ width: 320 }}>
        <LiveLineChart.Root
          aria-label={LIVE_LABEL}
          data={state === "empty" ? [] : LIVE_READINGS}
          label={LIVE_VALUE_LABEL}
          windowMs={LIVE_WINDOW_MS}
          timeZone={LIVE_ZONE}
          paused
          style={{ "--chart-plot-height": "160px" }}>
          <LiveLineChartBody state={state} />
        </LiveLineChart.Root>
      </div>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's LiveLineChart, as `mountLiveLineChart` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderLiveLineChartOracle = (
  options: LiveLineChartFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<LiveLineChartOracle {...options} />, theme);
