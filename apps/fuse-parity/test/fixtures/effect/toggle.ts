// Fuse's Toggle for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Toggle } from "@elmeragroup/fuse-effect/toggle";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const ToggleFixtureProps = Schema.Struct({
  pressed: Schema.Boolean,
  disabled: Schema.Boolean,
  variant: Schema.Literals(["default", "outline"]),
});

/** The toggle fixture's props. */
export type ToggleFixtureOptions = typeof ToggleFixtureProps.Type;

/** An enabled, unpressed default toggle. */
export const TOGGLE_DEFAULTS: ToggleFixtureOptions = { pressed: false, disabled: false, variant: "default" };

const ToggleMessage = UiSchema.TaggedEnum({ Toggled: { pressed: Schema.Boolean } });

/** A Fuse toggle named "Bold", whose value lives in the model. */
const ToggleFixture = Html.component({
  name: "ToggleFixture",
  props: ToggleFixtureProps,
  model: Schema.Struct({ pressed: Schema.Boolean }),
  message: ToggleMessage,
}).make({
  init: ({ props }) => ({ pressed: props.pressed }),
  update: { Toggled: ($, { pressed }) => $.evolve({ pressed }) },
  view: (h, model) =>
    Toggle(h, {
      props: { pressed: model.pressed, disabled: h.props.disabled },
      onToggle: ({ pressed }) => ToggleMessage.Toggled({ pressed }),
      variant: h.props.variant,
    }).children("Bold"),
});

/**
 * Mounts a Fuse toggle.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the toggle before the test ends.
 */
export const mountToggle = (options: ToggleFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(ToggleFixture, options, container, { key }), parent);
