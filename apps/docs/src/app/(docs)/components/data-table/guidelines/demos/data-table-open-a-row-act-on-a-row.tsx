"use client";

import { useMemo, useState } from "react";
import type { ReactElement } from "react";

import { tableFeatures } from "@tanstack/react-table";

import { actionsColumn, createFuseTableHook } from "@elmeragroup/fuse/data-table";
import { DropdownMenu } from "@elmeragroup/fuse/dropdown-menu";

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

/** The columns, with each product name a link that calls `onOpen` in place of leaving the page. */
function productColumnsFor(onOpen: (product: Product) => void) {
  return productColumns.columns([
    productColumns.accessor("name", {
      header: "Product",
      // The row's way in for keyboard users is a real link on its name. The demo opens the product
      // below the table rather than leaving the page.
      cell: ({ row }) => (
        <a
          href={`#product-${row.original.sku}`}
          onClick={(event) => {
            event.preventDefault();
            onOpen(row.original);
          }}
          className="font-medium underline-offset-4 hover:underline">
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
}

/** Products with a link on each name and a menu of row actions. */
function DataTableRowActionsExample(): ReactElement {
  const [opened, setOpened] = useState<Product | null>(null);
  const columns = useMemo(() => productColumnsFor(setOpened), []);
  const table = products.useAppTable({ columns, data: PRODUCTS });
  return (
    <div className="flex w-full flex-col gap-3">
      <table.AppTable>
        <table.Content aria-label="Products" />
      </table.AppTable>
      <p role="status" className="text-sm">
        {opened === null ? "" : `Opened ${opened.name}.`}
      </p>
    </div>
  );
}

export function DataTableOpenARowActOnARow() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DataTableRowActionsExample />
        </div>
        <figcaption className="text-sm">
          Each row&apos;s name is a link, and its actions menu holds Edit, Restock and Archive. Restock is
          unavailable for a product in stock, and Archive comes last.
        </figcaption>
      </figure>
    </div>
  );
}
