import { memo, useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";

/**
 * The orders tables the data table's browser suites drive: generated and handwritten rows, the
 * sorting, visibility, selection and pagination feature set, and a plain and a registered column
 * set. Suites write their expected rows and labels out by hand from these rows.
 */
import {
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createPaginatedRowModel,
  createSortedRowModel,
  functionalUpdate,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import type { Cell, ColumnSizingState, SortingState, Updater } from "@tanstack/react-table";

import { actionsColumn } from "../src/components/data-table/actions-column";
import { createFuseTableHook } from "../src/components/data-table/create-fuse-table-hook";
import { DataTable } from "../src/components/data-table/index";
import { selectColumn } from "../src/components/data-table/select-column";
import { DropdownMenu } from "../src/components/dropdown-menu";
import { Table } from "../src/components/table/table";
import { withLocale } from "./locale-matrix";
import { renderThemed } from "./themed-browser-render";

/** One order row. */
export type Order = { readonly id: number; readonly customer: string; readonly amount: number };

/** Orders numbered from 1: `Customer <n>` with an amount of `n × 1000.5`. */
function ordersOf(count: number): Order[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    customer: `Customer ${String(index + 1)}`,
    amount: (index + 1) * 1000.5,
  }));
}

// Module-level rows: TanStack resets the page index whenever `data` changes identity, so a fixture
// must not build its rows during render.
/** Three generated orders. */
export const ORDERS_3 = ordersOf(3);
/** Twenty-five generated orders, three pages of ten. */
export const ORDERS_25 = ordersOf(25);
/** No orders, for the empty state. */
export const NO_ORDERS: Order[] = [];

/** Three handwritten orders whose customers and amounts sort differently. */
export const ORDERS: Order[] = [
  { id: 1, customer: "Bergen", amount: 1234.5 },
  { id: 2, customer: "Alta", amount: 20 },
  { id: 3, customer: "Oslo", amount: 300 },
];

/**
 * Renders a node themed, under the `en-US` locale.
 *
 * @param node - The element to render.
 * @returns The render result, whose `rerender` renders its node under the same theme and locale.
 */
export function renderInEnglish(node: ReactElement) {
  const result = renderThemed(withLocale("en-US", node));
  return {
    ...result,
    rerender: (next: ReactElement): void => {
      result.rerender(withLocale("en-US", next));
    },
  };
}

/** Sorting, visibility, selection and client pagination. */
export const features = tableFeatures({
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
  sortFns,
});

const fuseTable = createFuseTableHook({
  features,
  getRowId: (order: Order) => String(order.id),
});

// Annotated through `typeof`: the inferred hook type names TanStack's store, which the
// declaration emit cannot reference.
/** The registered-parts table hook over {@link features}, keyed by order id. */
export const useFuseTable: typeof fuseTable.useAppTable = fuseTable.useAppTable;

/** The registered column helper for orders. */
export const appColumns = fuseTable.createAppColumnHelper<Order>();

