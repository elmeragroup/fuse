import { useMemo, useState } from "react";
import type { ReactElement } from "react";

import {
  columnFacetingFeature,
  columnFilteringFeature,
  createColumnHelper,
  createFacetedMinMaxValues,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import type { ColumnFiltersState } from "@tanstack/react-table";

import { Calendar } from "@elmeragroup/fuse/calendar";
import {
  createDataTableFilterFn,
  DataTableFilter,
  defineFilterFields,
} from "@elmeragroup/fuse/data-table-filter";
import type { DateEditorState } from "@elmeragroup/fuse/data-table-filter";
import {
  CalendarBlank,
  Circle,
  CurrencyCircleDollar,
  ListChecks,
  Money,
  Package,
  Receipt,
  User,
} from "@elmeragroup/fuse/icons";
import { RangeCalendar } from "@elmeragroup/fuse/range-calendar";
import "@elmeragroup/fuse/temporal-polyfill";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import {
  fetchServerOrders,
  initialFilters,
  ORDERS,
  PRODUCT_OPTIONS,
  PRODUCTS,
  SERVER_ORDERS,
  TICKETS,
} from "../../../../../packages/fuse-effect/test/data-table-filter-fixture";
import type {
  Demo,
  Order,
  Product,
  ServerOrder,
  Ticket,
} from "../../../../../packages/fuse-effect/test/data-table-filter-fixture";
import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

// React Fuse drawing the DataTableFilter docs demos, as `../effect/data-table-filter.ts` draws
// them, on the same rows. Each follows its demo under
// `apps/docs/src/app/(docs)/components/data-table-filter/demos/`.

const STATUS_OPTIONS = [
  { value: "draft", label: "Draft" },
  { value: "pending", label: "Pending" },
  { value: "paid", label: "Paid" },
  { value: "overdue", label: "Overdue" },
] as const;

const SHORT_STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "paid", label: "Paid" },
  { value: "overdue", label: "Overdue" },
] as const;

const NOK = { style: "currency", currency: "NOK", maximumFractionDigits: 0 } as const;

const PRESETS = ["today", "yesterday", "thisWeek", "lastWeek", "thisMonth", "lastMonth"] as const;

const ORDER_FIELDS = defineFilterFields<Order>()({
  customer: { kind: "text", label: "Customer", icon: <User /> },
  status: { kind: "option", label: "Status", icon: <Circle />, options: STATUS_OPTIONS, order: "count" },
  tags: {
    kind: "multiOption",
    label: "Tags",
    icon: <ListChecks />,
    options: [
      { value: "priority", label: "Priority" },
      { value: "recurring", label: "Recurring" },
      { value: "export", label: "Export" },
    ],
  },
  amount: { kind: "number", label: "Amount", icon: <Money />, format: NOK, step: 100 },
  created: { kind: "date", label: "Created", icon: <CalendarBlank /> },
  invoiced: { kind: "boolean", label: "Invoiced", icon: <Receipt /> },
});

const SERVER_FIELDS = defineFilterFields<ServerOrder>()({
  customer: { kind: "text", label: "Customer", icon: <User /> },
  status: { kind: "option", label: "Status", icon: <Circle />, options: STATUS_OPTIONS },
  amount: { kind: "number", label: "Amount", icon: <Money />, format: NOK, step: 100 },
  large: { kind: "boolean", label: "Large orders only", icon: <CurrencyCircleDollar />, toggle: true },
});

const PRODUCT_FIELDS = defineFilterFields<Product>()({
  customer: { kind: "text", label: "Customer", icon: <User /> },
  product: { kind: "option", label: "Product", icon: <Package />, options: PRODUCT_OPTIONS, order: "count" },
});

const TOGGLE_FIELDS = defineFilterFields<Ticket>()({
  mine: { kind: "boolean", label: "My orders", icon: <User />, toggle: true },
  status: { kind: "option", label: "Status", icon: <Circle />, options: SHORT_STATUS_OPTIONS },
  created: { kind: "date", label: "Created", icon: <CalendarBlank />, presets: PRESETS },
});

