"use client";

import { useContext, useEffect, useRef, useState } from "react";
import type { ComponentProps, MouseEvent, PointerEvent, ReactElement } from "react";

import { mergeProps } from "@base-ui/react/merge-props";
import type { ColumnSizingState } from "@tanstack/react-table";

import { formatNumberCell } from "@elmeragroup/fuse-core/components/data-table/data-table-format";
import { dataTableVariants } from "@elmeragroup/fuse-core/components/data-table/data-table-variants";
import { dataTableStrings } from "@elmeragroup/fuse-core/components/data-table/intl/index";
import { isHTMLElement, windowOf } from "@elmeragroup/fuse-core/dom/dom-node";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { useLocalizedStrings } from "../../hooks/use-localized-strings";
import { useMergedRefs } from "../../hooks/use-merged-refs";
import { definedProps } from "../../internal/defined-props";
import { isComposing } from "../../internal/is-composing";
import { useLocale } from "../../intl/locale-context";
import { HeadNameContext, rootLayoutOf, TableLayoutContext, tableIdentity } from "./data-table-head-name";
import { columnBoundsOf, DEFAULT_MAX_SIZE, hasResizeRange } from "./data-table-layout";
import type { ColumnBounds, TableLayout } from "./data-table-layout";
import type { ResizeColumnSource, ResizeHeaderSource } from "./data-table-source";

const { resizeHandle } = dataTableVariants();

/**
 * The custom property a drag writes on its column's `<col>`. The `<col>` reads it ahead of the
 * width React renders, so removing it shows React's latest width, whatever changed during the drag.
 */
const PREVIEW_WIDTH = "--_data-table-column-preview";

/** The width in px that one arrow key press adds or removes. */
const KEYBOARD_STEP = 10;

/**
 * How far in px the pointer moves from the press before a drag on a weighted table changes a width.
 * Freezing the table saves every visible column in px, so a press whose pointer jitters by a
 * fraction of a pixel, as a touch contact or a zoomed or high-resolution pointer may, must not do it.
 * 1px is the smallest change a whole-pixel target makes.
 */
const DRAG_THRESHOLD = 1;

/**
 * The attribute a drag sets on a weighted table, which lays it out as a pixel table for the drag;
 * see `data-table-variants.ts` and `table-container.tsx`.
 */
const FROZEN = "data-resizing";

/**
 * The bounds of a column that is `size` px wide, from `columnBoundsOf`, with the minimum
 * never above `size`, so the range contains the width.
 */
function boundsOf(column: ResizeColumnSource, size: number): ColumnBounds {
  const { min, max } = columnBoundsOf(column);
  return { min: Math.min(min, size), max };
}

/**
 * A whole-pixel width inside the bounds. TanStack clamps a width only when it reads one, so the
 * handle clamps before it writes, and the app never stores a width the table cannot show.
 */
function clampSize(size: number, bounds: ColumnBounds): number {
  return Math.min(Math.max(Math.round(size), bounds.min), bounds.max);
}

/** `1` when a larger clientX widens the column, and `-1` in a right-to-left layout. */
function directionOf(element: Element): 1 | -1 {
  return windowOf(element).getComputedStyle(element).direction === "rtl" ? -1 : 1;
}

/**
 * The `<col>` elements of the handle's table, which `DataTable.Header` renders for a sized table, by
 * column id. Column ids may hold any character, so the lookup reads the attribute in script instead
 * of building a selector from the id.
 */
function colsOf(table: HTMLTableElement | null): ReadonlyMap<string, HTMLElement> {
  const cols = new Map<string, HTMLElement>();
  for (const col of table?.querySelectorAll(":scope > colgroup > col") ?? []) {
    if (isHTMLElement(col) && col.dataset.columnId !== undefined) {
      cols.set(col.dataset.columnId, col);
    }
  }
  return cols;
}

