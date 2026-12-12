/**
 * The add menu's value submenus: one kit `Menu` per option, multi-option or boolean field, beside
 * its row in the menu's list.
 */
import type * as View from "effect/ui/View";

import { dataTableFilterSlots as slots } from "@elmeragroup/fuse-core/components/data-table-filter/data-table-filter-variants";
import { findFilter } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import { pickedValues } from "@elmeragroup/fuse-core/components/data-table-filter/option-list";
import type { ListField } from "@elmeragroup/fuse-core/components/data-table-filter/option-list";
import {
  menuItemClass,
  menuSeparatorClass,
} from "@elmeragroup/fuse-core/components/overlay/menu-row-classes";
import { overlayResizingPopupClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { menuPopupShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/menu";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { CaretRight } from "../icons";
import { listenerMount } from "./element-mount";
import type { FilterContext } from "./filter-context";
import type { Field, FilterIcon } from "./filter-fields";
import { drawValuesFooter, hasValuesFooter } from "./filter-footer";
import {
  drawSearch,
  drawValueRow,
  fieldItem,
  fieldRowContent,
  FollowSearchHighlight,
} from "./filter-menu-rows";
import { FilterMenu } from "./filter-overlay-frame";
import type { MenuParts } from "./filter-overlay-frame";
import { Intent } from "./filter-state";
import { takeListOrder, valueListOf } from "./filter-value-list";

/** A value submenu's item. */
const valueItem = (value: string) => `value:${value}`;

/**
 * A list field's row in the add menu's row box with its value submenu beside it, in a box that takes
 * no room. The kit finds a submenu's parent menu as the nearest one around it, so each submenu
 * stands in its parent's popup, its popup beside its row, as the kit's own submenus do. The menu
 * owns the row through `aria-owns`, and not the submenu's dialog.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param ctx - The render's context.
 * @param menu - The add menu's parts.
 * @param fieldId - The field's id.
 * @param field - The list field.
 * @param active - Whether the field has a filter.
 * @returns The submenu around its row and popup.
 */
export const drawSubmenu = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  menu: MenuParts,
  fieldId: string,
  field: ListField<FilterIcon> & Field<Row>,
  active: boolean
) =>
  submenuOf(ctx, menu, fieldId, field, (submenu, list) =>
    ctx.h.div
      .class("contents")
      .children(
        drawSubmenuRow(ctx, menu, submenu, fieldId, field, active),
        drawSubmenuPopup(ctx, submenu, fieldId, field, list)
      )
  );

/** A value submenu's order and rows, which `valueListOf` resolves once per render. */
type ValueList = ReturnType<typeof valueListOf>;

/** A list field's session, when its value submenu is open. */
const sessionOf = <Row, Msg>(ctx: FilterContext<Row, Msg>, fieldId: string) => {
  const open = ctx.state.open;
  return open?.kind === "field" && open.fieldId === fieldId ? open : null;
};

/**
 * The value submenu of an option, multi-option or boolean field. Its order is fixed as it opens,
 * so a tick never moves a row, and the values picked then sit first under a separator. Each tick
 * applies at once, and the chip appears in the bar under the open menu. A closed submenu lists
 * what an opening would show, so the kit's keyboard opening highlights its first value, as Base
 * UI's does: the kit reads the items as it opens, before the session that draws them. The order is
 * resolved once per render, and `view` receives it for the rows and the footer.
 */
const submenuOf = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  parent: MenuParts,
  fieldId: string,
  field: ListField<FilterIcon> & Field<Row>,
  view: (submenu: MenuParts, list: ValueList) => View.Content<Msg, never>
) => {
  const { h, toMsg } = ctx;
  const session = sessionOf(ctx, fieldId);
  const picked = pickedValues(field, findFilter(ctx.filters, fieldId));
  const list = valueListOf(ctx, fieldId, field, session ?? { pinned: picked, valueQuery: "", order: null });
  const shown = [...list.matches.pinned, ...list.matches.rest];
  return FilterMenu(h, {
    key: `submenu:${fieldId}`,
    // Tab moves from the search to the footer's buttons, as in React Fuse's portaled submenu.
    nativeTab: hasValuesFooter(ctx, fieldId),
    props: {
      open: session !== null,
      parentItem: fieldItem(fieldId),
      items: shown.map((option) => ({
        value: valueItem(option.value),
        label: option.label,
        checked: picked.includes(option.value),
      })),
      query: session?.valueQuery ?? "",
      // The list draws its own first 50 matches, which the kit's filter keeps, so its highlight
      // follows the search.
      filter: "contains",
      locale: ctx.locale,
      autoHighlight: true,
      side: "inline-end",
      align: "start",
      // On a wide screen the submenu sits beside the row, 4px out, with its search level with the
      // field row. -4 cancels the menu's 4px padding.
      sideOffset: 4,
      alignOffset: -4,
      collisionPadding: 8,
    },
    onEmit: {
      // The parent keeps its rows through its exit. A pending hover must not reopen it.
      RequestedOpen: () =>
        parent.open
          ? toMsg(Intent.OpenChanged({ open: { kind: "field", fieldId, operatorOpen: false } }))
          : undefined,
      RequestedClose: () =>
        session === null ? undefined : toMsg(Intent.OpenChanged({ open: { kind: "add" } })),
      Picked: ({ value }) => toMsg(Intent.OptionToggled({ fieldId, value: value.slice("value:".length) })),
      RequestedQuery: ({ query }) =>
        session === null ? undefined : toMsg(Intent.ValueQueryChanged({ query })),
      Highlighted: () => undefined,
      Settled: () => undefined,
    },
    view: (submenu) => view(submenu, list),
  });
};

