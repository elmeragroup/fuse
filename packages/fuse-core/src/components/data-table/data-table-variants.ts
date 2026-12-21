/**
 * Module-private DataTable recipe. The parts compose Table, Button, Select, Field, Checkbox and
 * DropdownMenu, which own their own control metrics; these slots only lay them out. Controls keep
 * the 24px target floor through their own sizes: the pagination, sort and row-actions buttons use
 * `icon-sm` and `sm`, and Checkbox inflates its hit area.
 *
 * A table with `columnSizingFeature` lays out from its `<colgroup>` under `table-layout: fixed`.
 * A pixel table's width is 0, and a fixed table is never narrower than its columns together, so it
 * is exactly as wide as they are and a column's width change moves no other column. A weighted
 * table, one whose `<col>` widths from `data-table-layout.ts` read `100cqi`, fills the viewport
 * that `TableContainer` makes an inline-size container for it. The weighted table keeps the full
 * width and takes its bounds from `--_data-table-min-width` and `--_data-table-max-width`, which `DataTable.Root`
 * always sets both of, so a nested table never inherits an outer table's. Custom properties, not
 * inline `min-width` and `max-width`, let `data-resizing` override them: a resize drag sets it on the
 * `<table>` and writes every column's measured width as a preview, which turns the table into a
 * pixel table for the drag, and `TableContainer` lifts the viewport's containment then. Each `<col>` reads the width a resize drag previews,
 * `--_data-table-column-preview`, ahead of the one React renders, `--_data-table-column`, so the
 * drag never writes a value React owns. The `<colgroup>`, which only a sized table has, makes each
 * body cell clip content wider than its column with an ellipsis, so a table from the plain parts
 * clips too.
 *
 * A sized header cell has no padding and holds its content in two blocks. The outer block,
 * `data-table-head-content`, fills the cell from edge to edge and clips to it. It is in the flow,
 * so a header taller than the row still makes the row taller. It is positioned, so it is the
 * containing block of absolutely positioned content in the header, the resize handle's included,
 * and clips that content too. A wide button anchored in the header neither widens the viewport's
 * scroll area nor takes presses over the previous cell. The handle and its focus ring end at the
 * cell's edges, so the clip leaves them whole. The inner block, `data-table-head-label`, takes the
 * cell's padding and cuts content wider than the column short with an ellipsis. It uses
 * `overflow: hidden`, because Safari before 17 draws no ellipsis in a box whose `overflow` is
 * `clip`. A box that hides one axis hides the other too, so the inner block's padding reaches a
 * row's height above and below its content, past a sort button's 2px focus ring and a checkbox's
 * hit area, and the outer block cuts it at the cell. The inner block's end padding is at least the
 * handle's width, so text and a sort button stop before the handle. Both paddings shrink in a
 * column narrower than they are, so the content stays inside it. In a column wide enough to keep
 * its header's full start padding, the sort button starts at least 2px inside the cell, room for
 * its 2px focus ring inside the clip.
 *
 * In the sized `<thead>`, the handle's hit area, its `::before`, ends at the column's end. It asks
 * for at least 24px, as `control-size.ts` floors the xs control. A drag or a key stops a resizable
 * column at 2rem at the least, which holds that 24px at a host root of 12px or more. The outer
 * block caps the hit area at the column's width, so it stays off the previous column's handle: in a
 * 20px column it is 20px wide, and in a 2rem column at a 9px root it is 18px wide. Chromium
 * hit-tests a point a fraction of a pixel before a box's start against that box, too, so a later
 * box would take presses inside the hit area's end. The hit area's `clip-path` stops its own
 * hit-testing at its exact edges, so the next column's handle takes none of them. The handle's own
 * box draws the focus ring.
 * It ends 2px before each side of the hit area and 2px inside the cell's top and bottom, so the 2px
 * ring ends at the column boundary and the cell's edges, and a viewport that ends there leaves it
 * whole. Forced-colors mode draws the ring as a 2px outline instead, which the shared recipe
 * offsets by 2px, so the handle sets the offset to 0 there and the outline ends at the same edges.
 * The 1px line at rest sits on the boundary. The next header cell comes later in the document too,
 * so the handle needs a `z-index` to stay above it. The sized `<thead>` sets that `z-index` and
 * isolates it, so the handle stays beneath a host's sticky bar.
 *
 * In a header that a consumer renders, the handle has no `z-index`, so the next header cell would
 * take presses a fraction of a pixel inside a hit area that ended on the boundary. There the hit
 * area, its ring and its line end 2px inside the cell's end. The sized `<thead>` sets
 * `--_data-table-handle-end` to 2px on the handle beside its `z-index`, through the same slot
 * selector, and the handle's inset reads it. The handle moves 2px toward the end only where it is
 * raised, and a consumer's `end-*` class on the handle still replaces the inset.
 */
import { compactCornerClass } from "@elmeragroup/fuse-core/styles/corner-radius";
import { labelTypeClass } from "@elmeragroup/fuse-core/styles/label-type";
import { tv } from "@elmeragroup/fuse-core/styles/tv";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

