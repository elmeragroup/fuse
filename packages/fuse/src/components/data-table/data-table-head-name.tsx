"use client";

import { createContext, useState } from "react";
import type { ComponentProps, ReactElement } from "react";

import type {
  PixelTrack,
  ShareTrack,
  TableLayout,
} from "@elmeragroup/fuse-core/components/data-table/data-table-layout";
import { dataTableVariants } from "@elmeragroup/fuse-core/components/data-table/data-table-variants";

import { definedProps } from "../../internal/defined-props";
import { Table } from "../table/table";
import type { TableStoreSource } from "./data-table-source";

const { sizedHeadContent, sizedHeadLabel } = dataTableVariants();

/**
 * Names the header cell around a handle. It is package-private. A header cell's accessible name
 * comes from its content, and a focusable separator inside it joins that name with its value, as
 * "Subject 160 pixels" in Chromium. `SizedHead` provides it, and the handle passes its
 * `columnName` once it has mounted, so the cell keeps its own name.
 */
export const HeadNameContext = createContext<((name: string | undefined) => void) | undefined>(undefined);

/**
 * The resolved column layout of a `DataTable.Root`, the table it lays out, and the layout's tracks
 * by column id. The layout keeps its identity until it changes, so a new layout means a change.
 */
export type RootLayout = {
  readonly table: WeakKey;
  readonly layout: TableLayout | undefined;
  readonly tracks: ReadonlyMap<string, PixelTrack | ShareTrack>;
};

/**
 * The resolved column layout of the `DataTable.Root` around a part. It is package-private.
 * `DataTable.Header` renders its `<colgroup>` from it, `DataTable.Body` renders again with it, so the
 * body never shows other columns than the header, and `DataTable.ResizeHandle` looks its column up in
 * it. Read it through `rootLayoutOf`.
 */
export const TableLayoutContext = createContext<RootLayout | undefined>(undefined);

/**
 * The ordered ids of the visible columns a `DataTable.Root` lays out, as one JSON string, so the
 * value changes only when a column is hidden, shown or moved, and not when a width changes. It is
 * package-private. `DataTable.Row` reads it, so a row the app memoizes still renders its cells
 * under the header's columns, and a resize renders no row.
 */
export const ColumnOrderContext = createContext<string | undefined>(undefined);

/**
 * What identifies a TanStack table: its state store, which `useTable` creates once, while the table
 * object it returns is new on each render. A table without a store is its own identity.
 *
 * @param table - The table, or a column's `table`.
 * @returns The store, or the table.
 */
export function tableIdentity(table: { readonly store?: TableStoreSource | undefined }): WeakKey {
  return table.store ?? table;
}

/**
 * The context value of a `DataTable.Root`.
 *
 * @param table - The table's identity, from `tableIdentity`.
 * @param layout - The table's layout.
 * @returns The value, with the layout's tracks by column id.
 */
export function rootLayout(table: WeakKey, layout: TableLayout | undefined): RootLayout {
  return { table, layout, tracks: new Map(layout?.tracks.map((track) => [track.id, track])) };
}

/**
 * The layout of the `DataTable.Root` around a part when that root lays out the part's own table.
 * A table nested in a cell of another table gets `undefined`, so it never takes the outer table's
 * columns.
 *
 * @param root - The context value.
 * @param table - The part's table.
 * @returns The root's layout, or `undefined` outside a root for the same table.
 */
export function rootLayoutOf(
  root: RootLayout | undefined,
  table: { readonly store?: TableStoreSource | undefined }
): RootLayout | undefined {
  return root !== undefined && root.table === tableIdentity(table) ? root : undefined;
}

/**
 * A header cell of a sized table. It is package-private. A `DataTable.ResizeHandle` inside it
 * names it after the column, through `HeadNameContext`. The content sits in two blocks, which clip
 * it to the cell and cut it short with an ellipsis; see `data-table-variants.ts`.
 */
export function SizedHead({ children, ...props }: ComponentProps<"th">): ReactElement {
  const [name, setName] = useState<string | undefined>(undefined);
  return (
    <Table.Head {...definedProps({ "aria-label": name })} {...props}>
      <div data-slot="data-table-head-content" className={sizedHeadContent()}>
        <div data-slot="data-table-head-label" className={sizedHeadLabel()}>
          <HeadNameContext.Provider value={setName}>{children}</HeadNameContext.Provider>
        </div>
      </div>
    </Table.Head>
  );
}
