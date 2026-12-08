/**
 * DataTableFilter's add menu, on the kit's `Menu` with its filter: the field search, one row per
 * field, a value submenu for an option, multi-option or boolean field, a toggle row for a boolean
 * toggle, and, from two typed characters on, a "Values" group of option values across fields. A
 * text, number or date field's row drills in place: the field list gives way to that field's editor
 * in the same popup. Each value list shows its first 50 matches and asks for more typing.
 */
import type * as View from "effect/ui/View";

import { dataTableFilterSlots as slots } from "@elmeragroup/fuse-core/components/data-table-filter/data-table-filter-variants";
import { findFilter, isToggleOn } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import {
  isListField,
  OPTION_LIMIT,
  pickedValues,
  quickSearch,
} from "@elmeragroup/fuse-core/components/data-table-filter/option-list";
import {
  menuGroupLabelClass,
  menuItemClass,
} from "@elmeragroup/fuse-core/components/overlay/menu-row-classes";
import { overlayResizingPopupClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { switchVariants } from "@elmeragroup/fuse-core/components/switch/switch-variants";
import { activeElementFrom } from "@elmeragroup/fuse-core/dom/active-element";
import { isHTMLElement, isHTMLElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { menuPopupShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/menu";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { CaretRight } from "../icons";
import { listenerMount, onceMount } from "./element-mount";
import type { FilterContext } from "./filter-context";
import { drawEditor } from "./filter-editors";
import { fieldOf } from "./filter-fields";
import type { Field } from "./filter-fields";
import {
  drawSearch,
  drawValueRow,
  fieldItem,
  fieldRowContent,
  FollowSearchHighlight,
  quickItem,
} from "./filter-menu-rows";
import { FilterMenu } from "./filter-overlay-frame";
import type { MenuParts } from "./filter-overlay-frame";
import { Intent } from "./filter-state";
import type { Session } from "./filter-state";
import { StepMorph } from "./filter-step-morph";
import { drawSubmenu } from "./filter-submenu";
import { drawCount } from "./filter-value-list";

const switchSlots = switchVariants({ size: "sm" });

/** A field whose list the menu offers: an option or multi-option field. */
type OptionsField<Row> = Extract<Field<Row>, { readonly kind: "option" | "multiOption" }>;

/** One quick-search row: an option value of an option field, "Status › Pending". */
type QuickRow<Row> = {
  readonly fieldId: string;
  readonly field: OptionsField<Row>;
  readonly value: string;
  readonly label: string;
  readonly icon: OptionsField<Row>["options"][number]["icon"];
};

/**
 * Focuses the menu's search when the field list draws again after Back from an in-place editor. A search that took the field's name, after Back from a drill `EditRequested` opened, is
 * selected, so typing replaces it.
 */
const ReturnToSearch = onceMount("Fuse.DataTableFilter.ReturnToSearch", (list) => {
  const search = list.parentElement?.querySelector('[data-slot="data-table-filter-search"] input');
  if (isHTMLElementNamed(search, "input") && activeElementFrom(search) !== search) {
    search.focus({ preventScroll: true });
    if (search.hasAttribute("data-select-query")) search.select();
  }
});

/** A filter search's input. */
const SEARCH_INPUT = '[data-slot="data-table-filter-search"] input';

/**
 * Where focus goes in the add menu and its value submenus, on the box around the bar and its
 * overlays.
 *
 * - Focus stays in a menu's search, as React Fuse's filterable menus keep it, where the rows take a
 *   virtual highlight and never focus. A row that takes focus, as a closing value submenu hands it
 *   back to its row, passes it to the search of its own list, with the row still highlighted.
 * - A tap that opens the add menu or a value submenu, or ticks a row in one, keeps the on-screen
 *   keyboard down, as React Fuse's tapped menus leave focus where it was until the user taps the
 *   search. The kit's menu focuses its search as it opens and as its highlight moves, whatever the
 *   input, and the open message it sends carries no method, so this records the last press. While
 *   it was a tap on the Trigger or a menu row, a search that takes focus hands it back to the
 *   control that had it, and a row keeps the focus it takes. A key, or any other press, a tap on the
 *   search or on Back included, ends that.
 *
 * @param filter - The box around the bar and its overlays.
 */
export const MenuFocus = listenerMount("Fuse.DataTableFilter.MenuFocus", (filter) => {
  let tapped = false;
  const onPointerDown = (event: PointerEvent) => {
    const target = event.target;
    tapped =
      event.pointerType === "touch" &&
      isHTMLElement(target) &&
      target.closest('[aria-haspopup], [role^="menuitem"]') !== null;
  };
  const onKeyDown = () => {
    tapped = false;
  };
  const onFocus = (event: FocusEvent) => {
    const taken = event.target;
    if (!isHTMLElement(taken)) return;
    if (tapped && taken.matches(SEARCH_INPUT)) {
      const before = event.relatedTarget;
      if (isHTMLElement(before) && before.isConnected) before.focus({ preventScroll: true });
      else taken.blur();
      return;
    }
    if (tapped || taken.getAttribute("role")?.startsWith("menuitem") !== true) return;
    // The search of the row's own list: a value submenu's, or the menu's.
    const list = taken.closest('[role="dialog"]');
    const search = list?.querySelector(':scope > [data-slot="data-table-filter-search"]:not([hidden]) input');
    if (isHTMLElementNamed(search, "input")) search.focus({ preventScroll: true });
  };
  filter.addEventListener("pointerdown", onPointerDown, true);
  filter.addEventListener("keydown", onKeyDown, true);
  filter.addEventListener("focusin", onFocus, true);
  return () => {
    filter.removeEventListener("pointerdown", onPointerDown, true);
    filter.removeEventListener("keydown", onKeyDown, true);
    filter.removeEventListener("focusin", onFocus, true);
  };
});

/** What the menu's own rows are among the elements of its row box: rows and groups, never a submenu's. */
const OWNED = '[role^="menuitem"], [role="group"]';

/** What a menu row or group sits inside when it belongs to something else than the menu itself. */
const NESTED = '[role="group"], [data-slot="data-table-filter-submenu-positioner"]';

/**
 * Whether a row in the row box belongs to a group or a submenu inside the box. Only the box's own
 * descendants count, so a group the app draws around the whole filter leaves the rows the menu's.
 */
const nestedIn = (box: Element, row: Element): boolean => {
  const nested = row.parentElement?.closest(NESTED);
  return nested !== null && nested !== undefined && box.contains(nested);
};

/**
 * Gives the add menu's `menu` its rows through `aria-owns`. The rows stand in a box of their own
 * beside it, with each value submenu's popup after its row, where the kit's `Menu` finds a
 * submenu's parent as the nearest menu around it. The `menu` then owns the shown field rows and the
 * quick-search group, in the order they show, and no submenu dialog, as React Fuse's portaled
 * submenus leave its menu. The row ids are the kit's, so the search's `aria-activedescendant` still
 * names them.
 */
const OwnRows = listenerMount("Fuse.DataTableFilter.OwnMenuRows", (list) => {
  const view = list.ownerDocument.defaultView;
  const box = list.parentElement?.querySelector(':scope > [data-slot="data-table-filter-fields"]');
  if (view === null || !isHTMLElement(box)) return () => undefined;
  const own = () => {
    const ids = [...box.querySelectorAll<HTMLElement>(OWNED)]
      .filter((row) => !row.hidden && row.id !== "" && !nestedIn(box, row))
      .map((row) => row.id)
      .join(" ");
    if (list.getAttribute("aria-owns") !== ids) list.setAttribute("aria-owns", ids);
  };
  own();
  const changes = new view.MutationObserver(own);
  changes.observe(box, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["hidden", "id"],
  });
  return () => {
    changes.disconnect();
  };
});

/** What the add menu reads for one render. */
const menuStateOf = <Row, Msg>(ctx: FilterContext<Row, Msg>) => {
  const open = ctx.state.open;
  const menuOpen = open?.kind === "add" || open?.kind === "field";
  const session: Extract<Session, { readonly kind: "field" }> | null = open?.kind === "field" ? open : null;
  const sessionField = session === null ? undefined : fieldOf(ctx.map, session.fieldId);
  const drilled =
    session !== null && sessionField !== undefined && !isListField(sessionField) ? session : null;
  const query = menuOpen ? open.query : "";
  // Every field's row, which the kit's filter hides while the search leaves it out. The kit
  // highlights the first match of the search it is given, so it reads every row.
  const fieldIds = Object.keys(ctx.map).filter((fieldId) => fieldOf(ctx.map, fieldId) !== undefined);
  const optionFields = fieldIds.flatMap((fieldId) => {
    const field = fieldOf(ctx.map, fieldId);
    return field?.kind === "option" || field?.kind === "multiOption" ? [[fieldId, field] as const] : [];
  });
  const { rows, more } =
    drilled === null
      ? quickSearch(optionFields, query, ctx.contains, OPTION_LIMIT)
      : { rows: [], more: false };
  const quick: ReadonlyArray<QuickRow<Row>> = rows.map(({ fieldId, field, option }) => ({
    fieldId,
    field,
    value: option.value,
    label: option.label,
    icon: option.icon,
  }));
  return { menuOpen, session, drilled, query, fieldIds, quick, more };
};

/** What a pick on one of the add menu's rows asks for: a field's row, or a quick-search value. */
type MenuAction =
  | { readonly kind: "field"; readonly fieldId: string }
  | { readonly kind: "quick"; readonly fieldId: string; readonly value: string };

/**
 * The add menu's items, as the kit's menu reads them for its keys and its typeahead, with the
 * action each item's pick asks for: the field rows the search matches and the quick-search rows,
 * none while a field's editor stands in for them. A pick reads its action from the same lookup that
 * named its item, so no field id or option value is parsed back out of an item.
 */
const menuItemsOf = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  menu: ReturnType<typeof menuStateOf<Row, Msg>>
) => {
  const actions = new Map<string, MenuAction>();
  if (menu.drilled !== null) return { items: [], actions };
  const fieldRows = menu.fieldIds.flatMap((fieldId) => {
    const field = fieldOf(ctx.map, fieldId);
    if (field === undefined) return [];
    const value = fieldItem(fieldId);
    actions.set(value, { kind: "field", fieldId });
    const checked =
      field.kind === "boolean" && field.toggle === true
        ? { checked: isToggleOn(field, findFilter(ctx.filters, fieldId)) }
        : {};
    return [{ value, label: field.label, ...checked }];
  });
  const quickRows = menu.quick.map((row) => {
    const value = quickItem(row.fieldId, row.value);
    actions.set(value, { kind: "quick", fieldId: row.fieldId, value: row.value });
    return {
      value,
      label: `${row.field.label} ${row.label}`,
      checked: pickedValues(row.field, findFilter(ctx.filters, row.fieldId)).includes(row.value),
    };
  });
  return { items: [...fieldRows, ...quickRows], actions };
};

/**
 * Draws the add menu around the bar, whose Trigger opens it.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template RV - What the bar requires.
 * @param ctx - The render's context.
 * @param disabled - Whether the bar is disabled.
 * @param view - Draws the bar from the menu's parts and the menu's content.
 * @returns The kit menu.
 */
export const AddMenu = <Row, Msg, RV>(
  ctx: FilterContext<Row, Msg>,
  disabled: boolean,
  view: (menu: MenuParts, content: View.Content<Msg, never> | null) => View.Content<Msg, RV>
) => {
  const { h, toMsg } = ctx;
  const state = menuStateOf(ctx);
  const { items, actions } = menuItemsOf(ctx, state);
  return FilterMenu(h, {
    key: "add-menu",
    // Tab moves between a drilled editor's controls, as in React Fuse's menu popup.
    nativeTab: state.drilled !== null,
    props: {
      open: state.menuOpen,
      triggerId: ctx.ids.trigger,
      // Values apply live, so the table stays scrollable while the menu is open.
      modal: false,
      items,
      query: state.query,
      filter: "contains",
      locale: ctx.locale,
      autoHighlight: true,
      disabled,
      side: "bottom",
      align: "start",
      sideOffset: 4,
      collisionPadding: 8,
    },
    onEmit: {
      RequestedOpen: () => toMsg(Intent.OpenChanged({ open: { kind: "add" } })),
      RequestedClose: () => (state.menuOpen ? toMsg(Intent.OpenChanged({ open: null })) : undefined),
      Picked: ({ value }) => {
        const action = actions.get(value);
        if (action === undefined) return undefined;
        const { fieldId } = action;
        if (action.kind === "quick") return toMsg(Intent.OptionToggled({ fieldId, value: action.value }));
        const field = fieldOf(ctx.map, fieldId);
        if (field === undefined) return undefined;
        if (field.kind === "boolean" && field.toggle === true) {
          return toMsg(Intent.BooleanPicked({ fieldId, picked: true }));
        }
        return isListField(field)
          ? undefined
          : toMsg(Intent.OpenChanged({ open: { kind: "field", fieldId, operatorOpen: false } }));
      },
      RequestedQuery: ({ query }) => (state.menuOpen ? toMsg(Intent.QueryChanged({ query })) : undefined),
      Highlighted: () => undefined,
      Settled: () => undefined,
    },
    // The menu draws its popup while it shows, as React Fuse's portaled one does.
    view: (menu) => view(menu, menu.mounted ? drawMenuContent(ctx, menu, state) : null),
  });
};

/** The add menu's positioner and popup, with the field list or a field's editor. */
const drawMenuContent = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  menu: MenuParts,
  state: ReturnType<typeof menuStateOf<Row, Msg>>
) => {
  const { h } = ctx;
  const { drilled } = state;
  const drilledField = drilled === null ? undefined : fieldOf(ctx.map, drilled.fieldId);
  const open = ctx.state.open;
  const search = drawSearch(h, menu.input, {
    label: ctx.format("searchFields"),
    placeholder: ctx.format("searchFieldsPlaceholder"),
    // While a field is drilled into, only the search stays, hidden, so the query and the kit's
    // highlight survive until Back.
    hidden: drilled !== null,
    select: open?.kind === "add" && open.selectQuery,
  });
  const frame = (children: View.Input<Msg, never>) =>
    menu.positioner(h.div.attr("data-slot", "data-table-filter-content-positioner")).children(
      menu
        .popup(
          h.div
            .attrs({
              "data-slot": "data-table-filter-content",
              "data-step": drilled === null ? "fields" : "editor",
            })
            .onMount(StepMorph())
            .class(cn(selfFocusRingClass, overlayResizingPopupClass, menuPopupShellClass, slots.menu()))
        )
        .children(children)
    );
  // The kit's popup holding a search is `presentation`, so the dialog React Fuse's popup is stands
  // inside it, taking over its column.
  const dialog = h.div
    .attrs({ id: ctx.ids.addDialog, role: "dialog", "aria-label": ctx.format("addFilter") })
    .onMount(FollowSearchHighlight({ query: state.query }))
    .class("flex min-h-0 flex-1 flex-col");
  if (drilled !== null && drilledField !== undefined) {
    return frame(
      dialog.children(search, drawEditor(ctx, { place: "menu", session: drilled, field: drilledField }))
    );
  }
  return frame(
    dialog.children(
      search,
      menu.empty(h.div.class(slots.empty()))?.children(ctx.format("noFields")) ?? null,
      // Back from a field's editor draws the rows again, and focus goes back to the search. As the
      // menu opens, the kit's menu or a tap decides where focus goes.
      (open?.kind === "add" && open.fromEditor ? h.div.onMount(ReturnToSearch()) : h.div)
        .attr("data-slot", "data-table-filter-fields")
        .class(slots.list())
        .children(
          state.fieldIds.map((fieldId) => drawFieldRow(ctx, menu, fieldId)),
          state.quick.length === 0
            ? null
            : menu
                .group({
                  element: h.div.attrs({ id: ctx.ids.quickGroup, "data-slot": "data-table-filter-quick" }),
                  group: "quick",
                })
                .children(
                  menu
                    .groupLabel({ element: h.div.class(menuGroupLabelClass), group: "quick" })
                    .children(ctx.format("valuesGroup")),
                  state.quick.map((row) => drawQuickRow(ctx, menu, row))
                )
        ),
      // The kit's `menu`, which owns the rows beside it. It draws nothing itself.
      menu.list(h.div).onMount(OwnRows()),
      h.p
        .attrs({ role: "status", "data-slot": "data-table-filter-narrow" })
        .class(slots.narrowHint())
        .children(state.more ? ctx.format("narrowHint") : null)
    )
  );
};

