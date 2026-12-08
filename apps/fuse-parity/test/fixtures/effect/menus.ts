// The DropdownMenu and the Select.
// Parity, looks and the other parity suites mount these fixtures from here.
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { DropdownMenu } from "@elmeragroup/fuse-effect/dropdown-menu";
import { Select } from "@elmeragroup/fuse-effect/select";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const DropdownMenuMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  RequestedMore: { open: Schema.Boolean },
});

/** The dropdown menu fixture's items, in the order it draws them. */
const DROPDOWN_MENU_ITEMS = [
  { value: "profile", label: "Profile" },
  { value: "settings", label: "Settings", disabled: true },
  { value: "logout", label: "Logout" },
  { value: "toolbar", label: "Show toolbar", checked: true },
  { value: "status", label: "Status bar", checked: true },
  { value: "panel", label: "Panel", checked: false },
  { value: "billing", label: "Billing" },
  { value: "more", label: "More" },
] as const;

const DROPDOWN_MENU_EVENTS = {
  Picked: () => undefined,
  Highlighted: () => undefined,
  RequestedQuery: () => undefined,
  Settled: () => undefined,
};

/**
 * A Fuse dropdown menu opened from a trigger named "Open": a labeled group with a shortcut, a
 * disabled and a destructive item, a separator, a checked inset checkbox item, a radio group, a
 * link item and a submenu named "More" with one item, "Team". The checked states are fixed.
 */
const DropdownMenuFixture = Html.component({
  name: "DropdownMenuFixture",
  model: Schema.Struct({ open: Schema.Boolean, more: Schema.Boolean }),
  message: DropdownMenuMessage,
}).make({
  init: () => ({ open: false, more: false }),
  update: {
    Requested: ($, { open }) => $.evolve({ open }),
    RequestedMore: ($, { open }) => $.evolve({ more: open }),
  },
  view: (h, model) =>
    DropdownMenu(h, {
      props: { open: model.open, items: DROPDOWN_MENU_ITEMS },
      onEmit: {
        ...DROPDOWN_MENU_EVENTS,
        RequestedOpen: () => DropdownMenuMessage.Requested({ open: true }),
        RequestedClose: () => DropdownMenuMessage.Requested({ open: false }),
      },
      view: (menu) =>
        h.div.children(
          menu.trigger({ element: h.button }).children("Open"),
          menu.content(
            {},
            menu
              .group({ element: h.div, group: "account" })
              .children(
                menu.groupLabel({ element: h.div, group: "account" }).children("Account"),
                menu
                  .item({ element: h.div, value: "profile" })
                  .children("Profile", menu.shortcut(h.span).children("⌘P")),
                menu.item({ element: h.div, value: "settings" }).children("Settings"),
                menu.item({ element: h.div, value: "logout", variant: "destructive" }).children("Logout")
              ),
            menu.separator(h.div),
            menu.checkboxItemRow({ element: h.div, value: "toolbar", inset: true }).children("Show toolbar"),
            menu
              .radioGroup(h.div)
              .children(
                menu.radioItemRow({ element: h.div, value: "status" }).children("Status bar"),
                menu.radioItemRow({ element: h.div, value: "panel" }).children("Panel")
              ),
            menu.linkItem({ element: h.a.attr("href", "#billing"), value: "billing" }).children("Billing"),
            DropdownMenu(h, {
              props: { open: model.more, items: [{ value: "team", label: "Team" }], parentItem: "more" },
              onEmit: {
                ...DROPDOWN_MENU_EVENTS,
                RequestedOpen: () => DropdownMenuMessage.RequestedMore({ open: true }),
                RequestedClose: () => DropdownMenuMessage.RequestedMore({ open: false }),
              },
              view: (submenu) =>
                h.div.children(
                  menu
                    .submenuItem({ element: submenu.submenuTrigger(h.div), value: "more" })
                    .children("More"),
                  submenu.content({}, submenu.item({ element: h.div, value: "team" }).children("Team"))
                ),
            })
          )
        ),
    }),
});

/**
 * Mounts a closed Fuse dropdown menu with a trigger named "Open".
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountDropdownMenu = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(DropdownMenuFixture, {}, container, { key }), parent);

/** The select fixture's options, in the order it draws them, Cherry disabled. */
export const SELECT_FRUITS = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
  { value: "cherry", label: "Cherry", disabled: true },
  { value: "date", label: "Date" },
] as const;

const SelectMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Picked: { value: Schema.String },
});

/**
 * A Fuse select named "Fruit" with Banana selected: a labeled group of two options, a separator, a
 * disabled option and one more. It opens over its trigger, as React Fuse's does by default.
 */
const SelectFixture = Html.component({
  name: "SelectFixture",
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.String }),
  message: SelectMessage,
}).make({
  init: () => ({ open: false, value: "banana" }),
  update: {
    Requested: ($, { open }) => $.evolve({ open }),
    Picked: ($, { value }) => $.evolve({ value }),
  },
  view: (h, model) =>
    Select(h, {
      props: { open: model.open, value: model.value, items: SELECT_FRUITS, placeholder: "Pick a fruit" },
      onEmit: {
        RequestedOpen: () => SelectMessage.Requested({ open: true }),
        RequestedClose: () => SelectMessage.Requested({ open: false }),
        Picked: ({ value }) => (Predicate.isString(value) ? SelectMessage.Picked({ value }) : undefined),
        Settled: () => undefined,
      },
      view: (select) =>
        h.div.children(
          select.triggerWithCaret(h.button.attr("aria-label", "Fruit")).children(select.value(h.span)),
          select.content(
            {},
            select
              .group({ element: h.div, group: "tree" })
              .children(
                select.groupLabel({ element: h.div, group: "tree" }).children("Tree fruit"),
                select.itemRow({ element: h.div, value: "apple" }),
                select.itemRow({ element: h.div, value: "banana" })
              ),
            select.separator(h.div),
            select.itemRow({ element: h.div, value: "cherry" }),
            select.itemRow({ element: h.div, value: "date" })
          )
        ),
    }),
});

/**
 * Mounts a closed Fuse select named "Fruit" with Banana selected.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountSelect = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(SelectFixture, {}, container, { key }), parent);
