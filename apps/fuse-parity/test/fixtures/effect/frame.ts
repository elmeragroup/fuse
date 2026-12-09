// Fuse's Frame for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Frame } from "@elmeragroup/fuse-effect/frame";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRoot,
  TableRow,
} from "@elmeragroup/fuse-effect/table";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const FrameFixtureProps = Schema.Struct({ layout: Schema.Literals(["gutter", "stacked", "flush"]) });

/** The frame fixture's props. */
export type FrameFixtureOptions = typeof FrameFixtureProps.Type;

/** A gutter Frame. */
export const FRAME_DEFAULTS: FrameFixtureOptions = { layout: "gutter" };

/** The invoices both renderers draw in the Frame's table panel. */
export const FRAME_ROWS = [
  { id: "INV-001", amount: "250 kr" },
  { id: "INV-002", amount: "1 200 kr" },
] as const;

/** A Frame with a header, a text panel, a panel holding only a table, and a footer. */
const FrameFixture = Html.component({
  name: "FrameFixture",
  props: FrameFixtureProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Frame.Root(h, { layout: h.props.layout, element: h.div.class("w-96") }).children(
      Frame.Header(h).children(
        Frame.Title(h).children("Billing"),
        Frame.Description(h).children("Your plan and invoices")
      ),
      Frame.Panel(h).children("Pro plan, renews on 1 March."),
      Frame.Panel(h).children(
        TableRoot(h, { element: h.table.attr("aria-label", "Invoices") }).children(
          TableHeader(h).children(
            TableRow(h).children(TableHead(h).children("Invoice"), TableHead(h).children("Amount"))
          ),
          TableBody(h).children(
            FRAME_ROWS.map((row) =>
              TableRow(h)
                .key(row.id)
                .children(TableCell(h).children(row.id), TableCell(h).children(row.amount))
            )
          )
        )
      ),
      Frame.Footer(h).children("Billed yearly")
    ),
});

/**
 * Mounts a Fuse frame.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the frame before the test ends.
 */
export const mountFrame = (options: FrameFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(FrameFixture, options, container, { key }), parent);
