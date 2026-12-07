import type { ReactElement } from "react";

import {
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
} from "@tanstack/react-table";

import { createFuseTableHook } from "@elmeragroup/fuse/data-table";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { INVOICES, NO_INVOICES_TEXT, PAGE_SIZES, PAGED_INVOICES, READINGS } from "../effect/data-table";
import type { DataTableFixtureOptions, Invoice, Reading } from "../effect/data-table";
import { renderIn } from "../render-in";

// React Fuse drawing the docs' DataTable demos, as `../effect/data-table.ts` draws them.

// Stable lists: TanStack rebuilds the row model whenever `data` changes identity.
const INVOICE_ROWS: Invoice[] = [...INVOICES];
const PAGED_ROWS: Invoice[] = [...PAGED_INVOICES];
const READING_ROWS: Reading[] = [...READINGS];
const NO_ROWS: Invoice[] = [];

const plain = createFuseTableHook({
  features: tableFeatures({}),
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

const sorted = createFuseTableHook({
  features: tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel(), sortFns }),
  enableSortingRemoval: false,
  getRowId: (invoice: Invoice) => invoice.id,
});
const sortedColumns = sorted.createAppColumnHelper<Invoice>();
const SORTED_COLUMNS = sortedColumns.columns([
  sortedColumns.accessor("id", { header: "Invoice", cell: ({ cell }) => <cell.TextCell /> }),
  sortedColumns.accessor("customer", {
    header: ({ header }) => <header.SortButton>Customer</header.SortButton>,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  sortedColumns.accessor("amount", {
    header: ({ header }) => <header.SortButton>Amount</header.SortButton>,
    cell: ({ cell }) => <cell.CurrencyCell currency="NOK" />,
  }),
]);

const paged = createFuseTableHook({
  features: tableFeatures({ rowPaginationFeature, paginatedRowModel: createPaginatedRowModel() }),
  getRowId: (invoice: Invoice) => invoice.id,
});
const pagedColumns = paged.createAppColumnHelper<Invoice>();
const PAGED_COLUMNS = pagedColumns.columns([
  pagedColumns.accessor("id", { header: "Invoice", cell: ({ cell }) => <cell.TextCell /> }),
  pagedColumns.accessor("customer", { header: "Customer", cell: ({ cell }) => <cell.TextCell /> }),
  pagedColumns.accessor("amount", {
    header: "Amount",
    cell: ({ cell }) => <cell.CurrencyCell currency="NOK" />,
  }),
  pagedColumns.accessor("due", {
    header: "Due",
    cell: ({ cell }) => <cell.DateCell timeZone="Europe/Oslo" />,
  }),
]);

const server = createFuseTableHook({
  features: tableFeatures({ rowPaginationFeature }),
  manualPagination: true,
  pageCount: -1,
});
const serverColumns = server.createAppColumnHelper<Reading>();
const SERVER_COLUMNS = serverColumns.columns([
  serverColumns.accessor("meter", { header: "Meter", cell: ({ cell }) => <cell.TextCell /> }),
  serverColumns.accessor("kwh", {
    header: "kWh",
    cell: ({ cell }) => <cell.NumberCell maximumFractionDigits={1} />,
  }),
  serverColumns.accessor("readAt", {
    header: "Read at",
    cell: ({ cell }) => <cell.DateTimeCell timeZone="Europe/Oslo" />,
  }),
]);

function PlainTable({
  data,
  loading,
  empty,
}: {
  data: Invoice[];
  loading: boolean;
  empty: string;
}): ReactElement {
  const table = plain.useAppTable({ columns: PLAIN_COLUMNS, data });
  return (
    <div>
      <table.AppTable>
        <table.Content aria-label="Invoices" loading={loading} empty={empty} />
      </table.AppTable>
    </div>
  );
}

function SortedTable(): ReactElement {
  const table = sorted.useAppTable({ columns: SORTED_COLUMNS, data: INVOICE_ROWS });
  return (
    <div>
      <table.AppTable>
        <table.Content aria-label="Invoices" />
      </table.AppTable>
    </div>
  );
}

function PagedTable(): ReactElement {
  const table = paged.useAppTable({
    columns: PAGED_COLUMNS,
    data: PAGED_ROWS,
    initialState: { pagination: { pageIndex: 0, pageSize: 5 } },
  });
  return (
    <table.AppTable>
      <div className="flex flex-col gap-4">
        <table.Content aria-label="Invoices" />
        <table.Pagination pageSizes={PAGE_SIZES} />
      </div>
    </table.AppTable>
  );
}

function ServerTable(): ReactElement {
  const table = server.useAppTable({
    columns: SERVER_COLUMNS,
    data: READING_ROWS,
    initialState: { pagination: { pageIndex: 0, pageSize: 10 } },
  });
  return (
    <table.AppTable>
      <div className="flex flex-col gap-4">
        <table.Content aria-label="Meter readings" />
        <table.Pagination total={{ kind: "unknown", hasMore: true }} />
      </div>
    </table.AppTable>
  );
}

function Demo({ demo }: DataTableFixtureOptions): ReactElement {
  switch (demo) {
    case "default":
      return <PlainTable data={INVOICE_ROWS} loading={false} empty="No results." />;
    case "sorting":
      return <SortedTable />;
    case "pagination":
      return <PagedTable />;
    case "server":
      return <ServerTable />;
    case "loading":
      return <PlainTable data={NO_ROWS} loading empty="No results." />;
    case "empty":
      return <PlainTable data={NO_ROWS} loading={false} empty={NO_INVOICES_TEXT} />;
  }
}

/**
 * Renders React Fuse's DataTable demo, as `mountDataTable` draws the adapter's.
 *
 * @param options - The demo.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderDataTableOracle = (options: DataTableFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <LocaleProvider locale="en-US">
      <Demo {...options} />
    </LocaleProvider>,
    theme
  );