/** One field's row: a toggle's checkbox row, a list field's submenu, or a drill row. */
const drawFieldRow = <Row, Msg>(ctx: FilterContext<Row, Msg>, menu: MenuParts, fieldId: string) => {
  const { h } = ctx;
  const field = fieldOf(ctx.map, fieldId);
  if (field === undefined) return null;
  const active = findFilter(ctx.filters, fieldId) !== undefined;
  if (field.kind === "boolean" && field.toggle === true) return drawToggleRow(ctx, menu, fieldId, field);
  const description = active ? ctx.format("filtered") : undefined;
  const caret = CaretRight(h, {
    element: h.svg.class(active ? "text-muted-foreground" : slots.caret()),
  });
  if (isListField(field)) return drawSubmenu(ctx, menu, fieldId, field, active);
  return menu
    .item({
      element: h.div
        .attrs({ "data-slot": "data-table-filter-field", "data-field": fieldId })
        .class(cn(menuItemClass, slots.row())),
      value: fieldItem(fieldId),
      // The row leads to a further step, so it keeps the menu open.
      closeOnClick: false,
    })
    .key(fieldId)
    .attrs({ "data-active": active ? "" : undefined, "aria-description": description })
    .children(fieldRowContent(h, field, active), caret);
};

/**
 * A boolean toggle's row: one checkbox row that ticks the filter on and off and keeps the menu
 * open. A decorative switch in Switch's look ends it, with the count of rows the toggle keeps
 * before it. The row is the one `menuitemcheckbox`, so the switch has no role, focus or handler.
 */