/** A sortable Customer column and an unsortable Amount column, through the registered cells. */
export const registeredColumns = appColumns.columns([
  appColumns.accessor("customer", {
    header: ({ header }) => <header.SortButton>Customer</header.SortButton>,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  appColumns.accessor("amount", {
    header: "Amount",
    enableSorting: false,
    cell: ({ cell }) => <cell.NumberCell maximumFractionDigits={1} />,
  }),
]);

/** A plain Customer column for tables that do not use the registered parts. */
export const plainColumns = createColumnHelper<typeof features, Order>().columns([
  createColumnHelper<typeof features, Order>().accessor("customer", { header: "Customer" }),
]);

/** One support ticket row. */
export type Ticket = { readonly id: number; readonly subject: string; readonly status: string };

const TICKETS: Ticket[] = [
  { id: 101, subject: "Invoice copy", status: "Open" },
  { id: 102, subject: "Change of address", status: "Waiting" },
];

/** The width of the ticket table's Ticket column, which cannot be resized. */
export const TICKET_COLUMN_SIZE = 80;

const resizable = createFuseTableHook({
  features: tableFeatures({
    columnSizingFeature,
    columnResizingFeature,
    rowSelectionFeature,
    rowSortingFeature,
    sortedRowModel: createSortedRowModel(),
    sortFns,
  }),
  getRowId: (ticket: Ticket) => String(ticket.id),
});
const ticketColumns = resizable.createAppColumnHelper<Ticket>();

/** How many times the ticket table's body has rendered a Subject cell. */
export const subjectCellRenders = { count: 0 };

/**
 * The selection column, a Ticket column that cannot be resized, a sortable Subject column of 160px
 * between 120 and 200px, and a Status column of 100px with TanStack's default bounds. Every column
 * but the selection column renders a resize handle.
 */
const resizableTicketColumns = ticketColumns.columns([
  selectColumn(ticketColumns, { getRowLabel: (ticket) => `Select ticket ${String(ticket.id)}` }),
  ticketColumns.accessor("id", {
    header: ({ header }) => (
      <>
        Ticket
        <header.ResizeHandle columnName="Ticket" />
      </>
    ),
    size: TICKET_COLUMN_SIZE,
    enableResizing: false,
    cell: ({ cell }) => <cell.NumberCell useGrouping={false} />,
  }),
  ticketColumns.accessor("subject", {
    header: ({ header }) => (
      <>
        <header.SortButton>Subject</header.SortButton>
        <header.ResizeHandle columnName="Subject" />
      </>
    ),
    size: 160,
    minSize: 120,
    maxSize: 200,
    cell: ({ cell }) => {
      subjectCellRenders.count += 1;
      return <cell.TextCell />;
    },
  }),
  ticketColumns.accessor("status", {
    header: ({ header }) => (
      <>
        Status
        <header.ResizeHandle columnName="Status" />
      </>
    ),
    size: 100,
    enableSorting: false,
    cell: ({ cell }) => <cell.TextCell />,
  }),
]);

/**
 * A resizable ticket table that keeps `columnSizing` itself, as an app does.
 *
 * @param props - `onSizing`, called with every `columnSizing` state the table commits.
 * `canResize` sets `enableColumnResizing`, so `false` removes every handle. `locked` reports each
 * commit through `onSizing` but never stores it, as an app that refuses a resize does.
 * @returns The table.
 */
export function ResizableTicketTable({
  onSizing,
  canResize = true,
  locked = false,
}: {
  readonly onSizing?: (sizing: ColumnSizingState) => void;
  readonly canResize?: boolean;
  readonly locked?: boolean;
}): ReactElement {
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({});
  const table = resizable.useAppTable({
    columns: resizableTicketColumns,
    data: TICKETS,
    enableColumnResizing: canResize,
    state: { columnSizing },
    onColumnSizingChange: (updater) => {
      const next = functionalUpdate(updater, columnSizing);
      onSizing?.(next);
      if (!locked) {
        setColumnSizing(next);
      }
    },
  });
  return (
    <table.AppTable>
      <table.Content aria-label="Tickets" />
    </table.AppTable>
  );
}

/**
 * A resizable Ticket column of 24px, narrower than the handle's 32px minimum but above TanStack's
 * default `minSize` of 20, and the row-actions column.
 */
const compactTicketColumns = ticketColumns.columns([
  ticketColumns.accessor("id", {
    header: ({ header }) => (
      <>
        Ticket
        <header.ResizeHandle columnName="Ticket" />
      </>
    ),
    size: 24,
    cell: ({ cell }) => <cell.NumberCell useGrouping={false} />,
  }),
  actionsColumn(ticketColumns, {
    getRowName: (ticket) => ticket.subject,
    items: () => <DropdownMenu.Item>Open</DropdownMenu.Item>,
  }),
]);

/**
 * A sized ticket table with a column narrower than the handle's minimum and the row-actions column.
 *
 * @param props - `onSizing`, called with every `columnSizing` state the table commits.
 * @returns The table.
 */
export function CompactTicketTable({
  onSizing,
}: {
  readonly onSizing?: (sizing: ColumnSizingState) => void;
}): ReactElement {
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({});
  const table = resizable.useAppTable({
    columns: compactTicketColumns,
    data: TICKETS,
    state: { columnSizing },
    onColumnSizingChange: (updater) => {
      const next = functionalUpdate(updater, columnSizing);
      onSizing?.(next);
      setColumnSizing(next);
    },
  });
  return (
    <table.AppTable>
      <table.Content aria-label="Compact tickets" />
    </table.AppTable>
  );
}

/** A resizable Subject column of 160px whose handle sets its own 6px end inset, then a Status column. */
const insetHandleColumns = ticketColumns.columns([
  ticketColumns.accessor("subject", {
    header: ({ header }) => (
      <>
        Subject
        <header.ResizeHandle columnName="Subject" className="end-[6px]" />
      </>
    ),
    size: 160,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  ticketColumns.accessor("status", {
    header: "Status",
    size: 100,
    enableResizing: false,
    cell: ({ cell }) => <cell.TextCell />,
  }),
]);

/**
 * A sized ticket table whose Subject handle moves its inset with a `className`, in the header that
 * `table.Content` renders. The built styles hold only the library's own classes, so the table brings
 * the rule a consumer's Tailwind build writes for `end-[6px]`. The rule sits in a cascade layer, below
 * the unlayered built utilities, so it applies only when `cn` drops the handle's default inset.
 *
 * @returns The table.
 */
export function InsetHandleTicketTable(): ReactElement {
  const table = resizable.useAppTable({ columns: insetHandleColumns, data: TICKETS });
  return (
    <>
      <style>{"@layer utilities { .end-\\[6px\\] { inset-inline-end: 6px; } }"}</style>
      <table.AppTable>
        <table.Content aria-label="Inset tickets" />
      </table.AppTable>
    </>
  );
}

/**
 * A resizable Subject column of 100px and, last, a resizable Ticket column of 20px, TanStack's
 * default `minSize`, narrower than the handle's 24px target, as a saved width below the handle's
 * floor leaves a column.
 */
const narrowNeighborColumns = ticketColumns.columns([
  ticketColumns.accessor("subject", {
    header: ({ header }) => (
      <>
        Subject
        <header.ResizeHandle columnName="Subject" />
      </>
    ),
    size: 100,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  ticketColumns.accessor("id", {
    header: ({ header }) => (
      <>
        Ticket
        <header.ResizeHandle columnName="Ticket" />
      </>
    ),
    size: 20,
    cell: ({ cell }) => <cell.NumberCell useGrouping={false} />,
  }),
]);

/**
 * A sized ticket table whose last column, 20px wide, is narrower than the handle's target, beside
 * a column of 100px.
 *
 * @returns The table.
 */
export function NarrowNeighborTable(): ReactElement {
  const table = resizable.useAppTable({ columns: narrowNeighborColumns, data: TICKETS });
  return (
    <table.AppTable>
      <table.Content aria-label="Narrow tickets" />
    </table.AppTable>
  );
}

/**
 * A Subject column of 100px and, last, a resizable Status column of 100px whose header holds an
 * absolutely positioned 200px button that starts 40px before the column, over the end of Subject's
 * header, and ends 60px past the table.
 */
const overhangColumns = ticketColumns.columns([
  ticketColumns.accessor("subject", {
    header: "Subject",
    size: 100,
    enableResizing: false,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  ticketColumns.accessor("status", {
    header: ({ header }) => (
      <>
        Status
        <button type="button" style={{ position: "absolute", insetInlineStart: -40, top: 0, width: 200 }}>
          Filter
        </button>
        <header.ResizeHandle columnName="Status" />
      </>
    ),
    size: 100,
    cell: ({ cell }) => <cell.TextCell />,
  }),
]);

/**
 * A sized ticket table whose last header holds an absolutely positioned button wider than its
 * column, reaching past both of the column's edges.
 *
 * @returns The table.
 */
export function OverhangHeaderTable(): ReactElement {
  const table = resizable.useAppTable({ columns: overhangColumns, data: TICKETS });
  return (
    <table.AppTable>
      <table.Content aria-label="Overhang tickets" />
    </table.AppTable>
  );
}

// `DataTable.Body` reads the page size, so its table slice needs `rowPaginationFeature`.
const plainResizeFeatures = tableFeatures({
  columnSizingFeature,
  columnResizingFeature,
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns,
});
const plainTicketColumns = createColumnHelper<typeof plainResizeFeatures, Ticket>();

/**
 * A plain-parts Subject column of 160px between 120 and 200px, whose header label and resize
 * handle sit inside one element that toggles sorting on click, and a Status column of 100px.
 */
const plainResizableColumns = plainTicketColumns.columns([
  plainTicketColumns.accessor("subject", {
    header: ({ header }) => (
      // oxlint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- a click-to-sort header around the resize handle, so the tests can check the handle's clicks and double-clicks never reach it
      <div onClick={header.column.getToggleSortingHandler()}>
        Subject
        <DataTable.ResizeHandle header={header} columnName="Subject" />
      </div>
    ),
    size: 160,
    minSize: 120,
    maxSize: 200,
  }),
  plainTicketColumns.accessor("status", {
    header: ({ header }) => (
      <>
        Status
        <DataTable.ResizeHandle header={header} columnName="Status" />
      </>
    ),
    size: 100,
  }),
]);

/**
 * The ticket table from the plain parts, `DataTable.Header` and `DataTable.Body` in a plain
 * `Table.Root` with `w-0 table-fixed`, the pixel layout `DataTable.Root` sets, with sorting kept by
 * the table.
 *
 * @param props - `onSorting`, called with every sorting state the table commits.
 * @returns The table.
 */
export function PlainResizableTicketTable({
  onSorting,
}: {
  readonly onSorting?: (sorting: SortingState) => void;
}): ReactElement {
  const [sorting, setSorting] = useState<SortingState>([]);
  const table = useTable({
    features: plainResizeFeatures,
    columns: plainResizableColumns,
    data: TICKETS,
    state: { sorting },
    onSortingChange: (updater) => {
      const next = functionalUpdate(updater, sorting);
      onSorting?.(next);
      setSorting(next);
    },
  });
  return (
    <Table.Root aria-label="Plain tickets" className="w-0 table-fixed">
      <DataTable.Header table={table} />
      <DataTable.Body table={table} />
    </Table.Root>
  );
}

/**
 * The ticket table with header cells the app renders itself, as `DataTable.ResizeHandle`'s
 * `columnName` allows: a `Table.Head` positioned for the handle, named with `aria-label`, around
 * each column's name and handle, in a `Table.Header` of the app's own, above `DataTable.Body`.
 *
 * @returns The table.
 */
export function AppHeaderTicketTable(): ReactElement {
  const table = useTable({ features: plainResizeFeatures, columns: plainResizableColumns, data: TICKETS });
  return (
    <Table.Root aria-label="App header tickets">
      <Table.Header>
        <Table.Row>
          {table.getFlatHeaders().map((header) => {
            const name = header.column.id === "subject" ? "Subject" : "Status";
            return (
              <Table.Head key={header.id} aria-label={name} className="relative">
                {name}
                <DataTable.ResizeHandle header={header} columnName={name} />
              </Table.Head>
            );
          })}
        </Table.Row>
      </Table.Header>
      <DataTable.Body table={table} />
    </Table.Root>
  );
}

/** One queue assignment row. */
type Assignment = { readonly id: number; readonly queue: string; readonly channel: string };

const ASSIGNMENTS: Assignment[] = [
  { id: 1, queue: "Billing", channel: "Email" },
  { id: 2, queue: "Accounts", channel: "Chat" },
];

const assignmentTable = createFuseTableHook({
  features: tableFeatures({
    columnSizingFeature,
    columnResizingFeature,
    rowSortingFeature,
    sortedRowModel: createSortedRowModel(),
    sortFns,
  }),
  getRowId: (assignment: Assignment) => String(assignment.id),
});
const assignmentColumns = assignmentTable.createAppColumnHelper<Assignment>();

/**
 * Two resizable columns, the first in the table: a sortable Queue column of 100px with TanStack's
 * default bounds, whose label is wider than that, and a Channel column of 150px whose plain-text
 * label is wider than that too, and whose `maxSize` is `Infinity`, which TanStack reads as no
 * maximum.
 */
const resizableAssignmentColumns = assignmentColumns.columns([
  assignmentColumns.accessor("queue", {
    header: ({ header }) => (
      <>
        <header.SortButton>Assigned support queue</header.SortButton>
        <header.ResizeHandle columnName="Queue" />
      </>
    ),
    size: 100,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  assignmentColumns.accessor("channel", {
    header: ({ header }) => (
      <>
        Preferred reply channel
        <header.ResizeHandle columnName="Channel" />
      </>
    ),
    size: 150,
    maxSize: Number.POSITIVE_INFINITY,
    cell: ({ cell }) => <cell.TextCell />,
  }),
]);

/**
 * A resizable table whose two columns keep TanStack's default minimum, so the handles can take
 * them down to their minimum width.
 *
 * @returns The table.
 */
export function ResizableAssignmentTable(): ReactElement {
  const table = assignmentTable.useAppTable({ columns: resizableAssignmentColumns, data: ASSIGNMENTS });
  return (
    <table.AppTable>
      <table.Content aria-label="Assignments" />
    </table.AppTable>
  );
}

/**
 * A Ticket column of 80px that cannot be resized, and two resizable columns the weighted ticket
 * tables weight 12 to 3: Subject, 160px by default with a `minSize` of 120, and Status, 100px by
 * default with TanStack's default minimum, which the handle raises to 32px, and `statusMaxSize`.
 */
function weightedTicketColumnsOf(statusMaxSize: number) {
  return ticketColumns.columns([
    ticketColumns.accessor("id", {
      header: "Ticket",
      size: 80,
      enableResizing: false,
      cell: ({ cell }) => <cell.NumberCell useGrouping={false} />,
    }),
    ticketColumns.accessor("subject", {
      header: ({ header }) => (
        <>
          Subject
          <header.ResizeHandle columnName="Subject" />
        </>
      ),
      size: 160,
      minSize: 120,
      cell: ({ cell }) => <cell.TextCell />,
    }),
    ticketColumns.accessor("status", {
      header: ({ header }) => (
        <>
          Status
          <header.ResizeHandle columnName="Status" />
        </>
      ),
      size: 100,
      maxSize: statusMaxSize,
      cell: ({ cell }) => <cell.TextCell />,
    }),
  ]);
}

// TanStack's default `maxSize`, which reads as no maximum.
const weightedTicketColumns = weightedTicketColumnsOf(Number.MAX_SAFE_INTEGER);

/** The weighted ticket columns with a Status `maxSize` of 100px. */
const cappedWeightedTicketColumns = weightedTicketColumnsOf(100);

/** The weights of the weighted ticket tables, CSS `12fr` and `3fr`. */
export const TICKET_WEIGHTS = { subject: 12, status: 3 } as const;

/** Props for the weighted ticket tables. */
type WeightedTicketTableProps = {
  /** Called with every `columnSizing` state the table commits. */
  readonly onSizing?: (sizing: ColumnSizingState) => void;
  /** Whether the app refuses every commit, as an app that refuses a resize does. */
  readonly locked?: boolean;
  /** Whether Status stops at a `maxSize` of 100px. */
  readonly capped?: boolean;
  /** The table's `enableColumnResizing`. */
  readonly canResize?: boolean;
};

/**
 * The weighted ticket table through `table.Content`, keeping `columnSizing` as an app does.
 *
 * @param props - The table's recorder, whether it refuses commits, its Status bound and whether its
 * columns can resize.
 * @returns The table.
 */
export function WeightedTicketTable({
  onSizing,
  locked = false,
  capped = false,
  canResize = true,
}: WeightedTicketTableProps): ReactElement {
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({});
  const table = resizable.useAppTable({
    columns: capped ? cappedWeightedTicketColumns : weightedTicketColumns,
    data: TICKETS,
    enableColumnResizing: canResize,
    state: { columnSizing },
    onColumnSizingChange: (updater) => {
      const next = functionalUpdate(updater, columnSizing);
      onSizing?.(next);
      if (!locked) {
        setColumnSizing(next);
      }
    },
  });
  return (
    <table.AppTable>
      <table.Content aria-label="Weighted tickets" columnWeights={TICKET_WEIGHTS} />
    </table.AppTable>
  );
}

const plainWeightedColumns = plainTicketColumns.columns([
  plainTicketColumns.accessor("id", { header: "Ticket", size: 80, enableResizing: false }),
  plainTicketColumns.accessor("subject", {
    header: ({ header }) => (
      <>
        Subject
        <DataTable.ResizeHandle header={header} columnName="Subject" />
      </>
    ),
    size: 160,
    minSize: 120,
  }),
  plainTicketColumns.accessor("status", {
    header: ({ header }) => (
      <>
        Status
        <DataTable.ResizeHandle header={header} columnName="Status" />
      </>
    ),
    size: 100,
  }),
]);

/**
 * The weighted ticket table from the plain parts, `DataTable.Header` and `DataTable.Body` in a
 * `DataTable.Root` that takes the weights, after a Stop resizing button. The button turns
 * `enableColumnResizing` off through `table.setOptions`, as an app may, and renders the component
 * again.
 *
 * @returns The button and the table.
 */
export function PlainWeightedTicketTable(): ReactElement {
  const table = useTable({ features: plainResizeFeatures, columns: plainWeightedColumns, data: TICKETS });
  const [, setRenders] = useState(0);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          table.setOptions((options) => ({ ...options, enableColumnResizing: false }));
          setRenders((count) => count + 1);
        }}>
        Stop resizing
      </button>
      <DataTable.Root table={table} columnWeights={TICKET_WEIGHTS} aria-label="Plain weighted tickets">
        <DataTable.Header table={table} />
        <DataTable.Body table={table} />
      </DataTable.Root>
    </>
  );
}

/** A two-column pair table's column bounds. */
type PairColumns = {
  /** A's `minSize`. */
  readonly aMinSize?: number;
  /** A's `maxSize`. */
  readonly aMaxSize?: number;
  /** B's `minSize`. */
  readonly bMinSize?: number;
  /** B's `maxSize`. */
  readonly bMaxSize?: number;
};

/** Two resizable plain-parts columns, A and B, of 100px, over the ticket rows. */
const pairColumnTemplate = plainTicketColumns.columns([
  plainTicketColumns.accessor("subject", {
    id: "a",
    header: ({ header }) => (
      <>
        A
        <DataTable.ResizeHandle header={header} columnName="A" />
      </>
    ),
    size: 100,
  }),
  plainTicketColumns.accessor("status", {
    id: "b",
    header: ({ header }) => (
      <>
        B
        <DataTable.ResizeHandle header={header} columnName="B" />
      </>
    ),
    size: 100,
  }),
]);

/**
 * The pair's columns with their bounds. Each keeps the template's header renderer, so a new bound
 * reaches the handles a table has mounted instead of mounting new ones.
 */
function pairColumnsOf({ aMinSize, aMaxSize, bMinSize, bMaxSize }: PairColumns) {
  return pairColumnTemplate.map((column) => {
    const [minSize, maxSize] = column.id === "a" ? [aMinSize, aMaxSize] : [bMinSize, bMaxSize];
    let bounded = column;
    if (minSize !== undefined) {
      bounded = { ...bounded, minSize };
    }
    if (maxSize !== undefined) {
      bounded = { ...bounded, maxSize };
    }
    return bounded;
  });
}

/** Props for the pair tables. */
type PairTableProps = PairColumns & {
  /** Called with every `columnSizing` state the table's state takes after the first render. */
  readonly onSizing?: (sizing: ColumnSizingState) => void;
  /** The `columnSizing` state the table starts with. */
  readonly initialSizing?: ColumnSizingState;
};

/**
 * Records every `columnSizing` state the table takes, from its atom, so the table keeps its own state
 * and nothing re-renders the component that made it.
 */
function useSizingRecorder(
  atom: {
    readonly subscribe: (listener: (sizing: ColumnSizingState) => void) => { unsubscribe: () => void };
  },
  onSizing: ((sizing: ColumnSizingState) => void) | undefined
): void {
  useEffect(() => {
    if (onSizing === undefined) {
      return undefined;
    }
    const subscription = atom.subscribe(onSizing);
    return () => {
      subscription.unsubscribe();
    };
  }, [atom, onSizing]);
}

/**
 * The pair weighted 1 to 1 in a `DataTable.Root`, composed as an app with a narrow `useTable`
 * selector does: the table keeps its own column widths, the component never renders again, and only
 * `DataTable.Header`, inside `table.Subscribe`, follows the widths.
 *
 * @param props - The columns' bounds, the recorder, the starting widths and the hook to save widths.
 * @returns The table.
 */
export function WeightedPairTable({
  aMinSize,
  aMaxSize,
  bMinSize,
  bMaxSize,
  onSizing,
  initialSizing,
  onSetSizing,
}: PairTableProps & {
  /** Called once with the table's `setColumnSizing`, so a test can save widths as the app. */
  readonly onSetSizing?: (setSizing: (update: (old: ColumnSizingState) => ColumnSizingState) => void) => void;
}): ReactElement {
  const columns = useMemo(
    () => pairColumnsOf({ aMinSize, aMaxSize, bMinSize, bMaxSize }),
    [aMinSize, aMaxSize, bMinSize, bMaxSize]
  );
  const table = useTable(
    {
      features: plainResizeFeatures,
      columns,
      data: TICKETS,
      initialState: { columnSizing: initialSizing ?? {} },
    },
    () => ({})
  );
  useSizingRecorder(table.atoms.columnSizing, onSizing);
  useEffect(() => {
    onSetSizing?.((update) => {
      table.setColumnSizing(update);
    });
  }, [table, onSetSizing]);
  return (
    <DataTable.Root table={table} columnWeights={{ a: 1, b: 1 }} aria-label="Pair">
      <table.Subscribe source={table.atoms.columnSizing}>
        {() => <DataTable.Header table={table} />}
      </table.Subscribe>
      <DataTable.Body table={table} />
    </DataTable.Root>
  );
}

/** The batch of `columnSizing` updates a `BatchedPairTable` app holds until it flushes them. */
export type SizingBatch = {
  /** Holds an update of the app's own after the ones the table sent so far. */
  readonly queue: (update: (old: ColumnSizingState) => ColumnSizingState) => void;
  /** Applies the held updates in order to the app's state. */
  readonly flush: () => void;
};

/**
 * The pair weighted 1 to 1 with B's `maxSize` at 100px, behind an app that controls `columnSizing`,
 * starting from B's saved 150px, and batches its updates: the table's updates and the app's own wait
 * until the test flushes them.
 *
 * @param props - The recorder of each `columnSizing` state the app applies, and `onBatch`, called
 * once with the batch.
 * @returns The table.
 */
export function BatchedPairTable({
  onSizing,
  onBatch,
}: Pick<PairTableProps, "onSizing"> & { readonly onBatch: (batch: SizingBatch) => void }): ReactElement {
  const [columns] = useState(() => pairColumnsOf({ bMaxSize: 100 }));
  const [initial] = useState<ColumnSizingState>(() => ({ b: 150 }));
  const [columnSizing, setColumnSizing] = useState(initial);
  const [pending] = useState<Array<Updater<ColumnSizingState>>>(() => []);
  const table = useTable({
    features: plainResizeFeatures,
    columns,
    data: TICKETS,
    state: { columnSizing },
    onColumnSizingChange: (updater) => {
      pending.push(updater);
    },
  });
  useEffect(() => {
    onBatch({
      queue: (update) => {
        pending.push(update);
      },
      flush: () => {
        const updates = pending.splice(0);
        setColumnSizing((old) =>
          updates.reduce<ColumnSizingState>((state, update) => functionalUpdate(update, state), old)
        );
      },
    });
  }, [onBatch, pending]);
  useEffect(() => {
    if (columnSizing !== initial) {
      onSizing?.(columnSizing);
    }
  }, [columnSizing, initial, onSizing]);
  return (
    <DataTable.Root table={table} columnWeights={{ a: 1, b: 1 }} aria-label="Pair">
      <DataTable.Header table={table} />
      <DataTable.Body table={table} />
    </DataTable.Root>
  );
}

/**
 * Two `DataTable.Root` views of one pair table weighted 1 to 1, Pair and Pair copy, as an app that
 * shows the same table twice does. The table keeps its own column widths.
 *
 * @param props - The recorder.
 * @returns The two tables.
 */
export function SharedPairViews({ onSizing }: Pick<PairTableProps, "onSizing">): ReactElement {
  const [columns] = useState(() => pairColumnsOf({}));
  const table = useTable({ features: plainResizeFeatures, columns, data: TICKETS });
  useSizingRecorder(table.atoms.columnSizing, onSizing);
  return (
    <>
      {["Pair", "Pair copy"].map((label) => (
        <DataTable.Root key={label} table={table} columnWeights={{ a: 1, b: 1 }} aria-label={label}>
          <DataTable.Header table={table} />
          <DataTable.Body table={table} />
        </DataTable.Root>
      ))}
    </>
  );
}

/** `DataTable.Row` memoized, as an app may memoize the rows it renders through `children`. */
const MemoizedRow = memo(DataTable.Row<Cell<typeof plainResizeFeatures, Ticket, unknown>>);

/**
 * The pair as a pixel `DataTable.Content`, composed as an app with a narrow `useTable` selector
 * does, so the component never renders again, beside a Hide A button that hides column A.
 *
 * @param props - The rows, `"memoized"` to render each through a memoized `DataTable.Row`.
 * @returns The button and the table.
 */
export function HidingPairTable({
  rows = "default",
}: {
  readonly rows?: "default" | "memoized";
}): ReactElement {
  const [columns] = useState(() => pairColumnsOf({}));
  const table = useTable({ features: plainResizeFeatures, columns, data: TICKETS }, () => ({}));
  const content =
    rows === "memoized" ? (
      <DataTable.Content table={table} aria-label="Pair">
        {(row) => <MemoizedRow table={table} row={row} />}
      </DataTable.Content>
    ) : (
      <DataTable.Content table={table} aria-label="Pair" />
    );
  return (
    <>
      <button
        type="button"
        onClick={() => {
          table.setColumnVisibility({ a: false });
        }}>
        Hide A
      </button>
      {content}
    </>
  );
}

/**
 * The pair as a pixel `DataTable.Content` behind a narrow `useTable` selector, each row a memoized
 * `DataTable.Row`, whose A cells call `onCellRender` each time their template renders.
 *
 * @param props - `onCellRender`, read once at the first render, and the sizing recorder.
 * @returns The table.
 */
export function CountingPairTable({
  onCellRender,
  onSizing,
}: Pick<PairTableProps, "onSizing"> & { readonly onCellRender: () => void }): ReactElement {
  const [columns] = useState(() =>
    pairColumnsOf({}).map((column) =>
      column.id === "a"
        ? {
            ...column,
            cell: ({ row }: { readonly row: { readonly original: Ticket } }) => {
              onCellRender();
              return row.original.subject;
            },
          }
        : column
    )
  );
  const table = useTable({ features: plainResizeFeatures, columns, data: TICKETS }, () => ({}));
  useSizingRecorder(table.atoms.columnSizing, onSizing);
  return (
    <DataTable.Content table={table} aria-label="Pair">
      {(row) => <MemoizedRow table={table} row={row} />}
    </DataTable.Content>
  );
}

/**
 * The pair as a pixel table in a plain `Table.Root` with `w-0 table-fixed`, which needs no
 * `DataTable.Root`.
 *
 * @param props - The columns' bounds, the recorder and the starting widths.
 * @returns The table.
 */
export function PixelPairTable({ bMaxSize, onSizing, initialSizing }: PairTableProps): ReactElement {
  const [columns] = useState(() => pairColumnsOf({ bMaxSize }));
  const table = useTable({
    features: plainResizeFeatures,
    columns,
    data: TICKETS,
    initialState: { columnSizing: initialSizing ?? {} },
  });
  useSizingRecorder(table.atoms.columnSizing, onSizing);
  return (
    <Table.Root aria-label="Pair" className="w-0 table-fixed">
      <DataTable.Header table={table} />
      <DataTable.Body table={table} />
    </Table.Root>
  );
}

const innerColumns = plainTicketColumns.columns([
  plainTicketColumns.accessor("subject", { id: "x", header: "X", size: 70 }),
  plainTicketColumns.accessor("status", { id: "y", header: "Y", size: 90 }),
]);

/** A pixel table of two columns, X of 70px and Y of 90px, in a plain `Table.Root`. */
function InnerTable(): ReactElement {
  const table = useTable({ features: plainResizeFeatures, columns: innerColumns, data: TICKETS });
  return (
    <Table.Root aria-label="Inner" className="w-0 table-fixed">
      <DataTable.Header table={table} />
      <DataTable.Body table={table} />
    </Table.Root>
  );
}

const outerColumns = plainTicketColumns.columns([
  plainTicketColumns.accessor("subject", { id: "a", header: "A", cell: () => <InnerTable /> }),
  plainTicketColumns.accessor("status", { id: "b", header: "B" }),
]);

/**
 * A weighted `DataTable.Content` of one row whose first cell holds `InnerTable`, a table of its own
 * with its own `DataTable.Header`.
 *
 * @returns The outer table.
 */
export function NestedTables(): ReactElement {
  const table = useTable({ features: plainResizeFeatures, columns: outerColumns, data: TICKETS.slice(0, 1) });
  return <DataTable.Content table={table} columnWeights={{ a: 1, b: 1 }} aria-label="Outer" />;
}
