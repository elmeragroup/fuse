// The DataTableFilter row: the docs' Toggle demo, narrowed to its "My orders" toggle. Parity, looks
// and the gallery mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import * as DataTableFilter from "@elmeragroup/fuse-effect/data-table-filter";
import { User } from "@elmeragroup/fuse-effect/icons";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** One order: every third is the user's. */
export type Order = { readonly id: string; readonly mine: boolean };

/** The Toggle demo's twelve orders. */
export const ORDERS: ReadonlyArray<Order> = Array.from({ length: 12 }, (_, index) => ({
  id: `ORD-${String(4001 + index)}`,
  mine: index % 3 === 0,
}));

const FIELDS = DataTableFilter.fields<Order>()({
  mine: { kind: "boolean", label: "My orders", icon: User, toggle: true },
});

/** The toggle on, as the demo starts. */
export const MINE_ON = [{ id: "mine", value: { kind: "boolean", operator: "is", values: [true] } }] as const;

const FilterMessage = UiSchema.TaggedEnum({ Filter: { intent: DataTableFilter.Intent } });

const DataTableFilterFixture = Html.component({
  name: "DataTableFilterFixture",
  model: Schema.Struct({ filter: DataTableFilter.State }),
  message: FilterMessage,
}).make({
  init: () => ({ filter: DataTableFilter.makeState(FIELDS, MINE_ON) }),
  update: {
    Filter: ($, { intent }) =>
      $.evolve({ filter: DataTableFilter.update(FIELDS, $.model.filter, intent).state }),
  },
  view: (h, model) => {
    const { rows, facets } = DataTableFilter.derive(FIELDS, ORDERS, model.filter);
    return h.div.class("flex w-full min-w-0 flex-col gap-4").children(
      DataTableFilter.view(
        h,
        {
          fields: FIELDS,
          state: model.filter,
          facets,
          toMsg: (intent) => FilterMessage.Filter({ intent }),
          locale: "en-US",
        },
        (parts) => parts.bar({ label: "Order filters" })
      ),
      h.output
        .class("text-sm text-muted-foreground tabular-nums")
        .children(`${String(rows.length)} of ${String(ORDERS.length)} orders`)
    );
  },
});

/**
 * Mounts the Toggle demo.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountDataTableFilter = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(DataTableFilterFixture, {}, container, { key }), parent);
