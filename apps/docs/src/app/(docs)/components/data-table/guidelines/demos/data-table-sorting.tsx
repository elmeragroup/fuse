"use client";

import type { ReactElement } from "react";

import { createSortedRowModel, rowSortingFeature, sortFns, tableFeatures } from "@tanstack/react-table";

import { createFuseTableHook } from "@elmeragroup/fuse/data-table";

type Invoice = {
  readonly id: string;
  readonly customer: string;
  readonly amount: number;
};

const INVOICES: Invoice[] = [
  { id: "INV-1001", customer: "Aurora Bakeri", amount: 1240 },
  { id: "INV-1002", customer: "Fjellstue AS", amount: 890 },
  { id: "INV-1003", customer: "Havbris", amount: 2110 },
];

const sortable = createFuseTableHook({
  features: tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel(), sortFns }),
  enableSortingRemoval: false,
  getRowId: (invoice: Invoice) => invoice.id,
});

const sortColumns = sortable.createAppColumnHelper<Invoice>();

const SORT_COLUMNS = sortColumns.columns([
  sortColumns.accessor("id", { header: "Invoice", cell: ({ cell }) => <cell.TextCell /> }),
  sortColumns.accessor("customer", {
    header: ({ header }) => <header.SortButton>Customer</header.SortButton>,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  sortColumns.accessor("amount", {
    header: ({ header }) => <header.SortButton>Amount</header.SortButton>,
    cell: ({ cell }) => <cell.CurrencyCell currency="NOK" />,
  }),
]);

/** Customer and Amount sort; Invoice does not. */
function DataTableSortingExample(): ReactElement {
  const table = sortable.useAppTable({ columns: SORT_COLUMNS, data: INVOICES });
  return (
    <table.AppTable>
      <table.Content aria-label="Invoices by customer and amount" />
    </table.AppTable>
  );
}

export function DataTableSorting() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DataTableSortingExample />
        </div>
        <figcaption className="text-sm">
          Customer and Amount sort. Invoice cannot, so it shows its plain name.
        </figcaption>
      </figure>
    </div>
  );
}