/**
 * The border-box width of a header cell in px with its fraction, as the layout sets it. Unlike
 * `getBoundingClientRect`, it ignores a transform on an ancestor, such as `scale()`.
 */
function borderBoxWidth(cell: HTMLElement): number {
  const style = windowOf(cell).getComputedStyle(cell);
  const width = Number.parseFloat(style.width);
  if (style.boxSizing === "border-box") {
    return width;
  }
  return [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth].reduce(
    (sum, length) => sum + Number.parseFloat(length),
    width
  );
}

/**
 * The rendered width in px of each visible leaf column of the table, from the header cells
 * `DataTable.Header` marks with `data-column-id`. The widths keep their fractions, so together they
 * are as wide as the table.
 */
function measureColumns(table: HTMLTableElement): ColumnWidths {
  const widths = new Map<string, number>();
  for (const cell of table.querySelectorAll(":scope > thead > tr > th[data-column-id]")) {
    if (isHTMLElement(cell) && cell.dataset.columnId !== undefined) {
      widths.set(cell.dataset.columnId, borderBoxWidth(cell));
    }
  }
  return widths;
}

/** Column widths in px, by column id. */
type ColumnWidths = ReadonlyMap<string, number>;

/**
 * How far in px a measured width may sit from a bound and still count as at it. Layout draws widths
 * in 64ths of a px, so a column at a bound that is not a whole 64th renders up to 1/64px past it or
 * short of it, and a computed width prints three decimals, which adds up to 0.0005px. The extra
 * 0.0005px covers float error.
 */
const LAYOUT_PRECISION = 1 / 64 + 0.001;

/**
 * A measured width within the bounds `min` to `max`, set to a bound when it lies within
 * `LAYOUT_PRECISION` of it. The clamp applies `max` last, as the layout and TanStack do.
 */
function boundedWidth(width: number, min: number, max: number): number {
  const clamped = Math.min(Math.max(width, min), max);
  if (Math.abs(clamped - max) <= LAYOUT_PRECISION) {
    return max;
  }
  return Math.abs(clamped - min) <= LAYOUT_PRECISION ? min : clamped;
}

/**
 * The px widths a weighted table writes to `columnSizing` on its first resize: each visible
 * column's measured width within its own bounds, and its px width for a column the layout already
 * gives px. A measured width that a fraction of a px puts past a bound or short of it takes that
 * bound, in the drag's preview and in the commit alike. The commit moves no column the preview did
 * not, and a key toward the bound a column sits at changes nothing.
 *
 * @param layout - The table's layout now. A column it no longer shows gets no entry.
 * @param measured - The header cell widths the input measured.
 * @returns The widths to write, by column id.
 */
function boundedSnapshot(layout: TableLayout, measured: ColumnWidths): ColumnWidths {
  const widths = new Map<string, number>();
  for (const track of layout.tracks) {
    if (track._tag === "pixels") {
      widths.set(track.id, track.px);
      continue;
    }
    const width = measured.get(track.id);
    if (width !== undefined) {
      widths.set(track.id, boundedWidth(width, track.base, track.maxSize));
    }
  }
  return widths;
}

/**
 * Where an input starts: the column's width, its bounds, and on a weighted table the px widths the
 * input writes for the other visible columns, measured once so the preview and the commit agree.
 */
type InputStart = {
  readonly size: number;
  readonly bounds: ColumnBounds;
  /** The bounded widths of a weighted table's visible columns, `undefined` for a pixel table. */
  readonly snapshot: ColumnWidths | undefined;
};

