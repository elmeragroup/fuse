"use client";

import { useMemo, useState } from "react";
import type { ReactElement } from "react";

import {
  createPaginatedRowModel,
  functionalUpdate,
  rowPaginationFeature,
  tableFeatures,
} from "@tanstack/react-table";
import type { PaginationState } from "@tanstack/react-table";

import { createFuseTableHook } from "@elmeragroup/fuse/data-table";

type Invoice = {
  readonly id: string;
  readonly customer: string;
  readonly amount: number;
};

const paged = createFuseTableHook({
  features: tableFeatures({ rowPaginationFeature, paginatedRowModel: createPaginatedRowModel() }),
  getRowId: (invoice: Invoice) => invoice.id,
});

const pageColumns = paged.createAppColumnHelper<Invoice>();

const PAGE_COLUMNS = pageColumns.columns([
  pageColumns.accessor("id", { header: "Invoice", cell: ({ cell }) => <cell.TextCell /> }),
  pageColumns.accessor("customer", { header: "Customer", cell: ({ cell }) => <cell.TextCell /> }),
  pageColumns.accessor("amount", {
    header: "Amount",
    cell: ({ cell }) => <cell.CurrencyCell currency="NOK" />,
  }),
]);

const CUSTOMERS = ["Aurora Bakeri", "Fjellstue AS", "Havbris", "Nordlys Kafé", "Solsikke Barnehage"];

// Module-level rows: TanStack resets the page index whenever `data` changes identity.
const MANY_INVOICES: Invoice[] = Array.from({ length: 23 }, (_, index) => ({
  id: `INV-${String(1001 + index)}`,
  customer: CUSTOMERS[index % CUSTOMERS.length] ?? "Aurora Bakeri",
  amount: 450 + ((index * 1375) % 9000),
}));

/** 23 invoices, five a page, on page 2: the status names the page and the total. */
function DataTableKnownTotal(): ReactElement {
  const table = paged.useAppTable({
    columns: PAGE_COLUMNS,
    data: MANY_INVOICES,
    initialState: { pagination: { pageIndex: 1, pageSize: 5 } },
  });
  return (
    <table.AppTable>
      <div className="flex w-full flex-col gap-4">
        <table.Content aria-label="Invoices, five a page" />
        <table.Pagination pageSizes={[5, 10, 25]} />
      </div>
    </table.AppTable>
  );
}

const serverPaged = createFuseTableHook({
  features: tableFeatures({ rowPaginationFeature }),
  manualPagination: true,
  pageCount: -1,
  getRowId: (invoice: Invoice) => invoice.id,
});

const serverColumns = serverPaged.createAppColumnHelper<Invoice>();

const SERVER_COLUMNS = serverColumns.columns([
  serverColumns.accessor("id", { header: "Invoice", cell: ({ cell }) => <cell.TextCell /> }),
  serverColumns.accessor("customer", { header: "Customer", cell: ({ cell }) => <cell.TextCell /> }),
  serverColumns.accessor("amount", {
    header: "Amount",
    cell: ({ cell }) => <cell.CurrencyCell currency="NOK" />,
  }),
]);

/** The rows a server returns for one page, and whether more follow. */
type ServerPage = { readonly rows: Invoice[]; readonly hasMore: boolean };

/** One page from a server that cannot count its rows, so the table never learns the total. */
function serverPage({ pageIndex, pageSize }: PaginationState): ServerPage {
  const start = pageIndex * pageSize;
  return {
    rows: MANY_INVOICES.slice(start, start + pageSize),
    hasMore: start + pageSize < MANY_INVOICES.length,
  };
}

/** A server that cannot count its rows, on page 2: the status names the page only. */
function DataTableUnknownTotal(): ReactElement {
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 1, pageSize: 10 });
  // A new page is new data, which TanStack would read as a reset on every render without the memo.
  const page = useMemo(() => serverPage(pagination), [pagination]);
  const table = serverPaged.useAppTable({
    columns: SERVER_COLUMNS,
    data: page.rows,
    state: { pagination },
    // The state owner resets to the first page when the page size changes.
    onPaginationChange: (updater) => {
      setPagination((previous) => {
        const next = functionalUpdate(updater, previous);
        return next.pageSize === previous.pageSize ? next : { ...next, pageIndex: 0 };
      });
    },
  });
  return (
    <table.AppTable>
      <div className="flex w-full flex-col gap-4">
        <table.Content aria-label="Invoices from the server" />
        <table.Pagination total={{ kind: "unknown", hasMore: page.hasMore }} />
      </div>
    </table.AppTable>
  );
}

export function DataTablePages() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DataTableKnownTotal />
        </div>
        <figcaption className="text-sm">The total is known</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DataTableUnknownTotal />
        </div>
        <figcaption className="text-sm">The server only says whether more follow</figcaption>
      </figure>
    </div>
  );
}
