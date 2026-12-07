import type { ReactElement } from "react";

import {
  columnFacetingFeature,
  columnFilteringFeature,
  createColumnHelper,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";

import {
  createDataTableFilterFn,
  DataTableFilter,
  defineFilterFields,
} from "@elmeragroup/fuse/data-table-filter";
import { User } from "@elmeragroup/fuse/icons";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { MINE_ON, ORDERS } from "../effect/data-table-filter";
import type { Order } from "../effect/data-table-filter";
import { renderIn } from "../render-in";

// React Fuse drawing the docs' Toggle demo narrowed to its "My orders" toggle, as
// `../effect/data-table-filter.ts` draws it.

const ORDER_FILTERS = defineFilterFields<Order>()({
  mine: { kind: "boolean", label: "My orders", icon: <User />, toggle: true },
});

const features = tableFeatures({
  columnFilteringFeature,
  columnFacetingFeature,
  filteredRowModel: createFilteredRowModel(),
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  filterFns: { dataTableFilter: createDataTableFilterFn({ timeZone: "Europe/Oslo" }) },
});

const columns = createColumnHelper<typeof features, Order>();
const COLUMNS = columns.columns([columns.accessor("mine", {})]);

const ROWS: Order[] = [...ORDERS];

function ToggleDemo(): ReactElement {
  const table = useTable({
    features,
    columns: COLUMNS,
    data: ROWS,
    defaultColumn: { filterFn: "dataTableFilter" },
    getRowId: (order) => order.id,
    initialState: { columnFilters: MINE_ON.map((entry) => ({ ...entry })) },
  });
  return (
    <DataTableFilter.Root table={table} fields={ORDER_FILTERS} timeZone="Europe/Oslo">
      <div className="flex w-full min-w-0 flex-col gap-4">
        <DataTableFilter.Bar aria-label="Order filters" />
        <DataTableFilter.Content />
        <output className="text-sm text-muted-foreground tabular-nums">
          {table.getRowModel().rows.length} of {ORDERS.length} orders
        </output>
      </div>
    </DataTableFilter.Root>
  );
}

/**
 * Renders React Fuse's Toggle demo, as `mountDataTableFilter` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderDataTableFilterOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <LocaleProvider locale="en-US">
      <ToggleDemo />
    </LocaleProvider>,
    theme
  );