/** One pointer drag, from press to release. */
type DragSession = {
  readonly pointerId: number;
  /** The dragged column's id, whose `<col>` a drag on a pixel table previews alone. */
  readonly columnId: string;
  readonly startX: number;
  readonly startSize: number;
  readonly bounds: ColumnBounds;
  readonly direction: 1 | -1;
  readonly table: HTMLTableElement | null;
  readonly cols: ReadonlyMap<string, HTMLElement>;
  /** The widths a weighted table freezes at, which the drag previews and commits. */
  readonly snapshot: ColumnWidths | undefined;
  /** The layout at the press. A weighted drag ends without a commit when it changes. */
  readonly layout: TableLayout | undefined;
  /** The column's `minSize` and `maxSize` at the press. Any drag ends when they change. */
  readonly minSize: number | undefined;
  readonly maxSize: number | undefined;
  /** The table the drag holds, from `tableIdentity`, while it is a weighted drag. */
  readonly lock: WeakKey | undefined;
  /**
   * A weighted drag's `columnSizing` entries at the press for the columns of its snapshot,
   * `undefined` for a column without one. The release commits nothing when an entry has changed.
   */
  readonly saved: ReadonlyMap<string, number | undefined> | undefined;
  size: number;
  /** Whether the drag has changed the width yet, which writes its previews. */
  moved: boolean;
};

/**
 * A column's own `columnSizing` entry. An inherited member, such as `constructor`, is no entry.
 *
 * @param sizing - The table's `columnSizing`, or `undefined` without one.
 * @param id - The column's id.
 * @returns The entry, or `undefined` when the column has none.
 */
function ownEntry(sizing: ColumnSizingState | undefined, id: string): number | undefined {
  return sizing !== undefined && Object.hasOwn(sizing, id) ? sizing[id] : undefined;
}

/**
 * Whether `columnSizing` still holds the entries a drag recorded at its press.
 *
 * @param saved - The recorded entries by column id, `undefined` for a column without one.
 * @param sizing - The table's `columnSizing` now.
 * @returns `true` when every recorded entry is unchanged.
 */
function sameEntries(
  saved: ReadonlyMap<string, number | undefined>,
  sizing: ColumnSizingState | undefined
): boolean {
  return [...saved].every(([id, entry]) => ownEntry(sizing, id) === entry);
}

/**
 * The weighted drag in progress in each table, by `tableIdentity`, so every view of a table shares
 * it. Such a drag writes every visible column's width on release, so from its press to its release
 * or cancel no other handle of the table commits or resets a width, which the release would
 * overwrite. A drag on a pixel table writes only its own column and holds nothing.
 */
const tableDrags = new WeakMap<WeakKey, DragSession>();

/**
 * Removes a drag's previews, so each `<col>` shows the width React renders. A drag on a pixel table
 * previews only its own column, and another pointer may be dragging another column of the table at
 * the same time, so it removes only its own preview. A weighted drag froze the table and previewed
 * every column, so it removes every preview and the freeze, and frees the table for another handle.
 */
function clearPreview(session: DragSession): void {
  if (session.lock === undefined) {
    session.cols.get(session.columnId)?.style.removeProperty(PREVIEW_WIDTH);
    return;
  }
  for (const col of session.cols.values()) {
    col.style.removeProperty(PREVIEW_WIDTH);
  }
  session.table?.removeAttribute(FROZEN);
  if (tableDrags.get(session.lock) === session) {
    tableDrags.delete(session.lock);
  }
}

/**
 * Freezes a weighted table at its bounded widths for the drag: it lays out as a pixel table, and
 * every visible `<col>` previews the width the drag would commit for it.
 */
function freeze(session: DragSession): void {
  if (session.snapshot === undefined) {
    return;
  }
  session.table?.setAttribute(FROZEN, "");
  for (const [id, width] of session.snapshot) {
    session.cols.get(id)?.style.setProperty(PREVIEW_WIDTH, `${String(width)}px`);
  }
}

/** A key the handle handles. */
type ResizeKey = "Enter" | "ArrowRight" | "ArrowLeft" | "Home" | "End";

/** The key as a `ResizeKey`, or `undefined` for a key the handle leaves alone. */
function resizeKeyOf(key: string): ResizeKey | undefined {
  switch (key) {
    case "Enter":
    case "ArrowRight":
    case "ArrowLeft":
    case "Home":
    case "End":
      return key;
    default:
      return undefined;
  }
}

