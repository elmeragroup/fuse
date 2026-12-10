import type { ReactElement } from "react";

import { ClockChart } from "@elmeragroup/fuse/chart";
import "@elmeragroup/fuse/chart.css";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import {
  CLOCK_ACTIVE,
  CLOCK_CONFIG,
  CLOCK_LABEL,
  CLOCK_NOW,
  CLOCK_ROWS,
  CLOCK_ZONE,
} from "../effect/clock-chart";
import type { ClockChartFixtureOptions } from "../effect/clock-chart";
import { renderIn } from "../render-in";

// React Fuse drawing the ClockChart of `../effect/clock-chart.ts`.

function ClockChartBody({ state }: ClockChartFixtureOptions): ReactElement {
  switch (state) {
    case "readouts":
      return (
        <>
          <ClockChart.Column dataKey="home" />
          <ClockChart.Column dataKey="cabin" />
          <ClockChart.Now />
          <ClockChart.Center />
          <ClockChart.Legend />
          <ClockChart.Table />
        </>
      );
    case "tooltip":
      return (
        <>
          <ClockChart.Grid />
          <ClockChart.Column dataKey="home" />
          <ClockChart.Column dataKey="cabin" />
          <ClockChart.Scrubber />
          <ClockChart.Tooltip />
        </>
      );
    default:
      return (
        <>
          <ClockChart.Grid />
          <ClockChart.AngleAxis />
          <ClockChart.RadiusAxis />
          <ClockChart.Area dataKey="cabin" />
          <ClockChart.Line dataKey="home" />
          <ClockChart.Dots dataKey="home" variant="ring" />
          <ClockChart.Marker dataKey="home" at="max">
            <ClockChart.ValueLabel />
          </ClockChart.Marker>
        </>
      );
  }
}

function ClockChartOracle({ state }: ClockChartFixtureOptions): ReactElement {
  return (
    <LocaleProvider locale="en-US">
      <div style={{ width: 320 }}>
        <ClockChart.Root
          aria-label={CLOCK_LABEL}
          data={CLOCK_ROWS}
          config={CLOCK_CONFIG}
          xKey="start"
          cycle="day"
          interval="hour"
          now={CLOCK_NOW}
          timeZone={CLOCK_ZONE}
          defaultActiveX={state === "tooltip" ? CLOCK_ACTIVE : undefined}
          data-intro="none">
          <ClockChartBody state={state} />
        </ClockChart.Root>
      </div>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's ClockChart, as `mountClockChart` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderClockChartOracle = (options: ClockChartFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<ClockChartOracle {...options} />, theme);
