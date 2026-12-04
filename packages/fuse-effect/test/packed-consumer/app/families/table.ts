import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { TableBody, TableCell, TableRoot, TableRow } from "@elmeragroup/fuse-effect/table";

import type { PageFamily } from "../family";

/** A table wider than its 120px box, so its viewport is a named tab stop. */
const TablePart = Html.component({
  name: "PackedTablePart",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attr("style", "width: 120px")
      .children(
        TableRoot(h, { element: h.table.attr("aria-label", "Packed readings") }).children(
          TableBody(h).children(
            TableRow(h).children(TableCell(h).children("March"), TableCell(h).children("707057500012345678"))
          )
        )
      ),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => TablePart(h, {}) };
