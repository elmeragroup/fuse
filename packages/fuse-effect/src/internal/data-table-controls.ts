/**
 * DataTable's controls: the select-all and row checkboxes, a row's actions menu and the column
 * toggle. Each is a kit component the table's reader draws, keyed by what it controls, so the rows
 * of one table never share a path.
 */
import type { LocalizedStringFormatter } from "@internationalized/string";
import * as Predicate from "effect/Predicate";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { Button } from "../button";
import type { ButtonVariant } from "../button";
import { Checkbox } from "../checkbox";
import type { ColumnView, PageSelection, RowActionItem, RowView } from "../data-table";
import { DropdownMenu } from "../dropdown-menu";
import { DotsThree, SlidersHorizontal } from "../icons";

/**
 * The select-all checkbox: checked while every row the user may select on the page shown is
 * selected, indeterminate while some are. A press sends `selected`, the box's next state.
 *
 * @param h - The view helper.
 * @param input - The checkbox's key, the page's selection, the name and the message.
 * @returns The checkbox.
 */
export const drawSelectAll = <Msg>(
  h: Html.H<Msg>,
  input: {
    readonly key: string;
    readonly pageSelection: PageSelection;
    readonly label: string;
    readonly toggled: (selected: boolean) => Msg;
  }
) =>
  Checkbox(h, {
    key: input.key,
    props: {
      checked: input.pageSelection === "all",
      indeterminate: input.pageSelection === "some",
    },
    onEmit: { Toggled: ({ checked }) => input.toggled(checked) },
    view: (checkbox) =>
      checkbox
        .root(h.button)
        .attrs({ "data-slot": "data-table-select-all", "aria-label": input.label })
        .children(checkbox.indicator(h.span)),
  });

/**
 * A row's checkbox, disabled while the user may not select the row or the consumer disables it.
 *
 * @param h - The view helper.
 * @param input - The row, the name, whether the consumer disables it, and the message.
 * @returns The checkbox.
 */
export const drawSelectRow = <Row, Msg>(
  h: Html.H<Msg>,
  input: {
    readonly row: RowView<Row>;
    readonly label: string;
    readonly disabled: boolean;
    readonly toggled: (selected: boolean) => Msg;
  }
) =>
  Checkbox(h, {
    key: `select-row:${input.row.id}`,
    props: { checked: input.row.selected, disabled: input.disabled || !input.row.canSelect },
    onEmit: { Toggled: ({ checked }) => input.toggled(checked) },
    view: (checkbox) =>
      checkbox
        .root(h.button)
        .attrs({ "data-slot": "data-table-select-row", "aria-label": input.label })
        .children(checkbox.indicator(h.span)),
  });

/** The item value of a separator, which takes no pick. */
const separatorValue = (index: number) => `separator:${String(index)}`;

/**
 * A row's actions menu: a ghost icon button with the `DotsThree` icon, named by `label`, that opens
 * the items aligned to its end. Its trigger has the `id` the reader gives the row's menu, so the
 * open menu keeps its anchor while the table redraws.
 *
 * @param h - The view helper.
 * @param input - The row, the name, the items, the open state, the trigger's id and the messages.
 * @returns The menu.
 */
export const drawRowActions = <Row, Msg>(
  h: Html.H<Msg>,
  input: {
    readonly row: RowView<Row>;
    readonly label: string;
    readonly items: ReadonlyArray<RowActionItem<Row>>;
    readonly open: boolean;
    readonly triggerId: string;
    readonly openChanged: (open: boolean) => Msg;
    readonly chosen: (actionId: string) => Msg | undefined;
  }
) => {
  const { row, items } = input;
  return DropdownMenu(h, {
    key: `row-actions:${row.id}`,
    props: {
      open: input.open,
      triggerId: input.triggerId,
      align: "end",
      items: items.flatMap((item) =>
        item.kind === "separator"
          ? []
          : [{ value: item.id, label: item.label, disabled: item.disabled?.(row.original) === true }]
      ),
    },
    onEmit: {
      RequestedOpen: () => input.openChanged(true),
      RequestedClose: () => input.openChanged(false),
      Picked: ({ value }) => input.chosen(value),
      Highlighted: () => undefined,
      RequestedQuery: () => undefined,
      Settled: () => undefined,
    },
    // The kit draws the popup beside its trigger, so a box of no size of its own holds both.
    view: (menu) =>
      h.div.class("contents").children(
        menu
          .trigger({
            element: Button(h, {
              variant: "ghost",
              size: "icon-sm",
              element: h.button.attr("id", input.triggerId),
            }),
          })
          .attrs({ "data-slot": "data-table-row-actions", "aria-label": input.label })
          .children(DotsThree(h, { element: h.svg.attr("aria-hidden", "true") })),
        menu.backdrop(h.div),
        menu.content(
          {},
          ...items.map((item, index) =>
            item.kind === "separator"
              ? menu.separator(h.div.key(separatorValue(index)))
              : menu
                  .item({ element: h.div.key(item.id), value: item.id, variant: item.variant })
                  .children(item.label)
          )
        )
      ),
  });
};

