/**
 * DataTableFilter's values footer: Select all, Clear all and Done under a value list, in a value
 * submenu of the add menu and in a chip's option editor alike. Picks apply live, so the footer holds
 * no draft and offers no Cancel.
 */
import { dataTableFilterSlots as slots } from "@elmeragroup/fuse-core/components/data-table-filter/data-table-filter-variants";
import { firstOperator } from "@elmeragroup/fuse-core/components/data-table-filter/filter-fields";
import {
  allowsManyValues,
  canAddOptionValues,
  findFilter,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import {
  currentOrder,
  pickedValues,
  unpickedMatches,
} from "@elmeragroup/fuse-core/components/data-table-filter/option-list";
import type { ListField, OptionOrder } from "@elmeragroup/fuse-core/components/data-table-filter/option-list";

import { Button } from "../button";
import type { FilterContext, ValuesFooterAction } from "./filter-context";
import type { FilterIcon } from "./filter-fields";
import { Intent } from "./filter-state";
import type { Session } from "./filter-state";

/** The actions a footer draws when its options name none. */
const ALL_ACTIONS: ReadonlyArray<ValuesFooterAction> = ["selectAll", "clearValues", "done"];

/** What a footer reads from its value list. */
export type FooterList = {
  readonly fieldId: string;
  readonly field: ListField<FilterIcon>;
  /** The list's order, taken as it opened. */
  readonly order: OptionOrder<FilterIcon>;
  readonly session: Session;
};

/**
 * Whether a field's value lists draw the footer: the view has one, and its `fields` name this field
 * or are left out.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param ctx - The render's context.
 * @param fieldId - The field's id.
 * @returns Whether the footer draws.
 */
export const hasValuesFooter = <Row, Msg>(ctx: FilterContext<Row, Msg>, fieldId: string): boolean =>
  ctx.valuesFooter !== undefined &&
  (ctx.valuesFooter.fields === undefined || ctx.valuesFooter.fields.includes(fieldId));

/**
 * The footer of one value list, or nothing when the view has none or its `fields` leave this
 * field out.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param ctx - The render's context.
 * @param list - The value list.
 * @returns The footer, or `null`.
 */
export const drawValuesFooter = <Row, Msg>(ctx: FilterContext<Row, Msg>, list: FooterList) => {
  const options = ctx.valuesFooter;
  if (options === undefined || !hasValuesFooter(ctx, list.fieldId)) return null;
  const { h, toMsg } = ctx;
  const { fieldId, field } = list;
  const labelOf = (action: ValuesFooterAction, key: "selectAll" | "clearValues" | "done") =>
    options.labels?.[action] ?? ctx.format(key);
  const applied = findFilter(ctx.filters, fieldId);
  const actionButton = (action: ValuesFooterAction) => {
    switch (action) {
      case "selectAll": {
        // A field that never holds two values leaves it out. One whose current operator cannot,
        // while another of its operators could, shows it disabled, so the row never shifts.
        if (field.kind === "boolean" || !allowsManyValues(field)) return null;
        const picked = pickedValues(field, applied);
        const pickedSet = new Set(picked);
        const query = list.session.valueQuery;
        // Two unpicked matches among the field's current options tell the count's form apart: the
        // model's operators differ only between none, one and more. The walk stops at the second.
        const sample = unpickedMatches(
          { pinned: [], rest: field.options },
          query,
          ctx.contains,
          pickedSet,
          2
        );
        const writable =
          sample.length > 0 &&
          canAddOptionValues(ctx.filters, fieldId, field, sample.length, firstOperator(field));
        const face = (button: ReturnType<typeof Button<Msg>>) =>
          button
            .key(action)
            .attr("data-slot", "data-table-filter-select-all")
            .children(labelOf(action, "selectAll"));
        if (!writable) {
          return face(
            Button(h, {
              variant: "ghost",
              size: "sm",
              props: { disabled: true, focusableWhenDisabled: true },
            })
          );
        }
        // The press collects every match, in the list's order over the field's current options, so
        // options added while the list is open are in scope and removed ones are not. A keystroke
        // walks no further than the check above.
        return face(Button(h, { variant: "ghost", size: "sm" })).on("click", () => {
          const scope = currentOrder(list.order, field.options);
          const added = unpickedMatches(scope, query, ctx.contains, pickedSet, Number.POSITIVE_INFINITY);
          return toMsg(
            Intent.OptionsSet({ fieldId, values: [...picked, ...added.map((option) => option.value)] })
          );
        });
      }
      case "clearValues":
        return Button(h, {
          variant: "ghost",
          size: "sm",
          props: { disabled: applied === undefined, focusableWhenDisabled: true },
          onPress: toMsg(Intent.ValuesCleared({ fieldId })),
        })
          .key(action)
          .attr("data-slot", "data-table-filter-clear-values")
          .children(labelOf(action, "clearValues"));
      case "done":
        return Button(h, {
          variant: "ghost",
          size: "sm",
          props: { focusableWhenDisabled: true },
          onPress: toMsg(Intent.OpenChanged({ open: null })),
          element: h.button.class(slots.done()),
        })
          .key(action)
          .attr("data-slot", "data-table-filter-done")
          .children(labelOf(action, "done"));
    }
  };
  // The host sends a key only to the innermost element with a handler for it, so the footer's own
  // handlers keep its keys from the kit menu's popup, which takes Enter and Space for its items and
  // cancels them. The browser's default then presses the focused button, as Base UI's menu leaves a
  // button's keys alone in React Fuse. Escape goes back a step, as the popup would have taken it.
  return h.div
    .attr("data-slot", "data-table-filter-values-footer")
    .class(slots.valuesFooter())
    .on(
      "keydown",
      ({ key }) => {
        if (key !== "Escape") return undefined;
        return list.session.kind === "field"
          ? toMsg(Intent.OpenChanged({ open: { kind: "add" } }))
          : toMsg(Intent.OpenChanged({ open: null }));
      },
      // Cancels only the Escape it takes, so the kit's menu leaves it alone.
      { preventDefault: true }
    )
    .on("keyup", () => undefined)
    .children((options.actions ?? ALL_ACTIONS).map(actionButton));
};