/**
 * The width a key moves the column to, or `"reset"` for Enter. Enter resets the column to its
 * default width, as a double-click does. End moves only to a maximum the column sets, since
 * TanStack's default is out of reach. Without one it keeps the width, and the key stays with the
 * handle instead of scrolling the page.
 */
function keyTarget(key: ResizeKey, size: number, bounds: ColumnBounds, direction: 1 | -1): number | "reset" {
  switch (key) {
    case "Enter":
      return "reset";
    case "ArrowRight":
      return clampSize(size + KEYBOARD_STEP * direction, bounds);
    case "ArrowLeft":
      return clampSize(size - KEYBOARD_STEP * direction, bounds);
    case "Home":
      return bounds.min;
    case "End":
      return bounds.max < DEFAULT_MAX_SIZE ? bounds.max : size;
  }
}

/** Props for `DataTable.ResizeHandle`. */
export type DataTableResizeHandleProps = Omit<
  ComponentProps<"div">,
  | "children"
  | "role"
  | "tabIndex"
  | "aria-label"
  | "aria-orientation"
  | "aria-valuenow"
  | "aria-valuemin"
  | "aria-valuemax"
  | "aria-valuetext"
  | "onPointerDown"
  | "onPointerMove"
  | "onPointerUp"
  | "onPointerCancel"
  | "onLostPointerCapture"
  | "onKeyDown"
> & {
  /**
   * The header whose column the handle resizes, from a table with `columnSizingFeature` and
   * `columnResizingFeature`. A header that groups other headers gets no handle. Resize its leaf
   * columns instead. A column with one possible width gets no handle either. A weighted column has
   * one width when its `maxSize` is at most the greater of its `minSize` and 32px. A column with a
   * px width has one width when its `maxSize` is at most its `minSize`, and gets no handle when its
   * `maxSize` is below 26px.
   */
  header: ResizeHeaderSource;
  /**
   * The column's name as its header shows it, such as `"Status"`. Fuse builds the handle's
   * localized accessible name from it, such as "Resize Status column", so no two handles share a
   * name. Inside `DataTable.Header` or `DataTable.Content` it also names the header cell once the
   * handle has mounted, after hydration. Without it the cell's name would include the handle's
   * width. Give a header cell that Fuse does not render an `aria-label` with the column's name.
   */
  columnName: string;
};

/** Keeps a click on the handle from the header around it, such as a click-to-sort header. */
function stopAtHandle(event: MouseEvent<HTMLDivElement>): void {
  event.stopPropagation();
}

/**
 * The handle of a column that can resize. It owns the drag, so a drag ends with it: a handle that
 * unmounts mid-drag, as when the column stops being resizable, removes its preview.
 */
