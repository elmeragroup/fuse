// Fuse's ListDetail for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { ListDetail } from "@elmeragroup/fuse-effect/list-detail";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const ListDetailFixtureProps = Schema.Struct({
  /** The width of the root's parent, which the breakpoint measures. */
  width: Schema.Finite,
  /** Whether the detail Sheet starts open. */
  open: Schema.Boolean,
});

/** The list-detail fixture's props. */
export type ListDetailFixtureOptions = typeof ListDetailFixtureProps.Type;

/** Wide enough for the default `4xl` split, 56rem at a 16px rem. */
export const LIST_DETAIL_SPLIT: ListDetailFixtureOptions = { width: 960, open: false };

/** Below the split, with the detail open in the Sheet. */
export const LIST_DETAIL_OVERLAY: ListDetailFixtureOptions = { width: 640, open: true };

/** The orders both renderers list. */
export const LIST_DETAIL_ORDERS = ["Order 4012", "Order 4013"] as const;

const ListDetailMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean } });

/** A list of two orders beside the first order's detail, its title, a line and a Sheet close. */
const ListDetailFixture = Html.component({
  name: "ListDetailFixture",
  props: ListDetailFixtureProps,
  model: Schema.Struct({ open: Schema.Boolean }),
  message: ListDetailMessage,
}).make({
  init: ({ props }) => ({ open: props.open }),
  update: { Requested: ($, { open }) => $.evolve({ open: () => open }) },
  view: (h, model) =>
    h.div.attr("style", `width: ${String(h.props.width)}px; height: 320px; display: flex`).children(
      ListDetail(h, {
        props: { open: model.open },
        locale: "en-US",
        onEmit: {
          RequestedOpen: () => ListDetailMessage.Requested({ open: true }),
          RequestedClose: () => ListDetailMessage.Requested({ open: false }),
        },
        view: (parts) =>
          parts.root(h.div.class("flex-1")).children(
            parts.list(h.div).children(
              LIST_DETAIL_ORDERS.map((order) =>
                h.button
                  .key(order)
                  .attr("type", "button")
                  .on("click", ListDetailMessage.Requested({ open: true }))
                  .children(order)
              )
            ),
            parts.detail({ "aria-label": "Order details" }, (detail) => [
              detail.title(h.h2).children("Henrik Aasen"),
              h.p.children("Contract starts 1 March."),
              detail.close(h.button)?.children("Close details"),
            ])
          ),
      })
    ),
});

/**
 * Mounts a Fuse list-detail.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountListDetail = (options: ListDetailFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(ListDetailFixture, options, container, { key }), parent);
