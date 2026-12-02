"use client";

import { useState } from "react";

import {
  columnResizingFeature,
  columnSizingFeature,
  functionalUpdate,
  tableFeatures,
} from "@tanstack/react-table";
import type { ColumnSizingState } from "@tanstack/react-table";

import { createFuseTableHook } from "@elmeragroup/fuse/data-table";

type Ticket = {
  readonly id: string;
  readonly subject: string;
  readonly channel: string;
  readonly status: string;
};

const TICKETS: Ticket[] = [
  { id: "T-2041", subject: "Invoice sent to the wrong address", channel: "Email", status: "Open" },
  { id: "T-2042", subject: "Cannot log in after password reset", channel: "Chat", status: "Waiting" },
  { id: "T-2043", subject: "Request to move the contract start date", channel: "Phone", status: "Solved" },
];

const { useAppTable: useFuseTable, createAppColumnHelper } = createFuseTableHook({
  features: tableFeatures({ columnSizingFeature, columnResizingFeature }),
  getRowId: (ticket: Ticket) => ticket.id,
});

const columns = createAppColumnHelper<Ticket>();

const COLUMNS = columns.columns([
  columns.accessor("id", {
    header: "Ticket",
    size: 96,
    enableResizing: false,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  columns.accessor("subject", {
    header: ({ header }) => (
      <>
        Subject
        <header.ResizeHandle columnName="Subject" />
      </>
    ),
    minSize: 160,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  columns.accessor("channel", {
    header: ({ header }) => (
      <>
        Channel
        <header.ResizeHandle columnName="Channel" />
      </>
    ),
    minSize: 96,
    cell: ({ cell }) => <cell.TextCell />,
  }),
  columns.accessor("status", {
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

export function DataTableProportionalWidths() {
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({});

  const table = useFuseTable({
    columns: COLUMNS,
    data: TICKETS,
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