function ResizeHandleControl({
  column,
  columnName,
  className,
  ref,
  ...props
}: Omit<DataTableResizeHandleProps, "header"> & { column: ResizeColumnSource }): ReactElement {
  const strings = useLocalizedStrings(dataTableStrings);
  const { locale } = useLocale();
  const nameHead = useContext(HeadNameContext);
  const root = rootLayoutOf(useContext(TableLayoutContext), column.table);
  const layout = root?.layout;
  // The width a pointer drag previews, which the handle announces until the drag ends. Only the
  // handle renders on a move.
  const [previewSize, setPreviewSize] = useState<number | undefined>(undefined);
  // The rendered width of a weighted column's header cell, which follows the container.
  const [measured, setMeasured] = useState<number | undefined>(undefined);
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const handleRef = useMergedRefs(ref, setElement);
  const drag = useRef<DragSession | undefined>(undefined);
  const weighted = root?.tracks.get(column.id)?._tag === "share";
  const { minSize, maxSize } = column.columnDef;

  useEffect(() => {
    const cell = element?.closest("th");
    if (!weighted || cell === null || cell === undefined) {
      return undefined;
    }
    // A window without `ResizeObserver`, such as jsdom's in an app's unit tests, keeps announcing
    // TanStack's width.
    const view: { readonly ResizeObserver?: typeof ResizeObserver } = windowOf(cell);
    const Observer = view.ResizeObserver;
    if (Observer === undefined) {
      return undefined;
    }
    const observer = new Observer(([entry]) => {
      // The border box ignores a transform on an ancestor, as the press's measurement does.
      setMeasured(entry?.borderBoxSize[0]?.inlineSize);
    });
    observer.observe(cell, { box: "border-box" });
    return () => {
      observer.disconnect();
    };
  }, [weighted, element]);

  useEffect(() => {
    if (nameHead === undefined) {
      return undefined;
    }
    nameHead(columnName);
    return () => {
      nameHead(undefined);
    };
  }, [nameHead, columnName]);

  useEffect(
    () => () => {
      const session = drag.current;
      drag.current = undefined;
      if (session !== undefined) {
        clearPreview(session);
      }
    },
    []
  );

  // A drag bounded the column when it started, and a weighted drag measured every visible column.
  // When the column's bounds change, or a weighted drag's layout does, through its columns, a bound,
  // a weight or a saved width, the drag ends without a commit instead of writing stale widths.
  useEffect(() => {
    const session = drag.current;
    if (
      session !== undefined &&
      ((session.snapshot !== undefined && session.layout !== layout) ||
        session.minSize !== minSize ||
        session.maxSize !== maxSize)
    ) {
      drag.current = undefined;
      clearPreview(session);
      setPreviewSize(undefined);
    }
  }, [layout, minSize, maxSize]);

  // A weighted column announces TanStack's width until its cell has been measured, as on the server.
  // The bounds and the keys use the exact width, and only the announced text rounds.
  const rendered = weighted ? (measured ?? column.getSize()) : column.getSize();
  const bounds = boundsOf(column, rendered);
  // A measured width may pass a bound by a fraction of a px. The value stays within the bounds, and
  // the text names the width the user sees.
  const valueNow = Math.min(previewSize ?? rendered, bounds.max);
  const valueText = previewSize ?? rendered;

  /**
   * Where an input starts. A weighted table's header cells are measured now, since the container
   * may have changed since the last measurement. A weighted column starts from its width in the
   * snapshot, which sets a width a fraction of a px off a bound to that bound.
   */
  const startOf = (handle: Element): InputStart => {
    const table = handle.closest("table");
    if (layout?._tag !== "weighted" || table === null) {
      const size = column.getSize();
      return { size, bounds: boundsOf(column, size), snapshot: undefined };
    }
    const snapshot = boundedSnapshot(layout, measureColumns(table));
    const size = (weighted ? snapshot.get(column.id) : undefined) ?? column.getSize();
    return { size, bounds: boundsOf(column, size), snapshot };
  };

  /**
   * Writes the column's new width. A weighted table also writes the other visible columns' widths
   * from the input's snapshot, which its preview showed. A drag passes the entries it recorded at
   * the press, and the write keeps `columnSizing` as it is when one differs there, such as an app's
   * width that a batched update queued during the drag.
   */
  const commit = (
    next: number,
    from: number,
    snapshot: ColumnWidths | undefined,
    saved: ReadonlyMap<string, number | undefined> | undefined
  ): void => {
    if (next === from) {
      return;
    }
    const widths = snapshot === undefined ? undefined : Object.fromEntries(snapshot);
    column.table.setColumnSizing((old) =>
      saved !== undefined && !sameEntries(saved, old) ? old : { ...old, ...widths, [column.id]: next }
    );
  };

  /** Whether a weighted drag, this handle's or another's, holds the table. */
  const isTableHeld = (): boolean => tableDrags.has(tableIdentity(column.table));

  /**
   * Whether a weighted drag's widths are stale at its release: the handle now resizes another
   * table, or the app changed a `columnSizing` entry the drag would write, such as a saved width
   * that TanStack clamps to a bound the layout already showed.
   */
  const changedSincePress = (session: DragSession): boolean => {
    if (session.lock === undefined || session.saved === undefined) {
      return false;
    }
    if (tableIdentity(column.table) !== session.lock) {
      return true;
    }
    return !sameEntries(session.saved, column.table.atoms?.columnSizing?.get());
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>, outcome: "commit" | "cancel"): void => {
    const session = drag.current;
    if (session === undefined || event.pointerId !== session.pointerId) {
      return;
    }
    drag.current = undefined;
    clearPreview(session);
    setPreviewSize(undefined);
    if (outcome === "commit" && session.moved && !changedSincePress(session)) {
      commit(session.size, session.startSize, session.snapshot, session.saved);
    }
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={strings.format("resizeColumn", { name: columnName })}
      aria-valuenow={valueNow}
      aria-valuemin={bounds.min}
      // Always set: ARIA reads an omitted maximum as 100.
      aria-valuemax={bounds.max}
      aria-valuetext={strings.format("columnWidth", {
        width: formatNumberCell(locale, valueText, { maximumFractionDigits: 0 }),
      })}
      tabIndex={0}
      ref={handleRef}
      data-slot="data-table-resize-handle"
      {...definedProps({ "data-resizing": previewSize === undefined ? undefined : "" })}
      className={cn(resizeHandle(), className)}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) {
          return;
        }
        // No text selection starts, and the press never reaches the sort button or the row.
        event.preventDefault();
        const handle = event.currentTarget;
        // Another handle's weighted drag holds the table until it ends.
        if (isTableHeld()) {
          return;
        }
        handle.setPointerCapture(event.pointerId);
        // `preventDefault` also cancels the press's focus, which the arrow keys need.
        handle.focus({ preventScroll: true });
        // The press measures, and writes nothing, so a click leaves a weighted table as it is.
        const start = startOf(handle);
        const table = handle.closest("table");
        const sizing = column.table.atoms?.columnSizing?.get();
        const session: DragSession = {
          pointerId: event.pointerId,
          columnId: column.id,
          startX: event.clientX,
          startSize: start.size,
          bounds: start.bounds,
          direction: directionOf(handle),
          table,
          cols: colsOf(table),
          snapshot: start.snapshot,
          layout,
          minSize,
          maxSize,
          lock: start.snapshot === undefined ? undefined : tableIdentity(column.table),
          saved:
            start.snapshot === undefined
              ? undefined
              : new Map([...start.snapshot.keys()].map((id) => [id, ownEntry(sizing, id)])),
          size: start.size,
          moved: false,
        };
        drag.current = session;
        if (session.lock !== undefined) {
          tableDrags.set(session.lock, session);
        }
        setPreviewSize(start.size);
      }}
      onPointerMove={(event) => {
        const session = drag.current;
        if (session === undefined || event.pointerId !== session.pointerId) {
          return;
        }
        const delta = (event.clientX - session.startX) * session.direction;
        // At the press the column keeps its exact start width, so a click on a fractional width
        // writes nothing. A weighted drag stays at the press within `DRAG_THRESHOLD`, also when it
        // comes back. Elsewhere the rounded target compares with the exact width.
        const atPress =
          session.snapshot === undefined ? !session.moved && delta === 0 : Math.abs(delta) < DRAG_THRESHOLD;
        const size = atPress ? session.startSize : clampSize(session.startSize + delta, session.bounds);
        if (!session.moved) {
          if (size === session.startSize) {
            return;
          }
          session.moved = true;
          freeze(session);
        }
        session.size = size;
        session.cols.get(column.id)?.style.setProperty(PREVIEW_WIDTH, `${String(session.size)}px`);
        setPreviewSize(session.size);
      }}
      onPointerUp={(event) => {
        endDrag(event, "commit");
      }}
      onPointerCancel={(event) => {
        endDrag(event, "cancel");
      }}
      onLostPointerCapture={(event) => {
        endDrag(event, "cancel");
      }}
      onKeyDown={(event) => {
        // A chord with Alt, Control or Meta is a browser or system shortcut, such as Alt+Arrow Left for
        // Back. An input method that is composing owns its keys, Enter included.
        if (event.altKey || event.ctrlKey || event.metaKey || isComposing(event)) {
          return;
        }
        const key = resizeKeyOf(event.key);
        if (key === undefined) {
          return;
        }
        // Without a chord or a composition, a key that the handle handles stops here, so an
        // enclosing React `onKeyDown` handler, such as a form's Enter-to-submit or a header's sort
        // key, does not also act on it. A native listener on an element between the handle and the
        // React root has already run.
        event.preventDefault();
        event.stopPropagation();
        // The handle's own drag, or another handle's weighted drag, commits on release, which would
        // overwrite a width the key commits.
        if (drag.current !== undefined || isTableHeld()) {
          return;
        }
        const start = startOf(event.currentTarget);
        const next = keyTarget(key, start.size, start.bounds, directionOf(event.currentTarget));
        if (next === "reset") {
          column.resetSize();
        } else {
          commit(next, start.size, start.snapshot, undefined);
        }
      }}
      {...mergeProps<"div">(
        {
          onClick: stopAtHandle,
          onDoubleClick: (event) => {
            stopAtHandle(event);
            // A weighted drag's release would restore the width, as for a key.
            if (!isTableHeld()) {
              column.resetSize();
            }
          },
        },
        props
      )}
    />
  );
}

