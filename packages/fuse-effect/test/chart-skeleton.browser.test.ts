// The chart Skeletons in Chromium. Unit under test: their default name, which each draws through a
// locale reader of its own. Oracle: the dictionary's Bokmål loading name, "Laster diagram", once
// per Skeleton.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { expect, it } from "vitest";
import { page } from "vitest/browser";

import "../dist/chart.css";
import "../dist/styles.css";
import "../dist/themes.css";
import {
  ChartSkeleton,
  ClockChartSkeleton,
  PieChartSkeleton,
  RadarChartSkeleton,
  RadialChartSkeleton,
  ScatterChartSkeleton,
} from "../src/chart";
import { LocaleProvider } from "../src/locale-provider";
import { mountEffect } from "./mount";

/** One of each family's Skeleton side by side, in Bokmål, as a dashboard loads its charts. */
const Dashboard = Html.component({
  name: "Dashboard",
  props: Schema.Struct({}),
  model: Schema.Struct({}),
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => ({}),
  update: {},
  view: (h) =>
    LocaleProvider(h, {
      props: { locale: "nb-NO" },
      view: () =>
        h.div.children(
          ChartSkeleton(h),
          PieChartSkeleton(h),
          RadialChartSkeleton(h),
          RadarChartSkeleton(h),
          ClockChartSkeleton(h),
          ScatterChartSkeleton(h)
        ),
    }),
});

it("names each family's Skeleton in the provider's language when they sit side by side", async () => {
  mountEffect((container, key) => BrowserHost.mount(Dashboard, {}, container, { key }));
  await expect.poll(() => page.getByLabelText("Laster diagram").elements().length).toBe(6);
});
