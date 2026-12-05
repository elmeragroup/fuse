import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { DropdownMenu } from "@elmeragroup/fuse-effect/dropdown-menu";
import { Select } from "@elmeragroup/fuse-effect/select";

import type { PageFamily } from "../family";

const MenusAndSelectMessage = UiSchema.TaggedEnum({
  RequestedOrderMenu: { open: Schema.Boolean },
  PickedOrderAction: { value: Schema.String },
  RequestedDelivery: { open: Schema.Boolean },
  PickedDelivery: { value: Schema.String },
});

/** A DropdownMenu and a Select, each under its own clipping ancestor, with the menu's last pick. */
const MenusAndSelect = Html.component({
  name: "PackedMenusAndSelect",
  model: Schema.Struct({
    orderMenu: Schema.Boolean,
    orderAction: Schema.String,
    delivery: Schema.Boolean,
    deliveryValue: Schema.String,
  }),
  message: MenusAndSelectMessage,
}).make({
  init: () => ({ orderMenu: false, orderAction: "", delivery: false, deliveryValue: "standard" }),
  update: {
    RequestedOrderMenu: ($, { open }) => $.evolve({ orderMenu: open }),
    PickedOrderAction: ($, { value }) => $.evolve({ orderAction: value }),
    RequestedDelivery: ($, { open }) => $.evolve({ delivery: open }),
    PickedDelivery: ($, { value }) => $.evolve({ deliveryValue: value }),
  },
  view: (h, model) =>
    h.div.children(
      // A transformed, clipping ancestor for the dropdown menu, which opens below its trigger, past
      // the ancestor's end.
      h.div
        .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 30px")
        .children(
          DropdownMenu(h, {
            key: "order-actions",
            props: {
              open: model.orderMenu,
              items: [
                { value: "duplicate", label: "Duplicate" },
                { value: "archive", label: "Archive" },
              ],
            },
            onEmit: {
              RequestedOpen: () => MenusAndSelectMessage.RequestedOrderMenu({ open: true }),
              RequestedClose: () => MenusAndSelectMessage.RequestedOrderMenu({ open: false }),
              Picked: ({ value }) => MenusAndSelectMessage.PickedOrderAction({ value }),
              Highlighted: () => undefined,
              RequestedQuery: () => undefined,
              Settled: () => undefined,
            },
            view: (menu) =>
              h.div.children(
                menu.trigger({ element: h.button }).children("Order actions"),
                menu.content(
                  {},
                  menu.item({ element: h.div, value: "duplicate" }).children("Duplicate"),
                  menu.item({ element: h.div, value: "archive", variant: "destructive" }).children("Archive")
                )
              ),
          })
        ),
      // A second one for the select, whose popup opens over its trigger, past the ancestor's ends.
      h.div
        .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 40px")
        .children(
          Select(h, {
            key: "delivery",
            props: {
              open: model.delivery,
              value: model.deliveryValue,
              name: "delivery",
              items: [
                { value: "pickup", label: "Pickup" },
                { value: "standard", label: "Standard" },
                { value: "express", label: "Express" },
              ],
            },
            onEmit: {
              RequestedOpen: () => MenusAndSelectMessage.RequestedDelivery({ open: true }),
              RequestedClose: () => MenusAndSelectMessage.RequestedDelivery({ open: false }),
              Picked: ({ value }) =>
                Predicate.isString(value) ? MenusAndSelectMessage.PickedDelivery({ value }) : undefined,
              Settled: () => undefined,
            },
            view: (select) =>
              h.div.children(
                select
                  .triggerWithCaret(h.button.attr("aria-label", "Delivery"))
                  .children(select.value(h.span)),
                select.content(
                  {},
                  select.itemRow({ element: h.div, value: "pickup" }),
                  select.itemRow({ element: h.div, value: "standard" }),
                  select.itemRow({ element: h.div, value: "express" })
                )
              ),
          })
        ),
      h.output.attr("aria-label", "Order action").children(model.orderAction)
    ),
});

/** The part after the anchored popups. */
export const family: PageFamily = { order: 60, view: (h) => MenusAndSelect(h, {}) };