// A hoverable kit submenu opens for a mouse only on pointerenter. The still-pointer guard
// can hold that event back, and Escape can close a submenu under the pointer. While the row
// is closed, supply a missing enter on press without restarting an existing hover delay.
const EnterOnPress = listenerMount("Fuse.DataTableFilter.EnterOnPress", (row) => {
  let entered = false;
  const onBoundary = (event: PointerEvent) => {
    if (event.pointerType === "mouse") entered = event.type === "pointerenter";
  };
  const onPress = (event: PointerEvent) => {
    if (entered || event.pointerType !== "mouse" || event.button !== 0) return;
    row.dispatchEvent(
      new PointerEvent("pointerenter", {
        pointerType: event.pointerType,
        pointerId: event.pointerId,
        isPrimary: event.isPrimary,
        clientX: event.clientX,
        clientY: event.clientY,
      })
    );
  };
  row.addEventListener("pointerenter", onBoundary);
  row.addEventListener("pointerleave", onBoundary);
  row.addEventListener("pointerdown", onPress);
  return () => {
    row.removeEventListener("pointerenter", onBoundary);
    row.removeEventListener("pointerleave", onBoundary);
    row.removeEventListener("pointerdown", onPress);
  };
});

/**
 * A list field's row in the add menu, which opens its value submenu.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param ctx - The render's context.
 * @param menu - The add menu's parts.
 * @param submenu - The field's submenu's parts.
 * @param fieldId - The field's id.
 * @param field - The field.
 * @param active - Whether the field has a filter.
 * @returns The row.
 */
const drawSubmenuRow = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  menu: MenuParts,
  submenu: MenuParts,
  fieldId: string,
  field: Field<Row>,
  active: boolean
) =>
  menu
    .item({
      element: submenu.submenuTrigger(
        (submenu.open ? ctx.h.div : ctx.h.div.onMount(EnterOnPress()))
          .attrs({ "data-slot": "data-table-filter-field", "data-field": fieldId })
          .class(cn(menuItemClass, slots.row(), slots.fieldRow()))
      ),
      value: fieldItem(fieldId),
    })
    .key(fieldId)
    .attrs({
      "data-active": active ? "" : undefined,
      "aria-description": active ? ctx.format("filtered") : undefined,
      // The submenu's popup holds a dialog around its search and list, as React Fuse's does, and the
      // open row points at it first.
      "aria-haspopup": "dialog",
      "aria-controls": sessionOf(ctx, fieldId) === null ? undefined : ctx.ids.fieldDialog(fieldId),
    })
    .children(
      fieldRowContent(ctx.h, field, active),
      CaretRight(ctx.h, { element: ctx.h.svg.class(active ? "text-muted-foreground" : slots.caret()) })
    );

