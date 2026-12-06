// Fuse's Collapsible for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Collapsible } from "@elmeragroup/fuse-effect/collapsible";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const CollapsibleFixtureProps = Schema.Struct({ open: Schema.Boolean, disabled: Schema.Boolean });

/** The collapsible fixture's props. */
export type CollapsibleFixtureOptions = typeof CollapsibleFixtureProps.Type;

/** A closed, enabled collapsible. */
export const COLLAPSIBLE_DEFAULTS: CollapsibleFixtureOptions = { open: false, disabled: false };

const CollapsibleMessage = UiSchema.TaggedEnum({ Toggled: { open: Schema.Boolean } });

/** A Fuse collapsible, "Show details" over "Delivery window", whose open state lives in the model. */
const CollapsibleFixture = Html.component({
  name: "CollapsibleFixture",
  props: CollapsibleFixtureProps,
  model: Schema.Struct({ open: Schema.Boolean }),
  message: CollapsibleMessage,
}).make({
  init: ({ props }) => ({ open: props.open }),
  update: { Toggled: ($, { open }) => $.evolve({ open }) },
  view: (h, model) =>
    Collapsible(h, {
      props: { open: model.open, disabled: h.props.disabled },
      onEmit: { Toggled: ({ open }) => CollapsibleMessage.Toggled({ open }), Settled: () => undefined },
      view: (collapsible) =>
        collapsible
          .root(h.div)
          .children(
            collapsible.trigger(h.button).children("Show details"),
            collapsible.panel(h.div)?.children("Delivery window")
          ),
    }),
});

/**
 * Mounts a Fuse collapsible.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the collapsible before the test ends.
 */
export const mountCollapsible = (options: CollapsibleFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(CollapsibleFixture, options, container, { key }), parent);