const TICKET_FIELDS = defineFilterFields<Ticket>()({
  status: { kind: "option", label: "Status", icon: <Circle />, options: SHORT_STATUS_OPTIONS },
  created: { kind: "date", label: "Created", icon: <CalendarBlank />, presets: PRESETS },
});

const features = tableFeatures({
  columnFilteringFeature,
  columnFacetingFeature,
  filteredRowModel: createFilteredRowModel(),
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  facetedMinMaxValues: createFacetedMinMaxValues(),
  filterFns: { dataTableFilter: createDataTableFilterFn({ timeZone: "Europe/Oslo" }) },
});

const orderColumns = createColumnHelper<typeof features, Order>();
const ORDER_COLUMNS = orderColumns.columns([
  orderColumns.accessor("customer", {}),
  orderColumns.accessor("status", {}),
  orderColumns.accessor("tags", { getUniqueValues: (order) => [...order.tags] }),
  orderColumns.accessor("amount", {}),
  orderColumns.accessor("created", {}),
  orderColumns.accessor("invoiced", {}),
]);

const productColumns = createColumnHelper<typeof features, Product>();
const PRODUCT_COLUMNS = productColumns.columns([
  productColumns.accessor("customer", {}),
  productColumns.accessor("product", {}),
]);

const ticketColumns = createColumnHelper<typeof features, Ticket>();
const TOGGLE_COLUMNS = ticketColumns.columns([
  ticketColumns.accessor("mine", {}),
  ticketColumns.accessor("status", {}),
  ticketColumns.accessor("created", {}),
]);
const TICKET_COLUMNS = ticketColumns.columns([
  ticketColumns.accessor("status", {}),
  ticketColumns.accessor("created", {}),
]);

const serverFeatures = tableFeatures({ columnFilteringFeature });
const serverColumns = createColumnHelper<typeof serverFeatures, ServerOrder>();
const SERVER_COLUMNS = serverColumns.columns([
  serverColumns.accessor("customer", {}),
  serverColumns.accessor("status", {}),
  serverColumns.accessor("amount", {}),
]);

// Stable lists: TanStack rebuilds the row model whenever `data` changes identity.
const ORDER_ROWS: Order[] = [...ORDERS];
const PRODUCT_ROWS: Product[] = [...PRODUCTS];
const TICKET_ROWS: Ticket[] = [...TICKETS];
const NO_ORDERS: ServerOrder[] = [];

const initial = (demo: Demo): ColumnFiltersState => initialFilters(demo).map((entry) => ({ ...entry }));

function Output({ shown, of }: { readonly shown: number; readonly of: number }): ReactElement {
  return (
    <output aria-label="Orders shown" className="text-sm text-muted-foreground tabular-nums">
      {`${String(shown)} of ${String(of)} orders`}
    </output>
  );
}

function DefaultDemo(): ReactElement {
  const table = useTable({
    features,
    columns: ORDER_COLUMNS,
    data: ORDER_ROWS,
    defaultColumn: { filterFn: "dataTableFilter" },
    getRowId: (order) => order.id,
  });
  const matching = table.getRowModel().rows.length;
  return (
    <DataTableFilter.Root table={table} fields={ORDER_FIELDS} timeZone="Europe/Oslo">
      <div className="flex w-full min-w-0 flex-col gap-4">
        <DataTableFilter.Bar aria-label="Order filters" />
        <DataTableFilter.Content />
        <DataTableFilter.ValueContent />
        <div className="flex items-center gap-3">
          <Output shown={matching} of={ORDERS.length} />
          {matching === 0 && <DataTableFilter.Clear />}
        </div>
      </div>
    </DataTableFilter.Root>
  );
}

function ServerDemo(): ReactElement {
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  // The server answers at once, as the Effect fixture's stand-in does.
  const result = useMemo(() => fetchServerOrders(columnFilters), [columnFilters]);
  const table = useTable({
    features: serverFeatures,
    columns: SERVER_COLUMNS,
    data: NO_ORDERS,
    manualFiltering: true,
    state: { columnFilters },
    onColumnFiltersChange: setColumnFilters,
  });
  return (
    <DataTableFilter.Root table={table} fields={SERVER_FIELDS} facets={result.facets}>
      <div className="flex w-full min-w-0 flex-col gap-4">
        <DataTableFilter.Bar aria-label="Order filters" />
        <DataTableFilter.Content />
        <DataTableFilter.ValueContent />
        <Output shown={result.total} of={SERVER_ORDERS.length} />
      </div>
    </DataTableFilter.Root>
  );
}