/**
 * A list field's submenu popup: its search, its first 50 matching values, the narrow hint and the
 * values footer, or nothing while it is closed. A closing one keeps its popup and search through its
 * exit, so the kit returns focus to the menu's search, with no rows.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param ctx - The render's context.
 * @param submenu - The field's submenu's parts.
 * @param fieldId - The field's id.
 * @param field - The field.
 * @param resolved - The submenu's order and rows, resolved once for this render.
 * @returns The positioner, or `null`.
 */
const drawSubmenuPopup = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  submenu: MenuParts,
  fieldId: string,
  field: ListField<FilterIcon> & Field<Row>,
  resolved: ValueList
) => {
  const { h, toMsg } = ctx;
  const session = sessionOf(ctx, fieldId);
  if (session === null && !submenu.mounted) return null;
  // A closing submenu keeps its popup through its exit with no rows.
  const list = session === null ? null : resolved;
  const matches = list?.matches ?? { pinned: [], rest: [], more: false };
  const listElement = h.div.attr("data-slot", "data-table-filter-options").class(slots.list());
  const taking = list === null ? undefined : takeListOrder(ctx, fieldId, list);
  const row = (option: (typeof matches.rest)[number], pinned: boolean) =>
    drawValueRow(ctx, submenu, {
      fieldId,
      field,
      value: option.value,
      label: option.label,
      icon: option.icon,
      item: valueItem(option.value),
      pinned,
      path: false,
    });
  return submenu.positioner(h.div.attr("data-slot", "data-table-filter-submenu-positioner")).children(
    submenu
      .popup(
        h.div
          .attrs({ "data-slot": "data-table-filter-options-menu", "data-field": fieldId })
          .class(cn(selfFocusRingClass, overlayResizingPopupClass, menuPopupShellClass, slots.menu()))
      )
      .children(
        h.div
          .attrs({ id: ctx.ids.fieldDialog(fieldId), role: "dialog", "aria-label": field.label })
          .onMount(FollowSearchHighlight({ query: session?.valueQuery ?? "" }))
          .class("flex min-h-0 flex-1 flex-col")
          .children(
            drawSearch(h, submenu.input, {
              label: ctx.format("searchValues", { field: field.label }),
              placeholder: ctx.format("searchValues", { field: field.label }),
              hidden: false,
              select: false,
              // Escape closes the submenu only, as in React Fuse: the handled key never reaches the
              // root menu's own Escape on the document. A fresh Backspace in the empty search
              // closes it too, as the arrow key back does.
              onKeyDown: ({ key, repeat, composing }) =>
                !composing &&
                (key === "Escape" || (key === "Backspace" && !repeat && session?.valueQuery === ""))
                  ? toMsg(Intent.OpenChanged({ open: { kind: "add" } }))
                  : undefined,
            }),
            submenu.empty(h.div.class(slots.empty()))?.children(ctx.format("noValues")) ?? null,
            submenu.list(taking === undefined ? listElement : listElement.onMount(taking)).children(
              matches.pinned.length === 0
                ? null
                : submenu.group({ element: h.div.attr("data-group", "pinned"), group: "pinned" }).children(
                    matches.pinned.map((option) => row(option, true)),
                    matches.rest.length === 0 ? null : submenu.separator(h.div.class(menuSeparatorClass))
                  ),
              matches.rest.map((option) => row(option, false))
            ),
            h.p
              .attrs({ role: "status", "data-slot": "data-table-filter-narrow" })
              .class(slots.narrowHint())
              .children(matches.more ? ctx.format("narrowHint") : null),
            list === null || session === null
              ? null
              : drawValuesFooter(ctx, { fieldId, field, order: list.order, session })
          )
      )
  );
};
