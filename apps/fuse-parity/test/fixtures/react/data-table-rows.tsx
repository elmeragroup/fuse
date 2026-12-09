import { useMemo, useState } from "react";
import type { ReactElement } from "react";

import {
  columnVisibilityFeature,
  createColumnHelper,
  rowSelectionFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";

import {
  actionsColumn,
  createFuseTableHook,
  DataTable,
  NumberCell,
  selectColumn,
} from "@elmeragroup/fuse/data-table";
import type { NumberCellProps } from "@elmeragroup/fuse/data-table";
import { DropdownMenu } from "@elmeragroup/fuse/dropdown-menu";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { CONTRACTS, CUSTOMERS, INVOICES, PRESS_PROMPT, PRODUCTS, renewsIn } from "../effect/data-table-rows";
import type {
  Contract,
  Customer,
  DataTableRowsFixtureOptions,
  Invoice,
  Product,
} from "../effect/data-table-rows";
import { renderIn } from "../render-in";

// React Fuse drawing the docs' slice-two DataTable demos, as `../effect/data-table-rows.ts` draws
// them. Each follows its demo under `apps/docs/src/app/(docs)/components/data-table/demos/`.

// Stable lists: TanStack rebuilds the row model whenever `data` changes identity.
const CUSTOMER_ROWS: Customer[] = [...CUSTOMERS];
const INVOICE_ROWS: Invoice[] = [...INVOICES];
const PRODUCT_ROWS: Product[] = [...PRODUCTS];
const CONTRACT_ROWS: Contract[] = [...CONTRACTS];

const selecting = createFuseTableHook({
  features: tableFeatures({ rowSelectionFeature }),
  getRowId: (customer: Customer) => String(customer.id),
});
const selectingColumns = selecting.createAppColumnHelper<Customer>();
const SELECTING_COLUMNS = selectingColumns.columns([
  selectColumn(selectingColumns, { getRowLabel: (customer) => `Select ${customer.name}` }),
  selectingColumns.accessor("name", { header: "Customer", cell: ({ cell }) => <cell.TextCell /> }),
  selectingColumns.accessor("city", { header: "City", cell: ({ cell }) => <cell.TextCell /> }),
]);

function RowSelection(): ReactElement {
  const table = selecting.useAppTable({ columns: SELECTING_COLUMNS, data: CUSTOMER_ROWS });
  return (
    <table.AppTable>
      <div className="flex flex-col gap-4">
        <table.Content aria-label="Customers" />
        {/* One text node, as the adapter writes it: the demo's `{count} selected.` makes two, which
            Chromium shapes a few pixels apart under the Tailwind sheet. */}
        <p className="text-sm text-muted-foreground">{`${String(table.getSelectedRowModel().rows.length)} selected.`}</p>
      </div>
    </table.AppTable>
  );
}

const hiding = createFuseTableHook({
  features: tableFeatures({ columnVisibilityFeature }),
  getRowId: (invoice: Invoice) => invoice.id,
});
const hidingColumns = hiding.createAppColumnHelper<Invoice>();
const COLUMN_LABELS = new Map([
  ["customer", "Customer"],
  ["amount", "Amount"],
]);
const HIDING_COLUMNS = hidingColumns.columns([
  hidingColumns.accessor("id", {
    header: "Invoice",
    enableHiding: false,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  hidingColumns.accessor("customer", { header: "Customer", cell: ({ cell }) => <cell.TextCell /> }),
  hidingColumns.accessor("amount", {
    header: "Amount",
    cell: ({ cell }) => <cell.CurrencyCell currency="NOK" />,
  }),
]);

function ColumnVisibility(): ReactElement {
  const table = hiding.useAppTable({ columns: HIDING_COLUMNS, data: INVOICE_ROWS });
  return (
    <table.AppTable>
      <div className="flex flex-col gap-4">
        <div className="flex justify-end">
          <table.ColumnToggle getLabel={(column) => COLUMN_LABELS.get(column.id) ?? column.id} />
        </div>
        <table.Content aria-label="Invoices" />
      </div>
    </table.AppTable>
  );
}

const plain = createFuseTableHook({
  features: tableFeatures({}),
  getRowId: (customer: Customer) => String(customer.id),
});
const pressColumns = plain.createAppColumnHelper<Customer>();
const PRESS_COLUMNS = pressColumns.columns([
  pressColumns.accessor("name", {
    header: "Customer",
    cell: ({ row }) => (
      <a
        href={`#customer-${String(row.original.id)}`}
        className="font-medium underline-offset-4 hover:underline">
        {row.original.name}
      </a>
    ),
  }),
  pressColumns.accessor("city", { header: "City", cell: ({ cell }) => <cell.TextCell /> }),
]);

function RowPress(): ReactElement {
  const [opened, setOpened] = useState<string | undefined>(undefined);
  const table = plain.useAppTable({ columns: PRESS_COLUMNS, data: CUSTOMER_ROWS });
  return (
    <table.AppTable>
      <div className="flex flex-col gap-4">
        <table.Content aria-label="Customers">
          {(row) => (
            <table.Row
              row={row}
              onPress={() => {
                setOpened(row.original.name);
              }}
            />
          )}
        </table.Content>
        <p className="text-sm text-muted-foreground">
          {opened === undefined ? PRESS_PROMPT : `Opened ${opened}.`}
        </p>
      </div>
    </table.AppTable>
  );
}

const products = createFuseTableHook({
  features: tableFeatures({}),
  getRowId: (product: Product) => product.sku,
});
const productColumnHelper = products.createAppColumnHelper<Product>();

function productColumns(onAction: (line: string) => void) {
  return productColumnHelper.columns([
    productColumnHelper.accessor("name", { header: "Product", cell: ({ cell }) => <cell.TextCell /> }),
    productColumnHelper.accessor("stock", { header: "Stock", cell: ({ cell }) => <cell.NumberCell /> }),
    actionsColumn(productColumnHelper, {
      getRowName: (product) => product.name,
      items: (product) => (
        <>
          <DropdownMenu.Item onClick={() => onAction(`Edited ${product.name}`)}>Edit</DropdownMenu.Item>
          <DropdownMenu.Item
            disabled={product.stock > 0}
            onClick={() => onAction(`Restocked ${product.name}`)}>
            Restock
          </DropdownMenu.Item>
          <DropdownMenu.Separator />
          <DropdownMenu.Item variant="destructive" onClick={() => onAction(`Archived ${product.name}`)}>
            Archive
          </DropdownMenu.Item>
        </>
      ),
    }),
  ]);
}

function RowActions(): ReactElement {
  const [lastAction, setLastAction] = useState("");
  const columns = useMemo(() => productColumns(setLastAction), []);
  const table = products.useAppTable({ columns, data: PRODUCT_ROWS });
  return (
    <table.AppTable>
      <div className="flex flex-col gap-4">
        <table.Content aria-label="Products" />
        <p role="status" className="text-sm text-muted-foreground">
          {lastAction}
        </p>
      </div>
    </table.AppTable>
  );
}

/** A tweak: Fuse's NumberCell with a default of its own. */
function WholeNumberCell(props: NumberCellProps): ReactElement {
  return <NumberCell maximumFractionDigits={0} {...props} />;
}

/** A replacement: the app's own DateCell. */
function RenewsInCell(): ReactElement {
  return <span>{renewsIn(contracts.useCellContext<Date>().getValue())}</span>;
}

const contracts = createFuseTableHook({
  features: tableFeatures({}),
  cellComponents: { NumberCell: WholeNumberCell, DateCell: RenewsInCell },
});
const contractColumns = contracts.createAppColumnHelper<Contract>();
const CONTRACT_COLUMNS = contractColumns.columns([
  contractColumns.accessor("name", { header: "Contract", cell: ({ cell }) => <cell.TextCell /> }),
  contractColumns.accessor("price", {
    header: "Price per kWh (øre)",
    cell: ({ cell }) => <cell.NumberCell />,
  }),
  contractColumns.accessor("renews", { header: "Renews", cell: ({ cell }) => <cell.DateCell /> }),
]);

function CellOverrides(): ReactElement {
  const table = contracts.useAppTable({ columns: CONTRACT_COLUMNS, data: CONTRACT_ROWS });
  return (
    <table.AppTable>
      <table.Content aria-label="Contracts" />
    </table.AppTable>
  );
}

const plainFeatures = tableFeatures({});
const plainColumns = createColumnHelper<typeof plainFeatures, Invoice>();
const PLAIN_COLUMNS = plainColumns.columns([
  plainColumns.accessor("id", {
    header: "Invoice",
    cell: (info) => <DataTable.Text value={info.getValue()} />,
  }),
  plainColumns.accessor("customer", {
    header: "Customer",
    cell: (info) => <DataTable.Text value={info.getValue()} />,
  }),
  plainColumns.accessor("amount", {
    header: "Amount",
    cell: (info) => <DataTable.Currency value={info.getValue()} currency="NOK" />,
  }),
]);

function PlainParts(): ReactElement {
  const table = useTable({ features: plainFeatures, columns: PLAIN_COLUMNS, data: INVOICE_ROWS });
  return (
    <DataTable.Root table={table} aria-label="Invoices">
      <DataTable.Header table={table} />
      <DataTable.Body table={table} />
    </DataTable.Root>
  );
}

function Demo({ demo }: DataTableRowsFixtureOptions): ReactElement {
  switch (demo) {
    case "row-selection":
      return <RowSelection />;
    case "column-visibility":
      return <ColumnVisibility />;
    case "row-press":
      return <RowPress />;
    case "row-actions":
      return <RowActions />;
    case "cell-overrides":
      return <CellOverrides />;
    case "plain-parts":
      return <PlainParts />;
  }
}

/**
 * Renders React Fuse's slice-two DataTable demo, as `mountDataTableRows` draws the adapter's.
 *
 * @param options - The demo.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderDataTableRowsOracle = (
  options: DataTableRowsFixtureOptions,
  theme: ThemeInput = fkasPrivate
) =>
  renderIn(
    <LocaleProvider locale="en-US">
      <Demo {...options} />
    </LocaleProvider>,
    theme
  );
