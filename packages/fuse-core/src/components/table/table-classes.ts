/**
 * The class strings of Table's and VerticalTable's parts, shared by React Fuse and fuse-effect. Each
 * renderer merges a consumer's class after the part's own. They are package-private: the
 * `@elmeragroup/fuse/table` entry does not export them.
 */
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { overlayFocusRingClass, overlayFocusRingControlClass } from "@elmeragroup/fuse-core/styles/utils";

import {
  frameTableBodyShellClass,
  frameTableContainerShellClass,
  frameVerticalTableShellClass,
} from "../../styles/inner-corner/frame";
import { TABLE_CELL_CLASSES, TABLE_EDGE_PADDING_CLASSES } from "./table-cell-classes";

/** The `<table>`. A framed table separates its borders so a framed body can round its cells. */
export const tableRootClass = cn(
  "text-sm w-full caption-bottom framed-table:border-separate framed-table:border-spacing-0"
);

/** The `<thead>`. */
export const tableHeaderClass = cn(
  // In forced colors a selected or focused row draws its frame and outline on a positioned
  // pseudo-element, which would paint over a header a consumer makes sticky with no
  // z-index. The z-index lifts a positioned header above it, and does nothing otherwise.
  "forced-colors:z-1",
  // oxlint-disable-next-line fuse/state-face -- table rows are not controls and have no disabled state
  "[&_tr]:border-b framed-table:*:[tr]:border-none framed-table:*:[tr]:hover:bg-transparent framed-table:*:[tr]:hover:[--table-row-foreground:currentColor]"
);

/** The `<tbody>`, which paints as a panel in a Frame. */
export const tableBodyClass = cn(
  frameTableBodyShellClass,
  // A framed cell pairs its `panel` fill with `panel-foreground`. The body writes its text
  // through one plain `text-(color:--table-body-foreground)`, and the framed arm sets only
  // the property, so a `text-*` in `className` replaces the utility in every state. Cells
  // inherit the body's and row's color, so a cell's own color wins too.
  // oxlint-disable-next-line fuse/state-face, fuse/forced-state-arm -- table rows are not controls and have no disabled state; in forced colors the selected row's `Highlight` frame on its `::after` shows the state
  "before:shadow-[0_1px_--theme(--color-black/6%)] relative text-(color:--table-body-foreground) [--table-body-foreground:currentColor] before:pointer-events-none before:absolute before:inset-px not-framed-table:before:hidden framed-table:shadow-[shadow:0_var(--frame-shadow-y,1px)_var(--frame-shadow-blur,2px)_0_black]/5 framed-table:[--table-body-foreground:--theme(--color-panel-foreground)] [&_tr:last-child]:border-0 framed-table:*:[tr]:border-0 framed-table:*:[tr]:*:[td]:border-b framed-table:*:[tr]:*:[td]:bg-panel framed-table:*:[tr]:*:[td]:bg-clip-padding framed-table:*:[tr]:*:[td]:[--surface-muted-foreground:--theme(--color-muted-foreground)] framed-table:*:[tr]:*:[td]:[--surface:--theme(--color-panel)] framed-table:*:[tr]:*:[td]:first:border-s framed-table:*:[tr]:first:*:[td]:border-t framed-table:*:[tr]:*:[td]:last:border-e framed-table:*:[tr]:hover:*:[td]:bg-transparent framed-table:*:[tr]:data-[state=selected]:*:[td]:bg-muted/72"
);

/** The `<tfoot>`. */
export const tableFooterClass = cn(
  // oxlint-disable-next-line fuse/state-face -- table rows are not controls and have no disabled state
  "font-medium border-t bg-muted/72 framed-table:border-none framed-table:bg-transparent framed-table:*:[tr]:hover:bg-transparent framed-table:*:[tr]:hover:[--table-row-foreground:currentColor] [&>tr]:last:border-b-0"
);

