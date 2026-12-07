/**
 * A sized table's layout as DataTable's resize handle reads it: each column's bounds, and each shown
 * column's px width or weighted share. The handle's props carry it. Each table's input owner keeps
 * the latest render's layout and saved widths, and a handle's input reads from it the widths it
 * changes, where it starts and what it commits.
 */
import * as Schema from "effect/Schema";

import { boundedSnapshot, boundsAt } from "@elmeragroup/fuse-core/components/data-table/column-resize";
import type { BoundedColumn, ColumnWidths } from "@elmeragroup/fuse-core/components/data-table/column-resize";
import type { ColumnBounds } from "@elmeragroup/fuse-core/components/data-table/data-table-layout";
import { measureColumns } from "@elmeragroup/fuse-core/dom/data-table/column-resize";

import type { ColumnSizing } from "./data-table-model";
import { makeResizeOwner } from "./data-table-resize-owner";
import type { ResizeOwner, ResizeScope } from "./data-table-resize-owner";

/** A column's bounds as the handle takes them. */
export const Bounds = Schema.Struct({
  minSize: Schema.Finite,
  /** The column's `maxSize`, `Number.MAX_SAFE_INTEGER` for none. */
  maxSize: Schema.Finite,
  canResize: Schema.Boolean,
});

/** A column's bounds as the handle takes them. */
export type Bounds = typeof Bounds.Type;

/**
 * The column's own bounds in the same render, which input that waited for that render reads before
 * the handle's own props reach it.
 */
const TrackColumn = { column: Bounds };

/** A px column of a sized table's layout, as the handle reads it. */
const PixelTrack = Schema.TaggedStruct("pixels", {
  id: Schema.String,
  px: Schema.Finite,
  /**
   * Whether the column has a weight, which its saved width overrides, so a reset gives the column a
   * share again and lays out every shown column anew.
   */
  reweighs: Schema.Boolean,
  ...TrackColumn,
});

/** A weighted column of a sized table's layout, as the handle reads it: its bounds and weight. */
const ShareTrack = Schema.TaggedStruct("share", {
  id: Schema.String,
  base: Schema.Finite,
  maxSize: Schema.Finite,
  weight: Schema.Finite,
  ...TrackColumn,
});

/**
 * One track of a sized table's layout, as the handle reads it: a px width or a share's bounds. It is
 * core's `SnapshotTrack` with the column's bounds and weight beside it.
 */
const Track = Schema.Union([PixelTrack, ShareTrack]);

/** One track of a sized table's layout, as the handle reads it. */
export type Track = typeof Track.Type;

/** A sized table's layout, as the handle reads it: a pixel or a weighted table, and its tracks. */
export const Layout = Schema.Struct({
  kind: Schema.Literals(["pixels", "weighted"]),
  tracks: Schema.Array(Track),
});

/** A sized table's layout, as the handle reads it. */
export type Layout = typeof Layout.Type;

/**
 * A column as core's bounds read it.
 *
 * @param column - The column's `minSize`, `maxSize` and whether it can resize.
 * @returns The column in core's `BoundedColumn` shape.
 */
export const boundedColumn = (column: {
  readonly minSize: number;
  readonly maxSize: number;
  readonly canResize: boolean;
}): BoundedColumn => ({
  columnDef: { minSize: column.minSize, maxSize: column.maxSize },
  getCanResize: () => column.canResize,
});

/**
 * Whether a reset of the track's column gives it a weighted share, which lays the table out anew.
 *
 * @param track - The column's track.
 * @returns Whether the reset lays out every shown column anew.
 */
const reweighs = (track: Track): boolean => track._tag === "share" || track.reweighs;

/** Whether two tracks are the same column with the same width or the same bounds and weight. */
const sameTrack = (left: Track, right: Track): boolean => {
  if (left.id !== right.id) return false;
  if (left._tag === "pixels") {
    return right._tag === "pixels" && Object.is(left.px, right.px) && left.reweighs === right.reweighs;
  }
  return (
    right._tag === "share" &&
    Object.is(left.base, right.base) &&
    Object.is(left.maxSize, right.maxSize) &&
    Object.is(left.weight, right.weight)
  );
};

/**
 * Whether two layouts are the same, through their kind, columns, bounds, weights and saved widths.
 *
 * @param left - One layout.
 * @param right - The other.
 * @returns Whether they lay the table out the same.
 */
