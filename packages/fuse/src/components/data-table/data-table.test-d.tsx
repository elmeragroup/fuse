import type { ComponentProps, ReactElement } from "react";

/**
 * Public type guarantees of `@elmeragroup/fuse/data-table`. Each positive case has a negative
 * control: a slice-typed part must reject a table built without the feature it reads, and a
 * feature-conditional registered part must be absent from the types when its feature is.
 */
import {
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import type { Column, HeaderGroup, Row } from "@tanstack/react-table";
import { expectTypeOf, test } from "vitest";

import { actionsColumn, createFuseTableHook, DataTable, selectColumn } from "@elmeragroup/fuse/data-table";
import type { DataTableHeaderProps, RegisteredRowProps } from "@elmeragroup/fuse/data-table";

type Order = {
  readonly id: number;
  readonly customer: string;
  readonly amount: number;
  readonly placed: Date;
};

const orders: Order[] = [];

const everyFeature = tableFeatures({
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
});

const coreOnly = tableFeatures({});

function SelectionToolbar(): ReactElement {
  return <div />;
}

function OrderIdCell(_props: { readonly prefix: string }): ReactElement {
  return <span />;
}

function AppDateCell(_props: { readonly relative: boolean }): ReactElement {
  return <span />;
}

const full = createFuseTableHook({
  features: everyFeature,
  tableComponents: { SelectionToolbar },
  cellComponents: { OrderIdCell, DateCell: AppDateCell },
});

const bare = createFuseTableHook({ features: coreOnly });

const resizable = createFuseTableHook({
  features: tableFeatures({ columnSizingFeature, columnResizingFeature, rowSelectionFeature }),
});

const sizingOnly = createFuseTableHook({ features: tableFeatures({ columnSizingFeature }) });

test("a slice-typed plain part accepts an app table with extra features and rejects one without the feature", () => {
  function WithEveryFeature(): ReactElement {
    const table = useTable({ features: everyFeature, columns: [], data: orders });
    return (
      <>
        <DataTable.Pagination table={table} />
        <DataTable.ColumnToggle table={table} />
        <DataTable.SelectAll table={table} />
        <DataTable.Content table={table} />
        <DataTable.Header table={table} />
      </>
    );
  }

  function WithoutFeatures(): ReactElement {
    const table = useTable({ features: coreOnly, columns: [], data: orders });
    return (
      <>
        {/* @ts-expect-error -- Pagination reads rowPaginationFeature members the core table lacks */}
        <DataTable.Pagination table={table} />
        {/* @ts-expect-error -- ColumnToggle reads columnVisibilityFeature members on each column */}
        <DataTable.ColumnToggle table={table} />
        {/* @ts-expect-error -- SelectAll reads rowSelectionFeature members the core table lacks */}
        <DataTable.SelectAll table={table} />
        {/* Root, Content and Header read only core members, so the core table is enough. */}
        <DataTable.Root table={table} />
        <DataTable.Content table={table} />
        <DataTable.Header table={table} />
      </>
    );
  }

  expectTypeOf(WithEveryFeature).toBeFunction();
  expectTypeOf(WithoutFeatures).toBeFunction();
});

test("Body accepts a table whose atoms hold another feature's state but no pagination", () => {
  function BodyCases(): ReactElement {
    const sorted = useTable({ features: tableFeatures({ rowSortingFeature }), columns: [], data: orders });
    const paged = { pagination: { get: () => ({ pageSize: 10 }) } };
    const misPaged = { pagination: { get: () => ({ pageSize: "10" }) } };
    return (
      <>
        <DataTable.Body table={sorted} />
        <DataTable.Body table={{ ...sorted, atoms: { ...sorted.atoms, ...paged } }} />
        {/* @ts-expect-error -- Body reads the pagination atom's pageSize as a number */}
        <DataTable.Body table={{ ...sorted, atoms: { ...sorted.atoms, ...misPaged } }} />
      </>
    );
  }

  expectTypeOf(BodyCases).toBeFunction();
});

test("ColumnToggle and Pagination take Base UI's controlled open pair for their popups", () => {
  function Controlled(): ReactElement {
    const table = useTable({ features: everyFeature, columns: [], data: orders });
    const registered = full.useAppTable({ columns: [], data: orders });
    return (
      <>
        <DataTable.ColumnToggle
          table={table}
          open
          defaultOpen={false}
          onOpenChange={(open, details) => {
            expectTypeOf(open).toEqualTypeOf<boolean>();
            expectTypeOf(details.reason).toExtend<string>();
          }}
        />
        <DataTable.Pagination
          table={table}
          pageSizeOpen
          defaultPageSizeOpen={false}
          onPageSizeOpenChange={(open, details) => {
            expectTypeOf(open).toEqualTypeOf<boolean>();
            expectTypeOf(details.reason).toExtend<string>();
          }}
        />
        <registered.AppTable>
          <registered.ColumnToggle
            open
            onOpenChange={(open) => {
              expectTypeOf(open).toEqualTypeOf<boolean>();
            }}
          />
          <registered.Pagination
            pageSizeOpen
            onPageSizeOpenChange={(open) => {
              expectTypeOf(open).toEqualTypeOf<boolean>();
            }}
          />
          {/* @ts-expect-error -- open is a boolean */}
          <registered.ColumnToggle open="yes" />
          {/* @ts-expect-error -- the page-size pair is prefixed; Pagination has no popup of its own */}
          <registered.Pagination open />
        </registered.AppTable>
      </>
    );
  }

  expectTypeOf(Controlled).toBeFunction();
});

test("a header part rejects a table whose FlexRender takes another header type than its header groups hold", () => {
  type Header = {
    readonly id: string;
    readonly colSpan: number;
    readonly isPlaceholder: boolean;
    readonly column: { readonly id: string };
  };
  const header: Header = { id: "customer", colSpan: 1, isPlaceholder: false, column: { id: "customer" } };
  const groups = { getHeaderGroups: () => [{ id: "group", headers: [header] }] };
  const matching = { ...groups, FlexRender: (_props: { readonly header: Header }) => null };
  const mismatched = {
    ...groups,
    FlexRender: (_props: { readonly header: Header & { readonly depth: number } }) => null,
  };

  function Headers(): ReactElement {
    return (
      <>
        <DataTable.Header table={matching} />
        {/* @ts-expect-error -- FlexRender needs a depth the header groups' headers lack */}
        <DataTable.Header table={mismatched} />
      </>
    );
  }

  expectTypeOf(Headers).toBeFunction();
});

test("a header part takes a pixel-only adapter whose column's table has other members than options", () => {
  type Header = {
    readonly id: string;
    readonly colSpan: number;
    readonly isPlaceholder: boolean;
    readonly getSize: () => number;
    readonly column: { readonly id: string; readonly table: { readonly getState: () => object } };
  };
  const header: Header = {
    id: "customer",
    colSpan: 1,
    isPlaceholder: false,
    getSize: () => 160,
    column: { id: "customer", table: { getState: () => ({}) } },
  };
  const adapter = {
    getHeaderGroups: () => [{ id: "group", headers: [header] }],
    FlexRender: (_props: { readonly header: Header }) => null,
  };
  const wrongOptions = {
    getHeaderGroups: () => [
      {
        id: "group",
        headers: [
          { ...header, column: { id: "customer", table: { options: { enableColumnResizing: "yes" } } } },
        ],
      },
    ],
  };

  function Headers(): ReactElement {
    return (
      <>
        <DataTable.Header table={adapter} />
        {/* @ts-expect-error -- enableColumnResizing is a boolean */}
        <DataTable.Root table={wrongOptions} />
      </>
    );
  }

  expectTypeOf(Headers).toBeFunction();
});

test("a wrapper typed with DataTableHeaderProps takes the table from useTable", () => {
  function OrderHeader(props: DataTableHeaderProps<HeaderGroup<typeof everyFeature, Order>>): ReactElement {
    return <DataTable.Header {...props} />;
  }

  function Headers(): ReactElement {
    const sorted = useTable({ features: everyFeature, columns: [], data: orders });
    const core = useTable({ features: coreOnly, columns: [], data: orders });
    return (
      <>
        <OrderHeader table={sorted} />
        {/* @ts-expect-error -- the core table's columns lack the wrapper header type's feature members */}
        <OrderHeader table={core} />
      </>
    );
  }

  expectTypeOf(Headers).toBeFunction();
});

test("a plain part's column and row props follow the same feature slices", () => {
  function Parts(): ReactElement {
    const sorted = useTable({ features: everyFeature, columns: [], data: orders });
    const plain = useTable({ features: coreOnly, columns: [], data: orders });
    const [sortedColumn] = sorted.getAllLeafColumns();
    const [plainColumn] = plain.getAllLeafColumns();
    const [sortedRow] = sorted.getRowModel().rows;
    const [plainRow] = plain.getRowModel().rows;
    if (sortedColumn === undefined || plainColumn === undefined) {
      return <span />;
    }
    if (sortedRow === undefined || plainRow === undefined) {
      return <span />;
    }
    return (
      <>
        <DataTable.SortButton column={sortedColumn}>Amount</DataTable.SortButton>
        {/* @ts-expect-error -- SortButton reads rowSortingFeature members on the column */}
        <DataTable.SortButton column={plainColumn}>Amount</DataTable.SortButton>
        <DataTable.SelectRow row={sortedRow} label="Select order 1" />
        {/* @ts-expect-error -- SelectRow reads rowSelectionFeature members on the row */}
        <DataTable.SelectRow row={plainRow} label="Select order 1" />
        <DataTable.Row table={plain} row={plainRow} />
      </>
    );
  }

  expectTypeOf(Parts).toBeFunction();
});

test("feature-conditional registered table parts exist only with their feature", () => {
  type FullTable = ReturnType<typeof full.useAppTable<Order>>;
  type BareTable = ReturnType<typeof bare.useAppTable<Order>>;

  expectTypeOf<FullTable>().toHaveProperty("Content");
  expectTypeOf<FullTable>().toHaveProperty("Row");
  expectTypeOf<FullTable>().toHaveProperty("Pagination");
  expectTypeOf<FullTable>().toHaveProperty("ColumnToggle");

  expectTypeOf<BareTable>().toHaveProperty("Content");
  expectTypeOf<BareTable>().toHaveProperty("Row");
  expectTypeOf<BareTable>().not.toHaveProperty("Pagination");
  expectTypeOf<BareTable>().not.toHaveProperty("ColumnToggle");

  function BareToggle(): ReactElement {
    const table = bare.useAppTable({ columns: [], data: orders });
    return (
      <table.AppTable>
        {/* @ts-expect-error -- ColumnToggle requires columnVisibilityFeature in `features` */}
        <table.ColumnToggle />
        {/* @ts-expect-error -- Pagination requires rowPaginationFeature in `features` */}
        <table.Pagination />
        <table.Content />
      </table.AppTable>
    );
  }

  expectTypeOf(BareToggle).toBeFunction();
});

test("the registered table parts default to the row data of the table they are read from", () => {
  type OrderTable = ReturnType<typeof full.useTableContext<Order>>;

  function customerNames(table: OrderTable): string[] {
    return table.getRowModel().rows.map((row) => row.original.customer);
  }

  function OrdersTable(): ReactElement {
    const table = full.useAppTable({ columns: [], data: orders });
    customerNames(table);
    return (
      <table.AppTable>
        <table.Content>
          {(row) => {
            expectTypeOf(row.original).toEqualTypeOf<Order>();
            return <table.Row row={row} />;
          }}
        </table.Content>
        <table.ColumnToggle
          getLabel={(column) => {
            expectTypeOf(column).toEqualTypeOf<Column<typeof everyFeature, Order, unknown>>();
            return column.id;
          }}
        />
      </table.AppTable>
    );
  }

  function ContextOrders(): ReactElement {
    const table = full.useTableContext<Order>();
    return (
      <table.Content>
        {(row) => {
          expectTypeOf(row.original).toEqualTypeOf<Order>();
          return <table.Row row={row} />;
        }}
      </table.Content>
    );
  }

  expectTypeOf(OrdersTable).toBeFunction();
  expectTypeOf(ContextOrders).toBeFunction();
});

test("a context reader without a row data type renders any row through table.Row", () => {
  function OrderRows({
    rows,
  }: {
    readonly rows: ReadonlyArray<Row<typeof everyFeature, Order>>;
  }): ReactElement {
    const table = full.useTableContext();
    return (
      <>
        {rows.map((row) => (
          <table.Row key={row.id} row={row} />
        ))}
      </>
    );
  }

  expectTypeOf(OrderRows).toBeFunction();
});

test("the sort button is a registered header part only with rowSortingFeature", () => {
  const fullColumns = full.createAppColumnHelper<Order>();
  const bareColumns = bare.createAppColumnHelper<Order>();

  fullColumns.accessor("amount", {
    header: ({ header }) => <header.SortButton>Amount</header.SortButton>,
    cell: ({ cell }) => <cell.NumberCell maximumFractionDigits={0} />,
  });
  bareColumns.accessor("amount", {
    // @ts-expect-error -- SortButton requires rowSortingFeature in `features`
    header: ({ header }) => <header.SortButton>Amount</header.SortButton>,
    cell: ({ cell }) => <cell.NumberCell />,
  });
});

test("the resize handle is a registered header part only with both sizing features", () => {
  const resizableColumns = resizable.createAppColumnHelper<Order>();
  const bareColumns = bare.createAppColumnHelper<Order>();
  const sizingOnlyColumns = sizingOnly.createAppColumnHelper<Order>();

  resizableColumns.accessor("amount", {
    header: ({ header }) => <header.ResizeHandle columnName="Amount" />,
    size: 120,
  });
  resizableColumns.accessor("amount", {
    // @ts-expect-error -- `columnName` is required so every handle has its own name
    header: ({ header }) => <header.ResizeHandle />,
  });
  bareColumns.accessor("amount", {
    // @ts-expect-error -- ResizeHandle requires columnResizingFeature in `features`
    header: ({ header }) => <header.ResizeHandle columnName="Amount" />,
  });
  sizingOnlyColumns.accessor("amount", {
    // @ts-expect-error -- ResizeHandle requires columnResizingFeature beside columnSizingFeature
    header: ({ header }) => <header.ResizeHandle columnName="Amount" />,
  });
});

test("the plain resize handle takes a header from a table with both sizing features", () => {
  function Handles(): ReactElement {
    const sized = useTable({
      features: tableFeatures({ columnSizingFeature, columnResizingFeature }),
      columns: [],
      data: orders,
    });
    const core = useTable({ features: coreOnly, columns: [], data: orders });
    const [sizedHeader] = sized.getFlatHeaders();
    const [coreHeader] = core.getFlatHeaders();
    if (sizedHeader === undefined || coreHeader === undefined) {
      return <span />;
    }
    // Column definitions as an adapter might write them: one with no bounds takes the handle's
    // defaults, and one with a string bound is rejected.
    const sizeOnly = { size: 120 };
    const stringBound = { minSize: "80" };
    const unbounded = { ...sizedHeader, column: { ...sizedHeader.column, columnDef: sizeOnly } };
    const misbounded = { ...sizedHeader, column: { ...sizedHeader.column, columnDef: stringBound } };
    return (
      <>
        <DataTable.ResizeHandle header={sizedHeader} columnName="Amount" />
        {/* @ts-expect-error -- ResizeHandle reads columnSizingFeature and columnResizingFeature members */}
        <DataTable.ResizeHandle header={coreHeader} columnName="Amount" />
        <DataTable.ResizeHandle header={unbounded} columnName="Amount" />
        {/* @ts-expect-error -- ResizeHandle reads minSize as a number */}
        <DataTable.ResizeHandle header={misbounded} columnName="Amount" />
      </>
    );
  }

  expectTypeOf(Handles).toBeFunction();
});

test("selectColumn and actionsColumn fit a table with the sizing features", () => {
  const resizableColumns = resizable.createAppColumnHelper<Order>();

  resizableColumns.columns([
    selectColumn(resizableColumns, { getRowLabel: (order) => `Select order ${String(order.id)}` }),
    actionsColumn(resizableColumns, { getRowName: (order) => order.customer, items: () => null }),
  ]);
});

test("selectColumn requires rowSelectionFeature and a row label typed from the row data", () => {
  const fullColumns = full.createAppColumnHelper<Order>();
  const bareColumns = bare.createAppColumnHelper<Order>();

  selectColumn(fullColumns, { getRowLabel: (order) => `Select order ${String(order.id)}` });
  // @ts-expect-error -- `getRowLabel` is required so every checkbox has its own name
  selectColumn(fullColumns, {});
  // @ts-expect-error -- `order` is an Order, which has no `sku`
  selectColumn(fullColumns, { getRowLabel: (order) => order.sku }); // oxlint-disable-line typescript/no-unsafe-return -- the deliberate type error under test is error-typed
  // @ts-expect-error -- the helper's table lacks rowSelectionFeature
  selectColumn(bareColumns, { getRowLabel: (order) => `Select order ${String(order.id)}` });
});

test("actionsColumn requires a row name and items, both typed from the row data", () => {
  const bareColumns = bare.createAppColumnHelper<Order>();

  actionsColumn(bareColumns, {
    getRowName: (order) => order.customer,
    items: (order) => <span>{order.amount}</span>,
  });
  // @ts-expect-error -- `getRowName` is required so every trigger has its own name
  actionsColumn(bareColumns, { items: () => null });
  // @ts-expect-error -- `items` is required: Fuse ships no default actions
  actionsColumn(bareColumns, { getRowName: (order) => order.customer });
  // @ts-expect-error -- `order` is an Order, which has no `name`
  actionsColumn(bareColumns, { getRowName: (order) => order.name, items: () => null }); // oxlint-disable-line typescript/no-unsafe-return -- the deliberate type error under test is error-typed
  // @ts-expect-error -- `order` is an Order, which has no `sku`
  actionsColumn(bareColumns, { getRowName: (order) => order.customer, items: (order) => order.sku }); // oxlint-disable-line typescript/no-unsafe-return -- the deliberate type error under test is error-typed
});

test("an app override replaces the Fuse props rather than overloading them", () => {
  const columns = full.createAppColumnHelper<Order>();

  columns.accessor("placed", {
    cell: ({ cell }) => <cell.DateCell relative />,
  });
  columns.accessor("placed", {
    // @ts-expect-error -- the app replaced DateCell, so Fuse's dateStyle prop is gone
    cell: ({ cell }) => <cell.DateCell dateStyle="short" />,
  });
  columns.accessor("placed", {
    cell: ({ cell }) => <cell.DateTimeCell dateStyle="short" timeStyle="short" />,
  });
});

test("an app Row must accept the props table.Content renders its default rows with", () => {
  type OrderRowProps = RegisteredRowProps<Row<typeof coreOnly, Order>>;

  function OrderRow(_props: OrderRowProps): ReactElement {
    return <tr />;
  }

  function TonedRow(_props: OrderRowProps & { readonly tone: "muted" }): ReactElement {
    return <tr />;
  }

  createFuseTableHook({ features: coreOnly, tableComponents: { Row: OrderRow } });
  createFuseTableHook({
    features: coreOnly,
    // @ts-expect-error -- table.Content renders the registered Row without `tone`
    tableComponents: { Row: TonedRow },
  });
});

test("the app's own components and TanStack's feature APIs stay typed on the returned table", () => {
  type FullTable = ReturnType<typeof full.useAppTable<Order>>;

  expectTypeOf<FullTable>().toHaveProperty("SelectionToolbar");
  expectTypeOf<FullTable["getCanNextPage"]>().toEqualTypeOf<() => boolean>();
  expectTypeOf<FullTable["toggleAllPageRowsSelected"]>().toBeFunction();
  expectTypeOf<FullTable["getRowModel"]>().returns.toHaveProperty("rows");

  const columns = full.createAppColumnHelper<Order>();
  columns.accessor("id", { cell: ({ cell }) => <cell.OrderIdCell prefix="#" /> });
  // @ts-expect-error -- OrderIdCell requires its `prefix`
  columns.accessor("id", { cell: ({ cell }) => <cell.OrderIdCell /> });
});

test("a plain cell's value is type-checked", () => {
  const _number = <DataTable.Number value={4711} />;
  // @ts-expect-error -- Number formats numbers only
  const _numberFromString = <DataTable.Number value="x" />;
  const _date = <DataTable.Date value={new Date(0)} />;
  // @ts-expect-error -- Date formats Date values only
  const _dateFromNumber = <DataTable.Date value={0} />;
  const _currency = <DataTable.Currency value={10} currency="NOK" />;
  // @ts-expect-error -- Currency has no sensible default code
  const _currencyWithoutCode = <DataTable.Currency value={10} />;
  const _text = <DataTable.Text value="Ada" />;
  // @ts-expect-error -- Text renders strings only
  const _textFromNumber = <DataTable.Text value={1} />;
});

test("a known or unknown total is the only pagination total shape", () => {
  function Totals(): ReactElement {
    const table = useTable({ features: everyFeature, columns: [], data: orders });
    return (
      <>
        <DataTable.Pagination table={table} total={{ kind: "known", pageCount: 4 }} />
        <DataTable.Pagination table={table} total={{ kind: "unknown", hasMore: true }} />
        {/* @ts-expect-error -- an unknown total carries hasMore, not a page count */}
        <DataTable.Pagination table={table} total={{ kind: "unknown", pageCount: 4 }} />
      </>
    );
  }

  expectTypeOf(Totals).toBeFunction();
});

test("columnWeights takes a number per column id on DataTable.Root, DataTable.Content and table.Content", () => {
  const sizedFeatures = tableFeatures({ columnSizingFeature });

  function Plain(): ReactElement {
    const table = useTable({ features: sizedFeatures, columns: [], data: orders });
    return (
      <>
        <DataTable.Root table={table} columnWeights={{ customer: 12, amount: 3 }}>
          <DataTable.Header table={table} />
        </DataTable.Root>
        <DataTable.Content table={table} columnWeights={{ customer: 12 }} />
        {/* @ts-expect-error -- a weight is a number of proportional units, not a CSS `fr` string */}
        <DataTable.Content table={table} columnWeights={{ customer: "12fr" }} />
      </>
    );
  }

  function Registered(): ReactElement {
    const table = sizingOnly.useAppTable({ columns: [], data: orders });
    return (
      <table.AppTable>
        <table.Content columnWeights={{ customer: 12 }} />
        {/* @ts-expect-error -- a weight is a number of proportional units, not a CSS `fr` string */}
        <table.Content columnWeights={{ customer: "12fr" }} />
      </table.AppTable>
    );
  }

  expectTypeOf(Plain).toBeFunction();
  expectTypeOf(Registered).toBeFunction();
});

test("each formatting cell takes the Intl options it took before Fuse documented them, with Intl's types", () => {
  // The contracts the cells declared before they redeclared members for the API reference.
  type NumberOptions = Omit<Intl.NumberFormatOptions, "style" | "currency">;
  type DateOptions = Pick<Intl.DateTimeFormatOptions, "dateStyle" | "timeZone">;
  type DateTimeOptions = Pick<Intl.DateTimeFormatOptions, "dateStyle" | "timeStyle" | "timeZone">;

  // Each cell's own props are the value, the class name and, for a currency cell, the currency.
  // Everything else is a formatting option, so an added or narrowed one fails the comparison.
  expectTypeOf<
    Omit<ComponentProps<typeof DataTable.Number>, "value" | "className">
  >().toEqualTypeOf<NumberOptions>();
  expectTypeOf<
    Omit<ComponentProps<typeof DataTable.Currency>, "value" | "className" | "currency">
  >().toEqualTypeOf<NumberOptions>();
  expectTypeOf<
    Omit<ComponentProps<typeof DataTable.Date>, "value" | "className">
  >().toEqualTypeOf<DateOptions>();
  expectTypeOf<
    Omit<ComponentProps<typeof DataTable.DateTime>, "value" | "className">
  >().toEqualTypeOf<DateTimeOptions>();
});
