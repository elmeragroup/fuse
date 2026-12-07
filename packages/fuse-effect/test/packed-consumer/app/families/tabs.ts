import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Tabs } from "@elmeragroup/fuse-effect/tabs";

import type { PageFamily } from "../family";

const PERIODS = ["Day", "Week"] as const;

const TabsMessage = UiSchema.TaggedEnum({ PickedPeriod: { value: Schema.String } });

/** "Usage period" tabs, Day and Week, whose active tab lives in the model. */
const UsagePeriod = Html.component({
  name: "PackedTabs",
  model: Schema.Struct({ period: Schema.String }),
  message: TabsMessage,
}).make({
  init: () => ({ period: "Day" }),
  update: { PickedPeriod: ($, { value }) => $.evolve({ period: value }) },
  view: (h, model) =>
    Tabs(h, {
      props: { value: model.period, tabs: PERIODS.map((value) => ({ value })) },
      onEmit: { Selected: ({ value }) => TabsMessage.PickedPeriod({ value }) },
      view: (tabs) =>
        tabs.root(h.div).children(
          tabs
            .list(h.div.attr("aria-label", "Usage period"))
            .children(PERIODS.map((value) => tabs.tab({ element: h.button, value }).children(value))),
          PERIODS.map((value) => tabs.panel({ element: h.div, value })?.children(`${value} usage`))
        ),
    }),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => UsagePeriod(h, {}) };
