import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { FrameHeader, FramePanel, FrameRoot, FrameTitle } from "@elmeragroup/fuse-effect/frame";
import { TableBody, TableCell, TableRoot, TableRow } from "@elmeragroup/fuse-effect/table";

import type { PageFamily } from "../family";

/** A Frame whose panel holds only a table, so it drops its padding. */
const FramePart = Html.component({
  name: "PackedFramePart",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    FrameRoot(h).children(
      FrameHeader(h).children(FrameTitle(h).children("Packed billing")),
      FramePanel(h, { element: h.div.attrs({ role: "group", "aria-label": "Packed table panel" }) }).children(
        TableRoot(h, { element: h.table.attr("aria-label", "Packed invoices") }).children(
          TableBody(h).children(TableRow(h).children(TableCell(h).children("INV-001")))
        )
      )
    ),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => FramePart(h, {}) };
