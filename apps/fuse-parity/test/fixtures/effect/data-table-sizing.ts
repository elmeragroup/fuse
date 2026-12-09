// The DataTable rows of slice three: the docs' Column resizing and Proportional widths demos.
// Parity, looks and the gallery mount these fixtures from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import * as DataTable from "@elmeragroup/fuse-effect/data-table";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** One support ticket, as the Column resizing and Proportional widths demos list them. */
export type Ticket = {
  readonly id: string;
  readonly subject: string;
  readonly channel: string;
  readonly status: string;
  readonly queue: string;
};

/** The three tickets of both demos. Proportional widths shows no queue. */
export const TICKETS: ReadonlyArray<Ticket> = [
  {
    id: "T-2041",
    subject: "Invoice sent to the wrong address",
    channel: "Email",
    status: "Open",
    queue: "Billing",
  },
  {
    id: "T-2042",
    subject: "Cannot log in after password reset",
    channel: "Chat",
    status: "Waiting",
    queue: "Accounts",
  },
  {
    id: "T-2043",
    subject: "Request to move the contract start date",
    channel: "Phone",
    status: "Solved",
    queue: "Contracts",
  },
];

const ResizableTickets = DataTable.define<Ticket>()({
  getRowId: (ticket) => ticket.id,
  columns: [
    DataTable.selectColumn<Ticket>({ getRowLabel: (ticket) => `Select ticket ${ticket.id}` }),
    { id: "id", name: "Ticket", size: 96, resizable: false, cell: DataTable.text() },
    {
      id: "subject",
      name: "Subject",
      header: DataTable.sortHeader,
      size: 280,
      minSize: 160,
      cell: DataTable.text(),
    },
    { id: "channel", name: "Channel", size: 120, minSize: 80, maxSize: 200, cell: DataTable.text() },
    {
      id: "status",
      name: "Status",
      header: DataTable.sortHeader,
      size: 120,
      minSize: 96,
      cell: DataTable.text(),
    },
    { id: "queue", name: "Queue", size: 140, minSize: 96, cell: DataTable.text() },
  ],
  sorting: { removal: false },
  sizing: {},
});

/** Subject and Channel share the width beside Ticket and Status as `2fr` and `1fr`. */
const WeightedTickets = DataTable.define<Ticket>()({
  getRowId: (ticket) => ticket.id,
  columns: [
    { id: "id", name: "Ticket", size: 96, resizable: false, cell: DataTable.text() },
    { id: "subject", name: "Subject", minSize: 160, weight: 2, cell: DataTable.text() },
    { id: "channel", name: "Channel", minSize: 96, weight: 1, cell: DataTable.text() },
    { id: "status", name: "Status", size: 120, minSize: 96, cell: DataTable.text() },
  ],
  sizing: {},
});

/** The demo each row draws. */
export const DataTableSizingDemo = Schema.Literals(["column-resizing", "proportional-widths"]);

/** The fixture's props. */
export type DataTableSizingFixtureOptions = { readonly demo: typeof DataTableSizingDemo.Type };

const SizingMessage = UiSchema.TaggedEnum({ Table: { intent: DataTable.Intent } });
type SizingMessage = typeof SizingMessage.Type;

const toMsg = (intent: DataTable.Intent): SizingMessage => SizingMessage.Table({ intent });

const definitionOf = (demo: typeof DataTableSizingDemo.Type) =>
  demo === "column-resizing" ? ResizableTickets : WeightedTickets;

const DataTableSizingFixture = Html.component({
  name: "DataTableSizingFixture",
  props: Schema.Struct({ demo: DataTableSizingDemo }),
  model: Schema.Struct({ table: DataTable.State }),
  message: SizingMessage,
}).make({
  init: () => ({ table: DataTable.makeState() }),
  update: {
    Table: ($, { intent }) =>
      $.evolve({
        table: DataTable.update(definitionOf($.props.demo), { data: TICKETS }, $.model.table, intent),
      }),
  },
  view: (h, model) => {
    const definition = definitionOf(h.props.demo);
    const snapshot = DataTable.derive(definition, { data: TICKETS }, model.table);
    return DataTable.view(h, { definition, snapshot, toMsg, locale: "en-US" }, (parts) =>
      parts.content({ label: "Support tickets" })
    );
  },
});

/**
 * Mounts one of slice three's DataTable demos.
 *
 * @param options - The demo.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountDataTableSizing = (options: DataTableSizingFixtureOptions, parent?: Element) =>
  mountEffect(
    (container, key) => BrowserHost.mount(DataTableSizingFixture, options, container, { key }),
    parent
  );
