// React's series config against core's. Unit under test: `ChartSeriesConfig` and `ChartConfig` in
// `components/chart/chart-types.ts`, which React declares in full for its API report. Oracle: core's
// `ChartSeriesConfig<Icon>` and `ChartConfig<Icon>` bound to a React element, which every core chart
// module reads, so a field that one declaration adds or retypes fails here.
import type { ReactElement } from "react";

import { expectTypeOf, test } from "vitest";

import type {
  ChartConfig as CoreChartConfig,
  ChartSeriesConfig as CoreChartSeriesConfig,
} from "@elmeragroup/fuse-core/components/chart/chart-types";

import type { ChartConfig, ChartSeriesConfig } from "../components/chart/chart-types";

test("React's series config is core's with a React element icon", () => {
  expectTypeOf<ChartSeriesConfig>().toEqualTypeOf<CoreChartSeriesConfig<ReactElement>>();
});

test("React's config is core's with a React element icon", () => {
  expectTypeOf<ChartConfig>().toEqualTypeOf<CoreChartConfig<ReactElement>>();
});
