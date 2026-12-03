"use client";

import { useMemo, useState } from "react";

import {
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
} from "@tanstack/react-table";

import { Badge } from "@elmeragroup/fuse/badge";
import { Button } from "@elmeragroup/fuse/button";
import { actionsColumn, createFuseTableHook } from "@elmeragroup/fuse/data-table";
import { DropdownMenu } from "@elmeragroup/fuse/dropdown-menu";
import { Empty } from "@elmeragroup/fuse/empty";
import { SearchField } from "@elmeragroup/fuse/search-field";

import { AnatomyMarker } from "../../../../../components/patterns/anatomy-marker";

type Status = "Paid" | "Open" | "Overdue";

type Invoice = {
  readonly number: string;
  readonly customer: string;
  readonly status: Status;
  readonly due: Date;
  readonly amount: number;
};

/** Each status's badge tone. The badge carries the word, so colour is never the only signal. */
const STATUS_VARIANTS = {
  Paid: "soft-success",
  Open: "soft-info",
  Overdue: "soft-destructive",
} as const satisfies Record<Status, string>;

const CUSTOMERS = ["Kari Nordmann", "Aurora Bakeri", "Fjellstue AS", "Havbris", "Nordlys Kafé"];
const STATUSES: readonly Status[] = ["Paid", "Paid", "Open", "Overdue"];

// Module-level rows: TanStack resets the page index whenever `data` changes identity.
const INVOICES: Invoice[] = Array.from({ length: 12 }, (_, index) => ({
  number: String(1042 - index),
  customer: CUSTOMERS[index % CUSTOMERS.length] ?? "Kari Nordmann",
  status: STATUSES[index % STATUSES.length] ?? "Paid",
  due: new Date(Date.UTC(2026, 9 - index, 20)),
  amount: 412 + ((index * 1375) % 1900),
}));

const { useAppTable: useFuseTable, createAppColumnHelper } = createFuseTableHook({
  features: tableFeatures({
    rowSortingFeature,
    rowPaginationFeature,
    sortedRowModel: createSortedRowModel(),
    paginatedRowModel: createPaginatedRowModel(),
    sortFns,
  }),
  enableSortingRemoval: false,
  getRowId: (invoice: Invoice) => invoice.number,
});

const columns = createAppColumnHelper<Invoice>();

// The row actions report through `onAction`, so the columns are built once per table.
function invoiceColumns(onAction: (line: string) => void) {
  return columns.columns([
    columns.accessor("number", { header: "Invoice", cell: ({ cell }) => <cell.TextCell /> }),
    columns.accessor("customer", {
      header: ({ header }) => <header.SortButton>Customer</header.SortButton>,
      cell: ({ cell }) => <cell.TextCell />,
    }),
    columns.accessor("status", {
      header: "Status",
      cell: ({ row }) => (
        <span className="inline-flex items-center">
          <Badge size="sm" variant={STATUS_VARIANTS[row.original.status]}>
            {row.original.status}
          </Badge>
          {row.original.number === "1039" ? <AnatomyMarker n={3} at="inline" /> : null}
        </span>
      ),
    }),
    columns.accessor("due", {
      header: ({ header }) => (
        <span className="inline-flex items-center">
          <header.SortButton>Due</header.SortButton>
          <AnatomyMarker n={2} at="inline" />
        </span>
      ),
      sortFn: "datetime",
      // The zone keeps the server's text and the browser's the same.
      cell: ({ cell }) => <cell.DateCell timeZone="Europe/Oslo" />,
    }),
    columns.accessor("amount", {
      // Amounts line up on their last digit, so the header and the figures sit at the end.
      header: ({ header }) => (
        <span className="flex items-center justify-end">
          <header.SortButton>Amount</header.SortButton>
          <AnatomyMarker n={4} at="inline" />
        </span>
      ),
      cell: ({ cell }) => (
        <span className="block text-right">
          <cell.CurrencyCell currency="NOK" />
        </span>
      ),
    }),
    actionsColumn(columns, {
      getRowName: (invoice) => `invoice ${invoice.number}`,
      items: (invoice) => (
        <>
          <DropdownMenu.Item onClick={() => onAction(`Opened invoice ${invoice.number}.`)}>
            Open
          </DropdownMenu.Item>
          <DropdownMenu.Item
            disabled={invoice.status !== "Overdue"}
            onClick={() => onAction(`Sent a reminder for invoice ${invoice.number}.`)}>
            Send reminder
          </DropdownMenu.Item>
        </>
      ),
    }),
  ]);
}

export function DataDisplayAnatomy() {
  const [query, setQuery] = useState("");
  const [lastAction, setLastAction] = useState("");
  const tableColumns = useMemo(() => invoiceColumns(setLastAction), []);
  // Filtered once per query, so the rows keep their identity between renders.
  const data = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return INVOICES.filter(
      (invoice) => invoice.number.includes(needle) || invoice.customer.toLowerCase().includes(needle)
    );
  }, [query]);
  const table = useFuseTable({
    columns: tableColumns,
    data,
    initialState: { pagination: { pageIndex: 0, pageSize: 5 }, sorting: [{ id: "due", desc: true }] },
  });

  return (
    // The markers number the parts the page lists under the demo; the gutter at the start holds two.
    <div className="flex flex-col gap-4 ps-10">
      <div className="max-w-xs relative">
        <AnatomyMarker n={1} at="middle" />
        <SearchField
          label="Search invoices"
          placeholder="Invoice number or customer"
          value={query}
          onChange={(next) => {
            setQuery(next);
            setLastAction("");
          }}
        />
      </div>
      {/* The app announces the result count, and each row action's outcome; the table itself says
          nothing when its rows change. */}
      <p role="status" className="text-sm text-muted-foreground">
        {lastAction === ""
          ? `${String(data.length)} ${data.length === 1 ? "invoice" : "invoices"}`
          : lastAction}
      </p>
      <table.AppTable>
        <table.Content
          aria-label="Invoices"
          empty={
            <Empty.Root>
              <Empty.Header>
                <Empty.Title>No invoices match</Empty.Title>
                <Empty.Description>Check the number, or search for a customer instead.</Empty.Description>
              </Empty.Header>
              <Empty.Content>
                <Button
                  variant="outline"
                  onClick={() => {
                    setQuery("");
                    setLastAction("");
                  }}>
                  Show all invoices
                </Button>
              </Empty.Content>
            </Empty.Root>
          }
        />
        <div className="relative">
          <AnatomyMarker n={6} at="middle" />
          <table.Pagination pageSizes={[5, 10]} />
        </div>
      </table.AppTable>
    </div>
  );
}
