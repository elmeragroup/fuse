// Fuse's Table and VerticalTable for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import {
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRoot,
  TableRow,
  VerticalTableBody,
  VerticalTableHeader,
  VerticalTableKey,
  VerticalTableRoot,
  VerticalTableRow,
  VerticalTableValue,
} from "@elmeragroup/fuse-effect/table";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const TableFixtureProps = Schema.Struct({
  narrow: Schema.Boolean,
  variant: Schema.Literals(["default", "non-bordered-compact"]),
  loading: Schema.Boolean,
});

/** The table fixture's props. */
export type TableFixtureOptions = typeof TableFixtureProps.Type;

/**
 * A table at its own width, and a facts sheet with a loading value. A skeleton pulses for as long as
 * it shows, so looks, which waits for every animation to finish, draws the sheet without one.
 */
export const TABLE_DEFAULTS: TableFixtureOptions = { narrow: false, variant: "default", loading: true };

/** The rows both renderers draw, the second selected. */
export const TABLE_ROWS = [
  { id: "INV-001", status: "Paid", amount: "250 kr", selected: false },
  { id: "INV-002", status: "Pending", amount: "1 200 kr", selected: true },
] as const;

/**
 * A captioned invoice table, in a 6rem box when `narrow` so it scrolls, and a facts sheet with a
 * row header, a value that loads while `loading`, and a hidden row, in a box of whole-pixel
 * height, set inline so the standalone sheet keeps it too: looks stacks its two columns, so a
 * fractional height would start the second on a half pixel.
 */
const TableFixture = Html.component({
  name: "TableFixture",
  props: TableFixtureProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .class("flex flex-col gap-4")
      .attr("style", "height: 26rem")
      .children(
        h.div.attr("style", h.props.narrow ? "width: 6rem" : "width: 24rem").children(
          TableRoot(h).children(
            TableCaption(h).children("Recent invoices"),
            TableHeader(h).children(
              TableRow(h).children(
                TableHead(h).children("Invoice"),
                TableHead(h).children("Status"),
                TableHead(h).children("Amount")
              )
            ),
            TableBody(h).children(
              TABLE_ROWS.map((row) =>
                TableRow(h, { element: h.tr.attr("data-state", row.selected ? "selected" : undefined) })
                  .key(row.id)
                  .children(
                    TableCell(h).children(row.id),
                    TableCell(h).children(row.status),
                    TableCell(h).children(row.amount)
                  )
              )
            ),
            TableFooter(h).children(
              TableRow(h).children(
                TableCell(h, { element: h.td.attr("colspan", "2") }).children("Total"),
                TableCell(h).children("1 450 kr")
              )
            )
          )
        ),
        VerticalTableRoot(h, { variant: h.props.variant, element: h.div.class("w-96") }).children(
          VerticalTableHeader({ element: h.h2 }).children("Meter"),
          VerticalTableBody(h, {
            data: [
              { id: "number", label: "Meter number", value: "707057500012345678" },
              { id: "reading", label: "Last reading", value: "12 345 kWh", fontWeight: "bold" },
              { id: "next", label: "Next reading", value: "1 April", loading: h.props.loading },
            ],
            children: [
              VerticalTableRow(h).children(
                VerticalTableKey(h, { element: h.th.attr("scope", "row"), children: "Address" }),
                VerticalTableValue(h, { text: "default", children: "Storgata 1, 0155 Oslo" })
              ),
              VerticalTableRow(h, { hidden: true }).children(
                VerticalTableKey(h, { element: h.td, children: "Hidden" }),
                VerticalTableValue(h, { children: "Not shown" })
              ),
            ],
          })
        )
      ),
});

/**
 * Mounts a Fuse table and facts sheet.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts them before the test ends.
 */
export const mountTable = (options: TableFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(TableFixture, options, container, { key }), parent);