export const dataTableVariants = tv({
  slots: {
    // A body cell whose direct child is a number or currency span ends its text on the column's end
    // edge, so the amounts of a column line up.
    row: "[&>td:has(>[data-slot=data-table-number],>[data-slot=data-table-currency])]:text-end",
    // The actions column shrinks to its trigger, and a selection column with no checkbox in its header
    // to its rows' boxes, as Table does for a checkbox column.
    head: "has-[[data-slot=data-table-actions-header],[data-slot=data-table-selection-header]]:w-px",
    actionsCell: "flex justify-end",
    // The cell's padding moves inside the message, so it stays inside the visible width.
    emptyCell: "h-24 px-0 whitespace-normal text-muted-foreground",
    // While the viewport scrolls, padding on the side away from the measured edge holds the message
    // in the width shown at scroll origin, whatever its own direction. Percentages keep a previous
    // measurement out of the table's intrinsic width.
    emptyMessage: [
      "box-border text-center wrap-anywhere",
      "pl-[calc(var(--table-edge-px,var(--row-px))+100%-min(100%,var(--table-visible-from-right,100%)))]",
      "pr-[calc(var(--table-edge-px,var(--row-px))+100%-min(100%,var(--table-visible-from-left,100%)))]",
    ],
    skeleton: "h-4 w-full max-w-32",
    // The label truncates, so a sort button fits a column narrower than its label. Its negative start
    // margin is its start padding plus its 1px border, so its label starts on the column's text. The
    // start padding is the `sm` Button's, at most the cell's start padding less 3px. In a column wide
    // enough to keep the header's full start padding, the button then starts at least 2px inside the
    // cell, so its 2px focus ring stays inside the cell. It takes the corner of a compact toolbar
    // button, as the xs Toggle does, in place of Button's corner, so it zeroes Button's branded label
    // floor.
    // oxlint-disable-next-line elmera/no-hardcoded-density-metrics -- the label-to-icon gap is part spacing, 6px at both densities
    sortButton: [
      "max-w-full gap-1.5 [--button-px-floor:0px]",
      compactCornerClass,
      "[--_data-table-sort-ps:min(var(--control-px-button-sm),max(0px,calc(var(--table-cell-edge-ps,var(--table-cell-ps,var(--row-px)))_-_3px)))]",
      "-ms-[calc(var(--_data-table-sort-ps)_+_1px)] ps-(--_data-table-sort-ps)",
    ],
    sortLabel: "truncate",
    sortIcon: "text-muted-foreground",
    pagination: "flex flex-wrap items-center justify-end gap-x-6 gap-y-2",
    pageSize: "w-auto",
    // The status takes the label type pair, as the rows-per-page label beside it does.
    pageStatus: [labelTypeClass, "font-medium wrap-anywhere whitespace-normal tabular-nums"],
    pageControls: "flex items-center gap-1",
    cellNumber: "tabular-nums",
    sizedTable: "table-fixed",
    // On the `<colgroup>`, which only a sized table has, so a plain-parts table clips its body cells too.
    sizedColgroup: "[&~tbody>tr>td]:overflow-hidden [&~tbody>tr>td]:text-ellipsis",
    sizedColumn: "w-[var(--_data-table-column-preview,var(--_data-table-column))]",
    sizedHeader:
      "isolate **:data-[slot=data-table-resize-handle]:z-1 **:data-[slot=data-table-resize-handle]:[--_data-table-handle-end:2px]",
    sizedHeadContent: "relative flex h-full items-center overflow-hidden",
    // The paddings come from `TABLE_EDGE_PADDING_CLASSES`'s variables on the cell. A percentage
    // padding is a share of the outer block's width, so the end padding stops at the column's width
    // and the start padding at what the end padding leaves.
    sizedHeadLabel: [
      "min-w-0 flex-1 overflow-hidden text-ellipsis",
      "-my-(--row-h-header) py-(--row-h-header)",
      "[--_data-table-head-pe:min(max(var(--table-cell-edge-pe,var(--table-cell-pe)),max(--spacing(6),24px)),100%)]",
      "ps-[min(var(--table-cell-edge-ps,var(--table-cell-ps)),calc(100%_-_var(--_data-table-head-pe)))] pe-(--_data-table-head-pe)",
    ],
    resizeHandle: [
      "absolute inset-y-[2px] end-[var(--_data-table-handle-end,4px)] w-[calc(min(max(--spacing(6),24px),100%)_-_4px)] cursor-col-resize touch-none select-none",
      selfFocusRingClass,
      "forced-colors:focus-visible:outline-offset-0",
      "before:absolute before:-inset-x-[2px] before:inset-y-0 before:[clip-path:inset(0)]",
      "after:pointer-events-none after:absolute after:inset-y-1.5 after:-end-[2px] after:w-px after:bg-border focus-visible:after:bg-primary data-resizing:after:bg-primary",
      "forced-colors:after:bg-[CanvasText] forced-colors:focus-visible:after:bg-[Highlight] forced-colors:data-resizing:after:bg-[Highlight]",
    ],
  },
  variants: {
    pressable: {
      true: { row: "cursor-pointer" },
    },
    layout: {
      pixels: { sizedTable: "w-0" },
      weighted: {
        sizedTable: [
          "max-w-(--_data-table-max-width) min-w-(--_data-table-min-width)",
          "data-resizing:w-0 data-resizing:max-w-none data-resizing:min-w-0",
        ],
      },
    },
    sized: {
      true: {
        head: "relative p-0",
      },
    },
  },
  defaultVariants: {
    pressable: false,
    layout: "pixels",
  },
});
