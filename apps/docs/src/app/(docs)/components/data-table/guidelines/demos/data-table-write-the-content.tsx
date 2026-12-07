"use client";

import type { ReactElement } from "react";

import { rowSelectionFeature, tableFeatures } from "@tanstack/react-table";

import { createFuseTableHook } from "@elmeragroup/fuse/data-table";

type Invoice = {
  readonly id: string;
  readonly customer: string;
  readonly amount: number;
};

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

export function DataTableWriteTheContent() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DataTableEmptyExample label="Invoices, a good empty row" empty="No invoices this month." />
        </div>
        <figcaption className="text-sm">Do</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DataTableEmptyExample label="Invoices, a vague empty row" empty="No data" />
        </div>
        <figcaption className="text-sm">Don&apos;t</figcaption>
      </figure>
    </div>
  );
}
