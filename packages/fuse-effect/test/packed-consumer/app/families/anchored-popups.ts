import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Popover } from "@elmeragroup/fuse-effect/popover";
import { PopoverInfoButton } from "@elmeragroup/fuse-effect/popover-info-button";
import { Tooltip, TooltipProvider } from "@elmeragroup/fuse-effect/tooltip";

import type { PageFamily } from "../family";

const AnchoredPopupsMessage = UiSchema.TaggedEnum({
  RequestedFilters: { open: Schema.Boolean },
  RequestedCopyTip: { open: Schema.Boolean },
  RequestedRentInfo: { open: Schema.Boolean },
});

/** A Popover, a Tooltip and a PopoverInfoButton, each under its own clipping ancestor. */
const AnchoredPopups = Html.component({
  name: "PackedAnchoredPopups",
  model: Schema.Struct({ filters: Schema.Boolean, copyTip: Schema.Boolean, rentInfo: Schema.Boolean }),
  message: AnchoredPopupsMessage,
}).make({
  init: () => ({ filters: false, copyTip: false, rentInfo: false }),
  update: {
    RequestedFilters: ($, { open }) => $.evolve({ filters: open }),
    RequestedCopyTip: ($, { open }) => $.evolve({ copyTip: open }),
    RequestedRentInfo: ($, { open }) => $.evolve({ rentInfo: open }),
  },
  view: (h, model) =>
    h.div.children(
      // A transformed, clipping ancestor for the popover, which opens below its trigger, past the
      // ancestor's end.
      h.div
        .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 30px")
        .children(
          Popover(h, {
            key: "filters",
            props: { open: model.filters },
            onEmit: {
              RequestedOpen: () => AnchoredPopupsMessage.RequestedFilters({ open: true }),
              RequestedClose: () => AnchoredPopupsMessage.RequestedFilters({ open: false }),
              Settled: () => undefined,
            },
            view: (popover) =>
              h.div.children(
                popover.trigger({ element: h.button }).children("Filters"),
                popover.content(
                  { showArrow: true },
                  popover.header(h.div).children(popover.title(h.h2).children("Filter orders")),
                  h.input.attr("aria-label", "Customer")
                )
              ),
          })
        ),
      // A second one for the tooltip, which opens above its trigger, past the ancestor's start. Its
      // provider's delay, 0 by default, opens it on the hover.
      h.div
        .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 30px")
        .children(
          TooltipProvider(h, {
            props: {},
            view: () =>
              Tooltip(h, {
                key: "copy",
                props: { open: model.copyTip },
                onEmit: {
                  RequestedOpen: () => AnchoredPopupsMessage.RequestedCopyTip({ open: true }),
                  RequestedClose: () => AnchoredPopupsMessage.RequestedCopyTip({ open: false }),
                },
                view: (tooltip) =>
                  h.div.children(
                    tooltip.trigger(h.button).children("Copy link"),
                    tooltip.content({}, "Copies the order's link")
                  ),
              }),
          })
        ),
      // A third one for the info button, whose popover opens on its right, past the ancestor's end.
      // It takes its name from the page's nb-NO LocaleProvider.
      h.div
        .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 30px")
        .children(
          PopoverInfoButton(h, {
            key: "rent",
            props: { open: model.rentInfo },
            onEmit: {
              RequestedOpen: () => AnchoredPopupsMessage.RequestedRentInfo({ open: true }),
              RequestedClose: () => AnchoredPopupsMessage.RequestedRentInfo({ open: false }),
              Settled: () => undefined,
            },
            view: () => "Grid rent is the fee for using the electricity grid.",
          })
        )
    ),
});

/** The part after the dialogs. */
export const family: PageFamily = { order: 50, view: (h) => AnchoredPopups(h, {}) };