function ProductFooter(): ReactElement {
  return (
    <DataTableFilter.ValuesFooter fields={["product"]}>
      <DataTableFilter.SelectAllValues />
      <DataTableFilter.ClearValues />
      <DataTableFilter.Done />
    </DataTableFilter.ValuesFooter>
  );
}

function ProductEditor(): ReactElement {
  return (
    <DataTableFilter.Editor>
      <DataTableFilter.OptionEditor>
        <ProductFooter />
      </DataTableFilter.OptionEditor>
      <DataTableFilter.TextEditor />
    </DataTableFilter.Editor>
  );
}

function HighCardinalityDemo(): ReactElement {
  const table = useTable({
    features,
    columns: PRODUCT_COLUMNS,
    data: PRODUCT_ROWS,
    defaultColumn: { filterFn: "dataTableFilter" },
    getRowId: (order) => order.id,
    initialState: { columnFilters: initial("high") },
  });
  return (
    <DataTableFilter.Root table={table} fields={PRODUCT_FIELDS}>
      <div className="flex w-full min-w-0 flex-col gap-4">
        <DataTableFilter.Bar aria-label="Order filters" />
        <DataTableFilter.Content>
          <DataTableFilter.FieldList>
            <ProductFooter />
          </DataTableFilter.FieldList>
          <ProductEditor />
        </DataTableFilter.Content>
        <DataTableFilter.ValueContent>
          <ProductEditor />
        </DataTableFilter.ValueContent>
        <Output shown={table.getRowModel().rows.length} of={PRODUCTS.length} />
      </div>
    </DataTableFilter.Root>
  );
}

function ToggleDemo(): ReactElement {
  const table = useTable({
    features,
    columns: TOGGLE_COLUMNS,
    data: TICKET_ROWS,
    defaultColumn: { filterFn: "dataTableFilter" },
    getRowId: (order) => order.id,
    initialState: { columnFilters: initial("toggle") },
  });
  return (
    <DataTableFilter.Root table={table} fields={TOGGLE_FIELDS} timeZone="Europe/Oslo">
      <div className="flex w-full min-w-0 flex-col gap-4">
        <DataTableFilter.Bar aria-label="Order filters" />
        <DataTableFilter.Content />
        <DataTableFilter.ValueContent />
        <Output shown={table.getRowModel().rows.length} of={TICKETS.length} />
      </div>
    </DataTableFilter.Root>
  );
}

/** The ticket demos' table, and the filter's Root around `children`. */
function TicketDemo({
  demo,
  children,
}: {
  readonly demo: Demo;
  readonly children: (shown: ReactElement) => ReactElement;
}): ReactElement {
  const table = useTable({
    features,
    columns: TICKET_COLUMNS,
    data: TICKET_ROWS,
    defaultColumn: { filterFn: "dataTableFilter" },
    getRowId: (order) => order.id,
    initialState: { columnFilters: initial(demo) },
  });
  return (
    <DataTableFilter.Root table={table} fields={TICKET_FIELDS} timeZone="Europe/Oslo">
      <div className="flex w-full min-w-0 flex-col gap-4">
        {children(<Output shown={table.getRowModel().rows.length} of={TICKETS.length} />)}
      </div>
    </DataTableFilter.Root>
  );
}

function ComposedDemo(): ReactElement {
  return (
    <TicketDemo demo="composed">
      {(shown) => (
        <>
          <DataTableFilter.Bar aria-label="Order filters">
            <DataTableFilter.Trigger />
            <DataTableFilter.Chips>
              <DataTableFilter.Chip>
                <DataTableFilter.Subject />
                <DataTableFilter.Value />
                <DataTableFilter.Remove />
              </DataTableFilter.Chip>
            </DataTableFilter.Chips>
            <DataTableFilter.Clear />
          </DataTableFilter.Bar>
          <DataTableFilter.Content />
          <DataTableFilter.ValueContent />
          {shown}
        </>
      )}
    </TicketDemo>
  );
}

