"use client";

import type { ReactElement } from "react";

import { rowSelectionFeature, tableFeatures } from "@tanstack/react-table";

import { createFuseTableHook, selectColumn } from "@elmeragroup/fuse/data-table";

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

const NO_INVOICES: Invoice[] = [];

const plain = createFuseTableHook({
  features: tableFeatures({ rowSelectionFeature }),
  getRowId: (invoice: Invoice) => invoice.id,
});

const plainColumns = plain.createAppColumnHelper<Invoice>();

const PLAIN_COLUMNS = plainColumns.columns([
  plainColumns.accessor("id", { header: "Invoice", cell: ({ cell }) => <cell.TextCell /> }),
  plainColumns.accessor("customer", { header: "Customer", cell: ({ cell }) => <cell.TextCell /> }),
  plainColumns.accessor("amount", {
    header: "Amount",
    cell: ({ cell }) => <cell.CurrencyCell currency="NOK" />,
  }),
]);

/** A table still waiting for its first rows. */
function DataTableLoadingExample(): ReactElement {
  const table = plain.useAppTable({ columns: PLAIN_COLUMNS, data: NO_INVOICES });
  return (
    <table.AppTable>
      <table.Content aria-label="Invoices loading" loading />
    </table.AppTable>
  );
}

type EmptyProps = {
  /** The empty row's words. */
  empty: string;
  /** The table's name. */
  label: string;
};

/** A table with no rows, and the words its empty row says. */
function DataTableEmptyExample({ empty, label }: EmptyProps): ReactElement {
  const table = plain.useAppTable({ columns: PLAIN_COLUMNS, data: NO_INVOICES });
  return (
    <table.AppTable>
      <table.Content aria-label={label} empty={empty} />
    </table.AppTable>
  );
}

const SELECT_COLUMNS = plainColumns.columns([
  selectColumn(plainColumns, { getRowLabel: (invoice) => `Select invoice ${invoice.id}` }),
  ...PLAIN_COLUMNS,
]);

/** One selected row. */
function DataTableSelectedExample(): ReactElement {
  const table = plain.useAppTable({
    columns: SELECT_COLUMNS,
    data: INVOICES,
    initialState: { rowSelection: { "INV-1001": true } },
  });
  return (
    <table.AppTable>
      <table.Content aria-label="Invoices to select" />
    </table.AppTable>
  );
}

export function DataTableStates() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DataTableLoadingExample />
        </div>
        <figcaption className="text-sm">Loading</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DataTableEmptyExample label="Invoices this month" empty="No invoices this month." />
        </div>
        <figcaption className="text-sm">Empty</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DataTableSelectedExample />
        </div>
        <figcaption className="text-sm">Selected</figcaption>
      </figure>
    </div>
  );
}
