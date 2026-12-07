// The anchored popups: Popover, Tooltip and PopoverInfoButton.
// Parity, looks and the other parity suites mount these fixtures from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Popover } from "@elmeragroup/fuse-effect/popover";
import { PopoverInfoButton } from "@elmeragroup/fuse-effect/popover-info-button";
import { Tooltip } from "@elmeragroup/fuse-effect/tooltip";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const PopoverMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean } });

const PopoverFixtureProps = Schema.Struct({ showArrow: Schema.Boolean });

/** A Fuse popover named "Dimensions" with a description, opened from a trigger named "Details". */
const PopoverFixture = Html.component({
  name: "PopoverFixture",
  props: PopoverFixtureProps,
  model: Schema.Struct({ open: Schema.Boolean }),
  message: PopoverMessage,
}).make({
  init: () => ({ open: false }),
  update: { Requested: ($, { open }) => $.evolve({ open }) },
  view: (h, model) =>
    Popover(h, {
      props: { open: model.open },
      onEmit: {
        RequestedOpen: () => PopoverMessage.Requested({ open: true }),
        RequestedClose: () => PopoverMessage.Requested({ open: false }),
        Settled: () => undefined,
      },
      view: (popover) =>
        h.div.children(
          popover.trigger({ element: h.button }).children("Details"),
          popover.content(
            { showArrow: h.props.showArrow },
            popover
              .header(h.div)
              .children(
                popover.title(h.h2).children("Dimensions"),
                popover.description(h.p).children("Set the dimensions for the layer.")
              )
          )
        ),
    }),
});

/** The popover fixture's props. */
export type PopoverFixtureOptions = typeof PopoverFixtureProps.Type;

/**
 * Mounts a closed Fuse popover with a trigger named "Details".
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountPopover = (options: PopoverFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(PopoverFixture, options, container, { key }), parent);

/**
 * A Fuse tooltip, open from the start, that reads "Add to library" over a trigger named "Hint". The
 * trigger sits 48px down, so the popup has room on its default top side.
 */
const TooltipFixture = Html.component({
  name: "TooltipFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Tooltip(h, {
      props: { open: true },
      onEmit: { RequestedOpen: () => undefined, RequestedClose: () => undefined },
      view: (tooltip) =>
        h.div
          .attr("style", "padding-top: 48px")
          .children(tooltip.trigger(h.button).children("Hint"), tooltip.content({}, "Add to library")),
    }),
});

/**
 * Mounts an open Fuse tooltip over a trigger named "Hint".
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountTooltip = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(TooltipFixture, {}, container, { key }), parent);

/** The explainer both PopoverInfoButton fixtures show. */
export const INFO_EXPLAINER = "Grid rent is the fee for using the electricity grid.";

const InfoMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean } });

/**
 * A Fuse PopoverInfoButton named by its en-US default, "More information", whose open state lives
 * in the model, at the start of a 48px-tall row so its popup has room on its right.
 */
const PopoverInfoButtonFixture = Html.component({
  name: "PopoverInfoButtonFixture",
  model: Schema.Struct({ open: Schema.Boolean }),
  message: InfoMessage,
}).make({
  init: () => ({ open: false }),
  update: { Requested: ($, { open }) => $.evolve({ open }) },
  view: (h, model) =>
    h.div.attr("style", "padding-top: 48px").children(
      PopoverInfoButton(h, {
        props: { open: model.open },
        onEmit: {
          RequestedOpen: () => InfoMessage.Requested({ open: true }),
          RequestedClose: () => InfoMessage.Requested({ open: false }),
          Settled: () => undefined,
        },
        view: () => INFO_EXPLAINER,
      })
    ),
});

/**
 * Mounts a closed Fuse PopoverInfoButton named "More information".
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountPopoverInfoButton = (parent?: Element) =>
  mountEffect(
    (container, key) => BrowserHost.mount(PopoverInfoButtonFixture, {}, container, { key }),
    parent
  );
