/**
 * The rows and the search the add menu and its value submenus share: a field row's content, a value
 * row, and the search group.
 */
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import type * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

import { dataTableFilterSlots as slots } from "@elmeragroup/fuse-core/components/data-table-filter/data-table-filter-variants";
import type { ListField } from "@elmeragroup/fuse-core/components/data-table-filter/option-list";
import {
  menuItemClass,
  menuItemIndicatorClass,
  menuItemIndicatorRoomClass,
} from "@elmeragroup/fuse-core/components/overlay/menu-row-classes";
import { activeElementFrom } from "@elmeragroup/fuse-core/dom/active-element";
import { isHTMLElement, isHTMLElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { Check, MagnifyingGlass } from "../icons";
import { InputGroup } from "../input-group";
import type { FilterContext } from "./filter-context";
import { KeepEnterFromForm } from "./filter-editor-shared";
import type { Field, FilterIcon } from "./filter-fields";
import type { MenuParts } from "./filter-overlay-frame";
import { drawCount } from "./filter-value-list";

/**
 * A field row's menu item: the field id in a JSON tuple, so no id collides with another row's item,
 * whatever characters it holds.
 */
export const fieldItem = (fieldId: string): string => JSON.stringify(["field", fieldId]);

/** A quick-search row's menu item: the field id and the option value in a JSON tuple. */
export const quickItem = (fieldId: string, value: string): string =>
  JSON.stringify(["quick", fieldId, value]);

/**
 * The search group, Fuse's InputGroup around the kit menu's input, as React Fuse's is. Enter with no
 * highlighted row submits no form around the filter. A new `label` keeps the input mounted.
 */
export const drawSearch = <Msg>(
  h: Html.H<Msg>,
  input: MenuParts["input"],
  options: {
    readonly label: string;
    readonly placeholder: string;
    readonly hidden: boolean;
    readonly select: boolean;
    readonly onKeyDown?: ((event: Html.KeyPayload) => Msg | undefined) | undefined;
  }
) => {
  const control = input(InputGroup.Control(h.input.class("[&::-webkit-search-cancel-button]:hidden"))).attrs({
    // Safari offers saved logins on a text input it takes for a username, and leaves search
    // inputs alone. The native cancel button would sit beside the group's own controls.
    type: "search",
    "aria-label": options.label,
    placeholder: options.placeholder,
    "data-select-query": options.select ? "" : undefined,
  });
  const { onKeyDown } = options;
  return h.div
    .attrs({ "data-slot": "data-table-filter-search", hidden: options.hidden ? "" : undefined })
    .onMount(KeepEnterFromForm())
    .class(slots.search())
    .children(
      InputGroup.Root(h, {
        // A key of its own, not the label, which changes with the locale and the field: a new key
        // would remount the input and drop its focus and selection.
        key: "search",
        children: [
          InputGroup.Addon(h.div, { align: "inline-start" }).children(MagnifyingGlass(h)),
          onKeyDown === undefined ? control : control.on("keydown", onKeyDown, { preventDefault: true }),
        ],
      })
    );
};

/**
 * The rows a menu's dialog shows as its own, in the order they show: neither hidden nor in a
 * submenu's dialog inside it.
 */
const shownRows = (dialog: HTMLElement): ReadonlyArray<HTMLElement> =>
  [...dialog.querySelectorAll<HTMLElement>('[role^="menuitem"]')].filter(
    (row) => row.closest('[role="dialog"]') === dialog && row.getClientRects().length > 0
  );

/**
 * Highlights the first row a search shows, as the rows for its text draw, as Base UI's filterable
 * menus highlight the first match of the list they render. The kit's menu takes its highlight from
 * the rows of the render before the text changed, and this list draws the rows each text shows,
 * such as quick search's values from two typed characters on, after it. While the search has focus
 * and the kit's highlight is not that first row, the search reports its text to the kit's menu
 * again, which takes its highlight from the rows drawn now.
 */
export const FollowSearchHighlight = Mount.makeStream(
  "Fuse.DataTableFilter.FollowSearchHighlight",
  { args: { query: Schema.String } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a builder's mount has no node type, so the mount narrows the host node itself
  (dialog: unknown, _args, changes) =>
    isHTMLElement(dialog)
      ? changes.pipe(
          Stream.tap(({ query }) =>
            Effect.sync(() => {
              const search = dialog.querySelector(':scope > [data-slot="data-table-filter-search"] input');
              const view = dialog.ownerDocument.defaultView;
              if (!isHTMLElementNamed(search, "input") || view === null || query.trim() === "") return;
              if (activeElementFrom(search) !== search) return;
              const first = shownRows(dialog)[0];
              if (first === undefined || search.getAttribute("aria-activedescendant") === first.id) return;
              search.dispatchEvent(new view.Event("input", { bubbles: true }));
            })
          ),
          Stream.drain
        )
      : Stream.empty
);

/** A field row's icon, label and the dot that says the field already has a filter. */
export const fieldRowContent = <Row, Msg>(h: Html.H<Msg>, field: Field<Row>, active: boolean) => [
  field.icon === undefined
    ? null
    : h.span
        .attr("aria-hidden", "true")
        .class(cn(slots.rowIcon(), "text-muted-foreground"))
        .children(field.icon(h)),
  h.span.class(slots.rowLabel()).children(field.label),
  active ? h.span.attr("aria-hidden", "true").class(slots.activeDot()) : null,
];

/**
 * One option value, a `menuitemcheckbox`, since a second pick adds a value, `is` becoming
 * `is any of`. It stays open on a press. The count is hidden, so the row's name stays "Paid".
 */
export const drawValueRow = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  menu: MenuParts,
  row: {
    readonly fieldId: string;
    readonly field: ListField<FilterIcon>;
    readonly value: string;
    readonly label: string;
    readonly icon: FilterIcon | undefined;
    readonly item: string;
    readonly pinned: boolean;
    readonly path: boolean;
  }
) => {
  const { h } = ctx;
  const counts = ctx.facets.counts(row.fieldId);
  const count = counts === undefined ? undefined : (counts.get(row.value) ?? 0);
  const icon = row.icon;
  return menu
    .checkboxItem({
      element: h.div.class(cn(menuItemClass, menuItemIndicatorRoomClass, slots.row(), slots.option())),
      value: row.item,
    })
    .key(row.item)
    .attrs({
      "data-slot": "data-table-filter-option",
      "data-quick": row.path ? "" : undefined,
      "data-field": row.fieldId,
      "data-value": row.value,
      "data-pinned": row.pinned ? "" : undefined,
      "data-zero": count === 0 ? "" : undefined,
    })
    .children(
      menu
        .checkboxItemIndicator({ element: h.span.class(menuItemIndicatorClass), value: row.item })
        ?.children(Check(h)),
      icon === undefined ? null : h.span.attr("aria-hidden", "true").class(slots.rowIcon()).children(icon(h)),
      h.span
        .class(slots.rowLabel())
        .children(
          row.path
            ? [
                h.span.class(slots.pathSeparator()).children(row.field.label),
                h.span.attrs({ "aria-hidden": "true" }).class(slots.pathSeparator()).children(" ›"),
                " ",
              ]
            : null,
          row.label
        ),
      count === undefined ? null : drawCount(ctx, count)
    );
};
