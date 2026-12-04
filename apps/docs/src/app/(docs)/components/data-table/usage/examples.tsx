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

const NO_INVOICES: Invoice[] = [];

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
export function DataTableAnatomy(): ReactElement {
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
export function DataTableSortingExample(): ReactElement {
  const table = sortable.useAppTable({ columns: SORT_COLUMNS, data: INVOICES });
  return (
    <table.AppTable>
      <table.Content aria-label="Invoices by customer and amount" />
    </table.AppTable>
  );
}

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
export function DataTableColumnsExample(): ReactElement {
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
export function DataTableKnownTotal(): ReactElement {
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

/** Page 2 of a server that only says whether more rows follow. */
const SERVER_PAGE: Invoice[] = MANY_INVOICES.slice(10, 13);

/** A page from a server that cannot count its rows: the status names the page only. */
export function DataTableUnknownTotal(): ReactElement {
  const table = serverPaged.useAppTable({
    columns: SERVER_COLUMNS,
    data: SERVER_PAGE,
    initialState: { pagination: { pageIndex: 1, pageSize: 10 } },
  });
  return (
    <table.AppTable>
      <div className="flex w-full flex-col gap-4">
        <table.Content aria-label="Invoices from the server" />
        <table.Pagination total={{ kind: "unknown", hasMore: true }} />
      </div>
    </table.AppTable>
  );
}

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
export function DataTableLoadingExample(): ReactElement {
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
export function DataTableEmptyExample({ empty, label }: EmptyProps): ReactElement {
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
export function DataTableSelectedExample(): ReactElement {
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

type Product = {
  readonly sku: string;
  readonly name: string;
  readonly stock: number;
};

const PRODUCTS: Product[] = [
  { sku: "FRN-001", name: "Ergonomic Desk Chair", stock: 124 },
  { sku: "AUD-042", name: "Wireless Headphones", stock: 8 },
  { sku: "ACC-033", name: "USB-C Docking Station", stock: 0 },
];

const products = createFuseTableHook({
  features: tableFeatures({}),
  getRowId: (product: Product) => product.sku,
});

const productColumns = products.createAppColumnHelper<Product>();

const PRODUCT_COLUMNS = productColumns.columns([
  productColumns.accessor("name", {
    header: "Product",
    // The row's way in for keyboard users is a real link on its name.
    cell: ({ row }) => (
      <a href={`#product-${row.original.sku}`} className="font-medium underline-offset-4 hover:underline">
        {row.original.name}
      </a>
    ),
  }),
  productColumns.accessor("stock", { header: "Stock", cell: ({ cell }) => <cell.NumberCell /> }),
  actionsColumn(productColumns, {
    getRowName: (product) => product.name,
    items: (product) => (
      <>
        <DropdownMenu.Item>Edit</DropdownMenu.Item>
        <DropdownMenu.Item disabled={product.stock > 0}>Restock</DropdownMenu.Item>
        <DropdownMenu.Separator />
        <DropdownMenu.Item variant="destructive">Archive</DropdownMenu.Item>
      </>
    ),
  }),
]);

/** Products with a link on each name and a menu of row actions. */
export function DataTableRowActionsExample(): ReactElement {
  const table = products.useAppTable({ columns: PRODUCT_COLUMNS, data: PRODUCTS });
  return (
    <table.AppTable>
      <table.Content aria-label="Products" />
    </table.AppTable>
  );
}
