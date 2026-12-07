// Fuse's Tabs for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Tabs } from "@elmeragroup/fuse-effect/tabs";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** The fixture's tabs, in the order the list shows them. */
export const TABS_SECTIONS = ["Account", "Password", "Billing"] as const;

const TabsFixtureProps = Schema.Struct({
  value: Schema.Literals(TABS_SECTIONS),
  orientation: Schema.Literals(["horizontal", "vertical"]),
  variant: Schema.Literals(["default", "line"]),
  disabled: Schema.optional(Schema.Literals(TABS_SECTIONS)),
});

/** The tabs fixture's props. */
export type TabsFixtureOptions = typeof TabsFixtureProps.Type;

/** Horizontal default tabs on Account. */
export const TABS_DEFAULTS: TabsFixtureOptions = {
  value: "Account",
  orientation: "horizontal",
  variant: "default",
};

const TabsMessage = UiSchema.TaggedEnum({ Selected: { value: Schema.String } });

/** Fuse tabs whose active tab lives in the model, each with a panel. */
const TabsFixture = Html.component({
  name: "TabsFixture",
  props: TabsFixtureProps,
  model: Schema.Struct({ value: Schema.String }),
  message: TabsMessage,
}).make({
  init: ({ props }) => ({ value: props.value }),
  update: { Selected: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    Tabs(h, {
      props: {
        value: model.value,
        tabs: TABS_SECTIONS.map((value) => ({ value, disabled: value === h.props.disabled })),
        orientation: h.props.orientation,
      },
      variant: h.props.variant,
      onEmit: { Selected: ({ value }) => TabsMessage.Selected({ value }) },
      view: (tabs) =>
        tabs.root(h.div).children(
          tabs
            .list(h.div)
            .children(TABS_SECTIONS.map((value) => tabs.tab({ element: h.button, value }).children(value))),
          TABS_SECTIONS.map((value) => tabs.panel({ element: h.div, value })?.children(`${value} panel`))
        ),
    }),
});

/**
 * Mounts Fuse tabs.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the tabs before the test ends.
 */
export const mountTabs = (options: TabsFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(TabsFixture, options, container, { key }), parent);
