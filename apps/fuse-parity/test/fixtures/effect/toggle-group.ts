// Fuse's ToggleGroup for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { ToggleGroup } from "@elmeragroup/fuse-effect/toggle-group";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** The items every toggle group fixture draws, in order. */
export const TOGGLE_GROUP_ITEMS = ["Left", "Center", "Right"] as const;

const ToggleGroupFixtureProps = Schema.Struct({
  value: Schema.Array(Schema.String),
  spacing: Schema.Finite,
  variant: Schema.NullOr(Schema.Literals(["default", "outline"])),
  orientation: Schema.Literals(["horizontal", "vertical"]),
  multiple: Schema.Boolean,
});

/** The toggle group fixture's props. */
export type ToggleGroupFixtureOptions = typeof ToggleGroupFixtureProps.Type;

/** A horizontal single-choice group at the default spacing and look, with "Left" pressed. */
export const TOGGLE_GROUP_DEFAULTS: ToggleGroupFixtureOptions = {
  value: ["Left"],
  spacing: 2,
  variant: null,
  orientation: "horizontal",
  multiple: false,
};

const GroupMessage = UiSchema.TaggedEnum({ Toggled: { value: Schema.Array(Schema.String) } });

/** A Fuse toggle group named "Align", whose value lives in the model. */
const ToggleGroupFixture = Html.component({
  name: "ToggleGroupFixture",
  props: ToggleGroupFixtureProps,
  model: Schema.Struct({ value: Schema.Array(Schema.String) }),
  message: GroupMessage,
}).make({
  init: ({ props }) => ({ value: props.value }),
  update: { Toggled: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    ToggleGroup(h, {
      props: {
        value: model.value,
        items: TOGGLE_GROUP_ITEMS.map((value) => ({ value })),
        orientation: h.props.orientation,
        multiple: h.props.multiple,
      },
      onEmit: { Toggled: ({ value }) => GroupMessage.Toggled({ value }) },
      spacing: h.props.spacing,
      variant: h.props.variant ?? undefined,
      view: (group) =>
        group
          .root(h.div.attr("aria-label", "Align"))
          .children(
            TOGGLE_GROUP_ITEMS.map((value) => group.item({ element: h.button, value }).children(value))
          ),
    }),
});

/**
 * Mounts a Fuse toggle group.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the group before the test ends.
 */
export const mountToggleGroup = (options: ToggleGroupFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(ToggleGroupFixture, options, container, { key }), parent);