function StatusFooter(): ReactElement {
  return (
    <DataTableFilter.ValuesFooter fields={["status"]}>
      <DataTableFilter.SelectAllValues />
      <DataTableFilter.ClearValues />
      <DataTableFilter.Done />
    </DataTableFilter.ValuesFooter>
  );
}

function FooterDemo(): ReactElement {
  return (
    <TicketDemo demo="footer">
      {(shown) => (
        <>
          <DataTableFilter.Bar aria-label="Order filters" />
          <DataTableFilter.Content>
            <DataTableFilter.FieldList>
              <StatusFooter />
            </DataTableFilter.FieldList>
            <DataTableFilter.Editor>
              <DataTableFilter.DateEditor />
            </DataTableFilter.Editor>
          </DataTableFilter.Content>
          <DataTableFilter.ValueContent>
            <DataTableFilter.Editor>
              <DataTableFilter.OptionEditor>
                <StatusFooter />
              </DataTableFilter.OptionEditor>
              <DataTableFilter.DateEditor />
            </DataTableFilter.Editor>
          </DataTableFilter.ValueContent>
          {shown}
        </>
      )}
    </TicketDemo>
  );
}

function OrderDateCalendar({ field, target, values, onValueChange }: DateEditorState): ReactElement {
  const [start, end] = values;
  if (target === "range") {
    return (
      <RangeCalendar.Root
        aria-label={field.label}
        value={
          start !== undefined && end !== undefined
            ? { start: Temporal.PlainDate.from(start), end: Temporal.PlainDate.from(end) }
            : null
        }
        onValueChange={(range) => {
          onValueChange([range.start.toString(), range.end.toString()]);
        }}>
        <RangeCalendar.Header>
          <RangeCalendar.DecrementMonth />
          <RangeCalendar.VisibleRangeHeading />
          <RangeCalendar.IncrementMonth />
        </RangeCalendar.Header>
        <RangeCalendar.Months />
      </RangeCalendar.Root>
    );
  }
  return (
    <Calendar.Root
      aria-label={field.label}
      value={start === undefined ? null : Temporal.PlainDate.from(start)}
      onValueChange={(day) => {
        onValueChange([day.toString()]);
      }}>
      <Calendar.Header>
        <Calendar.DecrementMonth />
        <Calendar.VisibleRangeHeading />
        <Calendar.IncrementMonth />
      </Calendar.Header>
      <Calendar.Months />
    </Calendar.Root>
  );
}

function CalendarEditor(): ReactElement {
  return (
    <DataTableFilter.Editor>
      <DataTableFilter.OptionEditor />
      <DataTableFilter.DateEditor>{(editor) => <OrderDateCalendar {...editor} />}</DataTableFilter.DateEditor>
    </DataTableFilter.Editor>
  );
}

function CalendarDemo(): ReactElement {
  return (
    <TicketDemo demo="calendar">
      {(shown) => (
        <>
          <DataTableFilter.Bar aria-label="Order filters" />
          <DataTableFilter.Content>
            <DataTableFilter.FieldList />
            <CalendarEditor />
          </DataTableFilter.Content>
          <DataTableFilter.ValueContent>
            <CalendarEditor />
          </DataTableFilter.ValueContent>
          {shown}
        </>
      )}
    </TicketDemo>
  );
}

const DEMOS = {
  default: DefaultDemo,
  server: ServerDemo,
  high: HighCardinalityDemo,
  toggle: ToggleDemo,
  composed: ComposedDemo,
  footer: FooterDemo,
  calendar: CalendarDemo,
} satisfies Readonly<Record<Demo, () => ReactElement>>;

/**
 * Renders one of React Fuse's DataTableFilter demos, as `mountFilterDemo` draws the adapter's.
 *
 * @param demo - The demo.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderDataTableFilterOracle = (demo: Demo, theme: ThemeInput = fkasPrivate) => {
  const Drawn = DEMOS[demo];
  return renderIn(
    <LocaleProvider locale="en-US">
      <Drawn />
    </LocaleProvider>,
    theme
  );
};