/** The `<tr>`: a muted fill on hover and while `data-state="selected"`. */
export const tableRowClass = cn(
  // A hovered or selected row shows `muted`, in its own fill or through a framed cell's, so
  // its text takes `foreground`, the gated pair on `muted`; at rest it keeps the text around
  // it. The state arms set only `--table-row-foreground`, which one plain text utility reads,
  // so a `text-*` in `className` replaces it in every state.
  // oxlint-disable-next-line fuse/state-face, fuse/forced-state-arm -- table rows are not controls and have no disabled state; in forced colors a selected row draws the `Highlight` frame on its `::after` below
  "border-b text-(color:--table-row-foreground) transition-colors [--table-row-foreground:currentColor] hover:bg-muted/72 hover:[--table-row-foreground:--theme(--color-foreground)] data-[state=selected]:bg-muted/72 data-[state=selected]:[--table-row-foreground:--theme(--color-foreground)] framed-table:hover:bg-transparent framed-table:data-[state=selected]:bg-transparent",
  // Forced colors replace the selected fill. A fill in `Highlight` would cover what the
  // cells draw themselves, such as a Meter's bar, a sticky cell's background or a text
  // selection, so a selected row draws a 2px `Highlight` frame on its edge instead. Under
  // keyboard focus it draws a 2px `CanvasText` outline 4px in, inside the frame and inside
  // the scrolling container, which clips anything drawn outside the row. Both paint on a
  // pseudo-element over the cells, so a sticky cell without a `z-index` does not cover them
  // as it covers the row's own outline.
  "forced-colors:data-[state=selected]:relative forced-colors:data-[state=selected]:after:pointer-events-none forced-colors:data-[state=selected]:after:absolute forced-colors:data-[state=selected]:after:inset-0 forced-colors:data-[state=selected]:after:border-2 forced-colors:data-[state=selected]:after:border-[Highlight]",
  "forced-colors:focus-visible:relative forced-colors:focus-visible:after:pointer-events-none forced-colors:focus-visible:after:absolute forced-colors:focus-visible:after:inset-0 forced-colors:focus-visible:after:outline-2 forced-colors:focus-visible:after:-outline-offset-6 forced-colors:focus-visible:after:outline-[CanvasText]"
);

/** The `<th>`, a column header. */
export const tableHeadClass = cn(
  TABLE_EDGE_PADDING_CLASSES,
  "font-medium box-border h-(--row-h-header) text-start align-middle leading-none whitespace-nowrap text-muted-foreground has-[[role=checkbox]]:w-px"
);

/** The `<caption>`, under the table. */
export const tableCaptionClass = cn(
  "text-sm mt-4 px-[var(--table-edge-px,0px)] [text-align:var(--table-caption-align,revert)] text-muted-foreground framed-table:my-4"
);

/** The box around the viewport, the one a Frame, a panel or a `VerticalTable.Body` styles as the Table's item. */
export const tableContainerClass = cn(
  frameTableContainerShellClass,
  "relative flex min-h-0 w-full min-w-0 flex-col [--table-visible-from-left:initial] [--table-visible-from-right:initial]"
);

/** The box that scrolls the table sideways. */
export const tableViewportClass = cn(
  "relative min-h-0 w-full flex-1 overflow-x-auto rounded-[inherit]",
  overlayFocusRingControlClass
);

/** The empty sibling after the viewport that draws its focus outline above the table's positioned parts. */
export const tableFocusIndicatorClass = overlayFocusRingClass;

/**
 * A weighted table's viewport is an inline-size container, so its `<col>` widths can read `100cqi`.
 * A size container takes no width from its content, so the `::after` box after the viewport, as wide
 * as the table's minimum and at most the container, gives a host that sizes to its content that
 * minimum. In a host with a definite width the `max-width` holds it inside the container, and a
 * narrower host scrolls the viewport.
 *
 * Chrome 111 and Safari 16.4, at the browser floor, apply layout containment to an inline-size
 * container. That drops the viewport's first baseline, so an inline-block parent may align to the
 * table's bottom edge there. Newer engines keep the baseline.
 *
 * While a DataTable resize handle drags, it sets `data-resizing` on the `<table>` and on the
 * table's own viewport, and every `<col>` previews a width in rem. The viewport is then no
 * container and the box is gone, so a host that sizes to its content grows with the table instead
 * of clipping the moving handle. The viewport carries the mark, so the rule holds when a consumer
 * wraps the table, and a table nested in a cell leaves the outer viewport alone. The release saves
 * px widths, which leave the weighted layout, and a canceled drag removes the attribute.
 */
