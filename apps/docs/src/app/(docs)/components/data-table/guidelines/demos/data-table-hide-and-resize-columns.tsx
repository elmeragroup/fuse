"use client";

import type { ReactElement } from "react";

import {
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  tableFeatures,
} from "@tanstack/react-table";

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

/** The labels the Columns menu shows for the columns people may hide. */
const COLUMN_LABELS = new Map([
  ["customer", "Customer"],
  ["amount", "Amount"],
]);

const columnLabel = (column: { id: string }): string => COLUMN_LABELS.get(column.id) ?? column.id;

const sized = createFuseTableHook({
  features: tableFeatures({ columnSizingFeature, columnResizingFeature, columnVisibilityFeature }),
  getRowId: (invoice: Invoice) => invoice.id,
});

const sizeColumns = sized.createAppColumnHelper<Invoice>();

const SIZE_COLUMNS = sizeColumns.columns([
  sizeColumns.accessor("id", {
    header: "Invoice",
    enableHiding: false,
    enableResizing: false,
    size: 120,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  sizeColumns.accessor("customer", {
    header: ({ header }) => (
      <>
        Customer
        <header.ResizeHandle columnName="Customer" />
      </>
    ),
    size: 180,
    minSize: 96,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  sizeColumns.accessor("amount", {
    header: ({ header }) => (
      <>
        Amount
        <header.ResizeHandle columnName="Amount" />
      </>
    ),
    size: 140,
    minSize: 96,
    cell: ({ cell }) => <cell.CurrencyCell currency="NOK" />,
  }),
]);

/** A Columns menu that leaves Invoice out, and resize handles on Customer and Amount. */
function DataTableColumnsExample(): ReactElement {
  const table = sized.useAppTable({ columns: SIZE_COLUMNS, data: INVOICES });
  return (
    <table.AppTable>
      <div className="flex w-full flex-col gap-4">
        <div className="flex justify-end">
          <table.ColumnToggle getLabel={columnLabel} />
        </div>
        <table.Content aria-label="Invoices with adjustable columns" />
      </div>
    </table.AppTable>
  );
}

export function DataTableHideAndResizeColumns() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DataTableColumnsExample />
        </div>
        <figcaption className="text-sm">
          Invoice stays out of the Columns menu and keeps its width. Customer and Amount can be hidden and
          resized.
        </figcaption>
      </figure>
    </div>
  );
}