export const sameLayout = (left: Layout, right: Layout): boolean =>
  left === right ||
  (left.kind === right.kind &&
    left.tracks.length === right.tracks.length &&
    left.tracks.every((track, index) => {
      const other = right.tracks[index];
      return other !== undefined && sameTrack(track, other);
    }));

/** The widths in px to save, by column id. */
export type Sizing = typeof ColumnSizing.Type;

/** What a render gives every handle of a table: its layout and its saved widths. */
export type TableReading = { readonly layout: Layout; readonly sizing: Sizing };

/**
 * What the handle's input reads from each render: its column, the column's width as TanStack reads
 * it and its bounds, whether it takes a weighted share, the table's reading, and how many of its
 * drags, keys and resets the handle's model has taken, so the input knows the render that follows
 * each one.
 */
export type ResizeArgs = Bounds &
  TableReading & {
    readonly columnId: string;
    readonly size: number;
    readonly weighted: boolean;
    readonly settled: number;
  };

/**
 * The input owner of each drawn table, or of a handle drawn outside a table, by its element. Every
 * handle of a table shares it, so a drag, key or reset on widths that another handle's input holds
 * is ignored or waits.
 */
const owners = new WeakMap<Element, ResizeOwner<TableReading>>();

/** Where an input starts: the column's width, its bounds, and a weighted table's bounded widths. */
export type InputStart = {
  readonly size: number;
  readonly bounds: ColumnBounds;
  readonly snapshot: ColumnWidths | undefined;
};

/** The input owner of `table`, or of `node` outside a table, made from `reading` for the first handle. */
export const ownerOf = (
  node: HTMLElement,
  table: HTMLTableElement | null,
  reading: TableReading
): ResizeOwner<TableReading> => {
  const key = table ?? node;
  const known = owners.get(key);
  if (known !== undefined) return known;
  const made = makeResizeOwner<TableReading>({ layout: reading.layout, sizing: reading.sizing });
  owners.set(key, made);
  return made;
};

/**
 * The widths an input of `columnId` changes, in the table's latest render: a weighted table's every
 * one, else its own.
 */
export const scopeOf = (owner: ResizeOwner<TableReading>, columnId: string): ResizeScope =>
  owner.reading().layout.kind === "pixels" ? columnId : null;

/**
 * The widths a reset of `columnId` changes: every shown column's when the reset gives the column its
 * weight back, as that lays the table out anew.
 */
export const resetScopeOf = (owner: ResizeOwner<TableReading>, columnId: string): ResizeScope =>
  owner.reading().layout.tracks.some((track) => track.id === columnId && reweighs(track))
    ? null
    : scopeOf(owner, columnId);

/** The column's track in the table's latest render, if that render shows it. */
const trackOf = (owner: ResizeOwner<TableReading>, columnId: string): Track | undefined =>
  owner.reading().layout.tracks.find((track) => track.id === columnId);

/** The column's bounds in the table's latest render, else in the handle's own args. */
export const boundsOf = (owner: ResizeOwner<TableReading>, args: ResizeArgs): Bounds =>
  trackOf(owner, args.columnId)?.column ?? args;

/**
 * Where an input starts, from the layout and bounds the table's last render gave, which input that
 * waited for that render reads before the handle's own args reach it. A column of a pixel table
 * starts from its px track. A weighted table's header cells are measured now, since the container
 * may have changed since the last measurement.
 */
export const startOf = (
  table: HTMLTableElement | null,
  owner: ResizeOwner<TableReading>,
  args: ResizeArgs
): InputStart => {
  const { layout } = owner.reading();
  const column = boundedColumn(boundsOf(owner, args));
  if (layout.kind === "pixels" || table === null) {
    const own = trackOf(owner, args.columnId);
    const size = own?._tag === "pixels" ? own.px : args.size;
    return { size, bounds: boundsAt(column, size), snapshot: undefined };
  }
  const snapshot = boundedSnapshot(layout.tracks, measureColumns(table));
  const size = snapshot.get(args.columnId) ?? args.size;
  return { size, bounds: boundsAt(column, size), snapshot };
};

/** The widths an input of `columnId` writes, or `null` when the column keeps its width. */
export const commitOf = (next: number, start: InputStart, columnId: string): Sizing | null => {
  if (next === start.size) return null;
  const widths = new Map(start.snapshot);
  widths.set(columnId, next);
  return Object.fromEntries(widths);
};