const drawToggleRow = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  menu: MenuParts,
  fieldId: string,
  field: Field<Row>
) => {
  const { h } = ctx;
  const checked = isToggleOn(field, findFilter(ctx.filters, fieldId));
  // With counts known, a value no row holds counts 0, as React Fuse's facet reader reads it.
  const counts = ctx.facets.counts(fieldId);
  const count = counts === undefined ? undefined : (counts.get("true") ?? 0);
  const face = { "data-checked": checked ? "" : undefined, "data-unchecked": checked ? undefined : "" };
  return menu
    .checkboxItem({
      element: h.div.class(cn(menuItemClass, slots.row())),
      value: fieldItem(fieldId),
      closeOnClick: false,
    })
    .key(fieldId)
    .attrs({ "data-slot": "data-table-filter-field", "data-field": fieldId, "data-toggle": "" })
    .children(
      fieldRowContent(h, field, false),
      count === undefined ? null : drawCount(ctx, count),
      h.span
        .attrs({ "aria-hidden": "true", "data-slot": "data-table-filter-toggle-switch", ...face })
        .class(cn(switchSlots.root(), count === undefined ? "ms-auto" : undefined))
        .children(h.span.attrs(face).class(switchSlots.thumb()))
    );
};

/** A quick-search row, "Status › Pending", named "Status Pending". */
const drawQuickRow = <Row, Msg>(ctx: FilterContext<Row, Msg>, menu: MenuParts, row: QuickRow<Row>) =>
  drawValueRow(ctx, menu, {
    fieldId: row.fieldId,
    field: row.field,
    value: row.value,
    label: row.label,
    icon: row.icon,
    item: quickItem(row.fieldId, row.value),
    pinned: false,
    path: true,
  });

export type { OptionsField };
