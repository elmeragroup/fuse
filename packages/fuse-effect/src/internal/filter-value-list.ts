import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Mount from "effect/ui/Mount";
import type * as View from "effect/ui/View";

/**
 * What DataTableFilter's value lists and operator lists read: a list's order and the rows it shows,
 * a value's count, and a field's operators with their labels. The add menu, the bar and the editors
 * share them.
 */
import { dataTableFilterSlots as slots } from "@elmeragroup/fuse-core/components/data-table-filter/data-table-filter-variants";
import { operatorMenu } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import type {
  FilterOperator,
  FilterValue,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import {
  currentOrder,
  listSource,
  matchOptions,
  OPTION_LIMIT,
  snapshotOrder,
} from "@elmeragroup/fuse-core/components/data-table-filter/option-list";
import type { ListField, OptionOrder } from "@elmeragroup/fuse-core/components/data-table-filter/option-list";
import { numberFormat } from "@elmeragroup/fuse-core/internal/intl-cache";

import { Select } from "../select";
import type { SelectParts } from "../select";
import type { FilterContext } from "./filter-context";
import type { Field, FilterIcon } from "./filter-fields";
import { Intent } from "./filter-state";
import type { Session } from "./filter-state";

/**
 * The count of rows that hold a value, beside its label, hidden from assistive technology, so the
 * value's name stays its label.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param ctx - The render's context.
 * @param count - The count.
 * @returns The count's span.
 */
export const drawCount = <Row, Msg>(ctx: FilterContext<Row, Msg>, count: number) =>
  ctx.h.span
    .attrs({ "aria-hidden": "true", "data-slot": "data-table-filter-count" })
    .class(slots.count())
    .children(numberFormat(ctx.locale).format(count));

/** A value as an order entry. */
const byValue = (value: string) => ({ value });

/**
 * A value list's order and the rows it shows for its search: the values picked as it opened first,
 * then the rest, in config order or by count, the first 50 matches. An open list keeps the order it
 * took as it opened, and its counts stay live.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param ctx - The render's context.
 * @param fieldId - The field's id.
 * @param field - The list field.
 * @param session - The list's session, or what an opening would pin and search.
 * @returns The order, the rows, and whether the order is the one the list took as it opened.
 */
export const valueListOf = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  fieldId: string,
  field: ListField<FilterIcon>,
  session: Pick<Session, "pinned" | "valueQuery" | "order">
) => {
  const source = listSource(field, { yes: ctx.format("yes"), no: ctx.format("no") });
  // The order taken as the list opened, the pinned values and the rest each in their places then,
  // over the field's current options: their current labels, a new option after the rest, and one
  // the field no longer offers left out.
  const taken = session.order;
  const order: OptionOrder<FilterIcon> =
    taken === null
      ? snapshotOrder(source, session.pinned, ctx.facets.counts(fieldId))
      : currentOrder({ pinned: taken.pinned.map(byValue), rest: taken.rest.map(byValue) }, source.options);
  return {
    order,
    taken: session.order !== null,
    matches: matchOptions(order, session.valueQuery, ctx.contains, OPTION_LIMIT),
  };
};

/**
 * Sends an open list's order once, as the list mounts, so `update` keeps it while the list stays
 * open, as React Fuse's list takes its order in its first render.
 */
export const TakeListOrder = Mount.makeStream(
  "Fuse.DataTableFilter.TakeListOrder",
  { args: { pinned: Schema.Array(Schema.String), rest: Schema.Array(Schema.String) } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a builder's mount has no node type, and this mount reads only its args
  (_node: unknown, args) => Stream.make(args)
);

/**
 * The mount that sends an open list's order, or none once `update` holds it.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param ctx - The render's context.
 * @param fieldId - The field's id.
 * @param list - The list's order and whether it is the one taken as the list opened.
 * @returns The mount, or `undefined`.
 */
export const takeListOrder = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  fieldId: string,
  list: { readonly order: OptionOrder<FilterIcon>; readonly taken: boolean }
) =>
  list.taken
    ? undefined
    : TakeListOrder({ pinned: valuesOf(list.order.pinned), rest: valuesOf(list.order.rest) }).pipe(
        Mount.map(({ pinned, rest }) =>
          ctx.toMsg(Intent.ListOrderTaken({ fieldId, pinned: [...pinned], rest: [...rest] }))
        )
      );

/** The values of an order's entries. */
const valuesOf = (options: ReadonlyArray<{ readonly value: string }>) =>
  options.map((option) => option.value);

/** What an operator list takes. */
export type OperatorSelectOptions<Row, Msg> = {
  /** The Select's key among the view's components. */
  readonly key: string;
  /** The field. */
  readonly field: Field<Row>;
  /** The field's id, which `formatOperator` receives. */
  readonly fieldId: string;
  /** The applied filter, if any. */
  readonly filter: FilterValue | undefined;
  /** The list's current operator. */
  readonly operator: FilterOperator;
  /** Whether the list shows. */
  readonly open: boolean;
  /** Which edge of the trigger the list lines up with. */
  readonly align: "start" | "end";
  /** Whether the trigger takes no press. */
  readonly disabled: boolean;
  /** What a request to open or close the list sends. A request to close a closed list sends nothing. */
  readonly openChanged: (open: boolean) => Msg;
  /** What a pick sends. */
  readonly picked: (operator: FilterOperator) => Msg;
  /** Draws what the Select goes around, with the list and the Select's parts. */
  readonly view: (
    list: View.Content<Msg, never> | null,
    select: SelectParts<Msg>
  ) => View.Content<Msg, never>;
};

/**
 * A field's operator list as the kit's Select: the operators core's `operatorMenu` offers, with
 * their labels. An operator the config has since left out stays the current choice, as React Fuse's
 * `useOperatorItems` keeps it. The list draws while it shows, before what `view` draws, a hidden
 * manual popover that takes no room. It does not trap the page, so a table stays scrollable.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param ctx - The render's context.
 * @param options - The list's field, operator, state and messages.
 * @returns The Select.
 */
export const drawOperatorSelect = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  options: OperatorSelectOptions<Row, Msg>
) => {
  const { h } = ctx;
  const { field, fieldId } = options;
  const items = operatorMenu(field, options.filter, options.operator).map((operator) => ({
    value: operator,
    label: ctx.formatOperator(operator, field.kind, fieldId),
  }));
  return Select(h, {
    key: options.key,
    props: {
      open: options.open,
      value: options.operator,
      items,
      modal: false,
      alignItemWithTrigger: false,
      align: options.align,
      disabled: options.disabled,
    },
    onEmit: {
      RequestedOpen: () => options.openChanged(true),
      RequestedClose: () => (options.open ? options.openChanged(false) : undefined),
      Picked: ({ value }) => {
        const picked = items.find((item) => item.value === value);
        return picked === undefined ? undefined : options.picked(picked.value);
      },
      Settled: () => undefined,
    },
    view: (select) =>
      options.view(
        select.mounted
          ? select.content(
              {},
              ...items.map((item) => select.itemRow({ element: h.div.key(item.value), value: item.value }))
            )
          : null,
        select
      ),
  });
};
