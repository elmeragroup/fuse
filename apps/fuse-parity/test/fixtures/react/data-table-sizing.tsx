import { useState } from "react";
import type { ReactElement } from "react";

import {
  columnResizingFeature,
  columnSizingFeature,
  createSortedRowModel,
  functionalUpdate,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
} from "@tanstack/react-table";
import type { ColumnSizingState } from "@tanstack/react-table";

import { createFuseTableHook, selectColumn } from "@elmeragroup/fuse/data-table";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { TICKETS } from "../effect/data-table-sizing";
import type { DataTableSizingFixtureOptions, Ticket } from "../effect/data-table-sizing";
import { renderIn } from "../render-in";

// React Fuse drawing the docs' slice-three DataTable demos, as `../effect/data-table-sizing.ts`
// draws them. Each follows its demo under `apps/docs/src/app/(docs)/components/data-table/demos/`.
// The Column resizing demo keeps its widths in the page's storage, which the fixture leaves out, so
// every case starts from the column definitions' widths.

// A stable list: TanStack rebuilds the row model whenever `data` changes identity.
const TICKET_ROWS: Ticket[] = [...TICKETS];

const resizing = createFuseTableHook({
  features: tableFeatures({
    columnSizingFeature,
    columnResizingFeature,
    rowSelectionFeature,
    rowSortingFeature,
    sortedRowModel: createSortedRowModel(),
    sortFns,
  }),
  enableSortingRemoval: false,
  getRowId: (ticket: Ticket) => ticket.id,
});
const resizingColumns = resizing.createAppColumnHelper<Ticket>();
const RESIZING_COLUMNS = resizingColumns.columns([
  selectColumn(resizingColumns, { getRowLabel: (ticket) => `Select ticket ${ticket.id}` }),
  resizingColumns.accessor("id", {
    header: "Ticket",
    size: 96,
    enableResizing: false,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  resizingColumns.accessor("subject", {
    header: ({ header }) => (
      <>
        <header.SortButton>Subject</header.SortButton>
        <header.ResizeHandle columnName="Subject" />
      </>
    ),
    size: 280,
    minSize: 160,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  resizingColumns.accessor("channel", {
    header: ({ header }) => (
      <>
        Channel
        <header.ResizeHandle columnName="Channel" />
      </>
    ),
    size: 120,
    minSize: 80,
    maxSize: 200,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  resizingColumns.accessor("status", {
    header: ({ header }) => (
      <>
        <header.SortButton>Status</header.SortButton>
        <header.ResizeHandle columnName="Status" />
      </>
    ),
    size: 120,
    minSize: 96,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  resizingColumns.accessor("queue", {
    header: ({ header }) => (
      <>
        Queue
        <header.ResizeHandle columnName="Queue" />
      </>
    ),
    size: 140,
    minSize: 96,
    cell: ({ cell }) => <cell.TextCell />,
  }),
]);

function ColumnResizing(): ReactElement {
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({});
  const table = resizing.useAppTable({
    columns: RESIZING_COLUMNS,
    data: TICKET_ROWS,
    state: { columnSizing },
    onColumnSizingChange: (updater) => {
      setColumnSizing((old) => functionalUpdate(updater, old));
    },
  });
  return (
    <table.AppTable>
      <table.Content aria-label="Support tickets" />
    </table.AppTable>
  );
}

const weighted = createFuseTableHook({
  features: tableFeatures({ columnSizingFeature, columnResizingFeature }),
  getRowId: (ticket: Ticket) => ticket.id,
});
const weightedColumns = weighted.createAppColumnHelper<Ticket>();
const WEIGHTED_COLUMNS = weightedColumns.columns([
  weightedColumns.accessor("id", {
    header: "Ticket",
    size: 96,
    enableResizing: false,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  weightedColumns.accessor("subject", {
    header: ({ header }) => (
      <>
        Subject
        <header.ResizeHandle columnName="Subject" />
      </>
    ),
    minSize: 160,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  weightedColumns.accessor("channel", {
    header: ({ header }) => (
      <>
        Channel
        <header.ResizeHandle columnName="Channel" />
      </>
    ),
    minSize: 96,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  weightedColumns.accessor("status", {
    header: ({ header }) => (
      <>
        Status
        <header.ResizeHandle columnName="Status" />
      </>
    ),
    size: 120,
    minSize: 96,
    cell: ({ cell }) => <cell.TextCell />,
  }),
]);

/** Subject and Channel share the width beside Ticket and Status as `2fr` and `1fr`. */
const WEIGHTS = { subject: 2, channel: 1 };

function ProportionalWidths(): ReactElement {
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({});
  const table = weighted.useAppTable({
    columns: WEIGHTED_COLUMNS,
    data: TICKET_ROWS,
    state: { columnSizing },
    onColumnSizingChange: (updater) => {
      setColumnSizing((old) => functionalUpdate(updater, old));
    },
  });
  return (
    <table.AppTable>
      <table.Content aria-label="Support tickets" columnWeights={WEIGHTS} />
    </table.AppTable>
  );
}

function Demo({ demo }: DataTableSizingFixtureOptions): ReactElement {
  switch (demo) {
    case "column-resizing":
      return <ColumnResizing />;
    case "proportional-widths":
      return <ProportionalWidths />;
  }
}

/**
 * Renders React Fuse's slice-three DataTable demo, as `mountDataTableSizing` draws the adapter's.
 *
 * @param options - The demo.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderDataTableSizingOracle = (
  options: DataTableSizingFixtureOptions,
  theme: ThemeInput = fkasPrivate
) =>
  renderIn(
    <LocaleProvider locale="en-US">
      <Demo {...options} />
    </LocaleProvider>,
    theme
  );