/**
 * What `columnToggle` takes.
 *
 * @template Msg - The message the view sends.
 */
export type ColumnToggleOptions<Msg> = {
  /**
   * Names the toggle's menu in the State. Give a second toggle of one table its own. `"columns"`
   * when left out.
   */
  readonly key?: string | undefined;
  /** The trigger button's look. `outline` when left out. */
  readonly variant?: ButtonVariant | undefined;
  /** The trigger's text. The dictionary's "Columns" when left out. */
  readonly label?: string | undefined;
  /** A column's item content. The column's `name` when left out. */
  readonly getLabel?: ((column: ColumnView) => View.Input<Msg>) | undefined;
  /**
   * The text typeahead matches for a column's item, for a `getLabel` that draws more than text, as
   * Base UI's item `label` names it. The item's label when it is text, else the column's `name`,
   * when left out or `undefined`.
   */
  readonly getTextLabel?: ((column: ColumnView) => string | undefined) | undefined;
};

/** The column toggle's `key` when the consumer names none. */
export const DEFAULT_COLUMN_TOGGLE = "columns";

/**
 * The column toggle: an outline button with the `SlidersHorizontal` icon and the dictionary's
 * "Columns", that opens a checkbox item per column a toggle may hide, checked while it shows. A pick
 * keeps the menu open and sends the column's next visibility.
 *
 * @param h - The view helper.
 * @param input - The columns, the open toggle, the strings, the trigger's id and the messages.
 * @param options - The consumer's key, look, text and item labels.
 * @returns The menu.
 */
export const drawColumnToggle = <Msg>(
  h: Html.H<Msg>,
  input: {
    readonly columns: ReadonlyArray<ColumnView>;
    readonly columnToggleOpen: string | null;
    readonly strings: LocalizedStringFormatter;
    readonly triggerId: (key: string) => string;
    readonly openChanged: (toggle: string, open: boolean) => Msg;
    readonly toggled: (columnId: string, visible: boolean) => Msg;
  },
  {
    key = DEFAULT_COLUMN_TOGGLE,
    variant = "outline",
    label,
    getLabel,
    getTextLabel,
  }: ColumnToggleOptions<Msg>
) => {
  // One label per item, which the item shows and typeahead matches.
  const hideable = input.columns
    .filter((column) => column.canHide)
    .map((column) => {
      const content = getLabel?.(column) ?? column.name;
      const text = getTextLabel?.(column) ?? (Predicate.isString(content) ? content : column.name);
      return { column, content, text };
    });
  const triggerId = input.triggerId(key);
  return DropdownMenu(h, {
    key: `column-toggle:${key}`,
    props: {
      open: input.columnToggleOpen === key,
      triggerId,
      align: "end",
      items: hideable.map(({ column, text }) => ({ value: column.id, label: text, checked: column.visible })),
    },
    onEmit: {
      RequestedOpen: () => input.openChanged(key, true),
      RequestedClose: () => input.openChanged(key, false),
      Picked: ({ value, checked }) => input.toggled(value, checked === true),
      Highlighted: () => undefined,
      RequestedQuery: () => undefined,
      Settled: () => undefined,
    },
    view: (menu) =>
      h.div.class("contents").children(
        menu
          .trigger({
            element: Button(h, { variant, size: "sm", element: h.button.attr("id", triggerId) }),
          })
          .attr("data-slot", "data-table-column-toggle")
          .children(
            SlidersHorizontal(h, {
              element: h.svg.attrs({ "aria-hidden": "true", "data-icon": "inline-start" }),
            }),
            label ?? input.strings.format("columns")
          ),
        menu.backdrop(h.div),
        menu.content(
          {},
          ...hideable.map(({ column, content }) =>
            menu.checkboxItemRow({ element: h.div.key(column.id), value: column.id }).children(content)
          )
        )
      ),
  });
};
