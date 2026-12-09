"use client";

import type { ReactElement } from "react";

import {
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
} from "@tanstack/react-table";

import { actionsColumn, createFuseTableHook, selectColumn } from "@elmeragroup/fuse/data-table";
import { DropdownMenu } from "@elmeragroup/fuse/dropdown-menu";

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

/** The labels the Columns menu shows for the columns people may hide. */
const COLUMN_LABELS = new Map([
  ["customer", "Customer"],
  ["amount", "Amount"],
]);

const columnLabel = (column: { id: string }): string => COLUMN_LABELS.get(column.id) ?? column.id;

// Every feature the anatomy shows, in one table.
const full = createFuseTableHook({
  features: tableFeatures({
    columnSizingFeature,
    columnResizingFeature,
    columnVisibilityFeature,
    rowSelectionFeature,
    rowSortingFeature,
    sortedRowModel: createSortedRowModel(),
    sortFns,
    rowPaginationFeature,
    paginatedRowModel: createPaginatedRowModel(),
  }),
  enableSortingRemoval: false,
  getRowId: (invoice: Invoice) => invoice.id,
});

const fullColumns = full.createAppColumnHelper<Invoice>();

const FULL_COLUMNS = fullColumns.columns([
  selectColumn(fullColumns, { getRowLabel: (invoice) => `Select invoice ${invoice.id}` }),
  fullColumns.accessor("id", {
    header: "Invoice",
    enableHiding: false,
    enableResizing: false,
    size: 120,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  fullColumns.accessor("customer", {
    header: ({ header }) => (
      <>
        <header.SortButton>Customer</header.SortButton>
        <header.ResizeHandle columnName="Customer" />
      </>
    ),
    size: 180,
    minSize: 120,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  fullColumns.accessor("amount", {
    header: ({ header }) => <header.SortButton>Amount</header.SortButton>,
    size: 140,
    cell: ({ cell }) => <cell.CurrencyCell currency="NOK" />,
  }),
  actionsColumn(fullColumns, {
    getRowName: (invoice) => `invoice ${invoice.id}`,
    items: () => (
      <>
        <DropdownMenu.Item>Open</DropdownMenu.Item>
        <DropdownMenu.Item>Download PDF</DropdownMenu.Item>
      </>
    ),
  }),
]);

/** Every part of a data table: the Columns menu, sorting, resizing, selection, actions and pages. */
function DataTableAnatomyExample(): ReactElement {
  const table = full.useAppTable({
    columns: FULL_COLUMNS,
    data: INVOICES,
    initialState: {
      sorting: [{ id: "amount", desc: false }],
      rowSelection: { "INV-1001": true },
      pagination: { pageIndex: 0, pageSize: 10 },
    },
  });
  return (
    <table.AppTable>
      <div className="flex w-full flex-col gap-4">
        <div className="flex justify-end">
          <table.ColumnToggle getLabel={columnLabel} />
        </div>
        <table.Content aria-label="Invoices" />
        <table.Pagination />
      </div>
    </table.AppTable>
  );
}

export function DataTableAnatomy() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DataTableAnatomyExample />
        </div>
        <figcaption className="text-sm">
          Sorted by amount, smallest first. The second row is selected and takes a muted fill.
        </figcaption>
      </figure>
    </div>
  );
}
