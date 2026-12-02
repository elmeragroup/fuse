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
 * Header cells are the positioning context for the resize handle. The handle floors its hit width
 * at 24px, as `control-size.ts` floors the xs control, so a host root under 16px keeps the target
 * size. It sets no `z-index`, so it stays beneath a host's sticky bar. As its cell's last child, it
 * already paints above the sort button. A sized header cell clips its content with an
 * ellipsis, and its end padding is at least the handle's footprint, so text and a sort button stop
 * before the handle. Its sort button sits 6px, not 8px, into the start padding, which leaves the
 * 2px focus ring inside the clip at the dense 8px padding.
 */
import { tv } from "../../styles/tv";
import { selfFocusRingClass } from "../../styles/utils";

export const dataTableVariants = tv({
  slots: {
    row: "",
    // The actions column shrinks to its trigger, as Table does for a checkbox column.
    head: "has-[[data-slot=data-table-actions-header]]:w-px",
    actionsCell: "flex justify-end",
    emptyCell: "h-24 text-center whitespace-normal text-muted-foreground",
    skeleton: "h-4 w-full max-w-32",
    // The label truncates, so a sort button fits a column narrower than its label.
    sortButton: "-ms-2 max-w-full gap-1.5",
    sortLabel: "truncate",
    sortIcon: "text-muted-foreground",
    pagination: "text-sm flex flex-wrap items-center justify-end gap-x-6 gap-y-2",
    pageSize: "w-auto",
    pageStatus: "font-medium whitespace-nowrap tabular-nums",
    pageControls: "flex items-center gap-1",
    cellNumber: "tabular-nums",
    sizedTable: "table-fixed",
    // On the `<colgroup>`, which only a sized table has, so a plain-parts table clips its body cells too.
    sizedColgroup: "[&~tbody>tr>td]:overflow-hidden [&~tbody>tr>td]:text-ellipsis",
    sizedColumn: "w-[var(--_data-table-column-preview,var(--_data-table-column))]",
    resizeHandle: [
      "absolute inset-y-[2px] end-[2px] w-[max(--spacing(6),24px)] cursor-col-resize touch-none select-none",
      selfFocusRingClass,
      "after:absolute after:inset-y-1.5 after:end-0 after:w-px after:bg-border focus-visible:after:bg-primary data-resizing:after:bg-primary",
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
        head: [
          "relative overflow-hidden text-ellipsis",
          "pe-[max(var(--table-cell-edge-pe,var(--table-cell-pe)),calc(max(--spacing(6),24px)+2px))]",
          "**:data-[slot=data-table-sort-button]:-ms-1.5",
        ],
      },
    },
  },
  defaultVariants: {
    pressable: false,
    layout: "pixels",
  },
});