/**
 * A column header's resize handle, a focusable vertical `separator` at the header cell's
 * inline-end edge. Dragging it previews the width on the page and commits it to `columnSizing` once,
 * on release, so no row renders during the drag. A drag, Left Arrow and Right Arrow keep the width
 * within the column's bounds. The lower bound is the larger of `minSize` and 32px, which the handle's
 * own 24px target needs, or the current width or `maxSize` when either is smaller, since TanStack
 * applies `maxSize` last when it reads a width. Each Left Arrow or Right
 * Arrow press adds or takes 10px, rounds to a whole pixel and stops at a bound. Home moves it to the
 * lower bound.
 * End moves it to `maxSize` when `maxSize` is below `Number.MAX_SAFE_INTEGER`, TanStack's default,
 * and leaves it unchanged otherwise. Enter and a double-click reset the column to its default width,
 * which may be narrower than 32px. Enter, Left Arrow, Right Arrow, Home and End do not reach
 * enclosing React `onKeyDown` handlers, and do nothing during the handle's own drag. A chord with
 * Alt, Control or Meta, or a key that an input method is composing, leaves the width alone and
 * reaches those handlers. Its clicks do not reach the header around it. A column that cannot resize
 * renders nothing. In a `DataTable.Root` with
 * `columnWeights`, a weighted column announces and
 * resizes from its rendered width, and the first resize that changes a width saves px widths for all
 * visible columns to `columnSizing`, each within its bounds. A drag there changes nothing until the
 * pointer moves 1px from the press. While it is in progress, the table's other handles, in every view
 * of the table, ignore presses, keys and double-clicks. Its release writes nothing when the app has
 * changed a visible column's saved width since the press, or the handle now resizes another table.
 */
export function DataTableResizeHandle({ header, ...props }: DataTableResizeHandleProps): ReactElement | null {
  const { column } = header;
  const root = rootLayoutOf(useContext(TableLayoutContext), column.table);
  if (header.subHeaders.length > 0 || !column.getCanResize()) {
    return null;
  }
  // A column with no range has one width, so a handle would have nothing to move it to. A column
  // with a px width and a `maxSize` below 26px gets no handle either; see `hasResizeRange`.
  if (!hasResizeRange(column, root?.tracks.get(column.id)?._tag ?? "pixels")) {
    return null;
  }
  return <ResizeHandleControl column={column} {...props} />;
}

DataTableResizeHandle.displayName = "DataTable.ResizeHandle";