export const weightedContainerClass = cn(
  "after:pointer-events-none after:block after:h-0 after:w-(--_table-min-width) after:max-w-full after:flex-none",
  "has-[>[data-slot=table-viewport][data-resizing]]:after:hidden"
);

/** A weighted table's viewport, the inline-size container its `<col>` widths read. */
export const weightedViewportClass = cn("[container-type:inline-size] data-resizing:[container-type:normal]");

/** `VerticalTable.Root`. */
export const verticalTableRootClass = cn("space-y-3");

/** `VerticalTable.Header`, an `<h2>` in the level-2 type. */
export const verticalTableHeaderClass = cn("text-lg leading-snug font-medium font-heading text-inherit");

/** `VerticalTable.Body`'s box. */
export const verticalTableBodyClass = cn(
  frameVerticalTableShellClass,
  // The compact box keeps the text around it. Its arm sets only the property the one plain
  // text utility reads, so a `text-*` in `className` replaces that utility in both variants.
  "overflow-hidden rounded-md border bg-panel text-(color:--vertical-table-foreground) [--surface-muted-foreground:--theme(--color-muted-foreground)] [--surface:--theme(--color-panel)] [--vertical-table-foreground:--theme(--color-panel-foreground)] in-data-[variant=non-bordered-compact]:border-none in-data-[variant=non-bordered-compact]:bg-inherit in-data-[variant=non-bordered-compact]:[--surface-muted-foreground:inherit] in-data-[variant=non-bordered-compact]:[--surface:inherit] in-data-[variant=non-bordered-compact]:[--vertical-table-foreground:currentColor]"
);

/** `VerticalTable.Body`'s inner `<table>`. */
export const verticalTableTableClass = cn("table-fixed");

/** `VerticalTable.Body`'s `<tbody>`. The box's own border closes the last row, so the row drops its bottom border. */
export const verticalTableTbodyClass = cn("*:last:border-b-0");

/** `VerticalTable.Row`, merged after `tableRowClass`. */
export const verticalTableRowClass = cn(
  // oxlint-disable-next-line fuse/state-face -- table rows are not controls and have no disabled state
  "group/vertical-table-row-item *:border-border hover:bg-transparent hover:[--table-row-foreground:currentColor] [&>:not(:last-child)]:border-e",
  "in-data-[variant=non-bordered-compact]:border-none"
);

/** `VerticalTable.Key`, its cell layout and the muted key column. */
export const verticalTableKeyClass = cn(
  TABLE_CELL_CLASSES,
  "text-sm font-medium *:text-sm **:text-sm group-data-[font-weight=bold]/vertical-table-row-item:font-medium group-data-[font-weight=normal]/vertical-table-row-item:font-normal bg-muted/50 text-start",
  "in-data-[variant=non-bordered-compact]:border-none in-data-[variant=non-bordered-compact]:bg-inherit in-data-[variant=non-bordered-compact]:py-1 in-data-[variant=non-bordered-compact]:[--table-cell-pe:0px] in-data-[variant=non-bordered-compact]:[--table-cell-ps:0px]"
);

/** `VerticalTable.Value`, merged after the cell's own classes. */
export const verticalTableValueClass = cn(
  "text-sm *:text-sm **:text-sm group-data-[font-weight=bold]/vertical-table-row-item:font-medium group-data-[font-weight=normal]/vertical-table-row-item:font-normal",
  "in-data-[variant=non-bordered-compact]:border-none in-data-[variant=non-bordered-compact]:bg-inherit in-data-[variant=non-bordered-compact]:py-1 in-data-[variant=non-bordered-compact]:[--table-cell-pe:--spacing(1)] in-data-[variant=non-bordered-compact]:[--table-cell-ps:--spacing(1)]"
);

/** The skeleton a loading `VerticalTable.Key` or `VerticalTable.Value` shows, merged after Skeleton's own. */
export const verticalTableSkeletonClass = cn(
  "h-4 w-full max-w-24 in-data-[variant=non-bordered-compact]:h-lh"
);
