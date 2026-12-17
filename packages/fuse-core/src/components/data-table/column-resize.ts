/**
 * The arithmetic of a DataTable column's resize handle, framework-free: the bounds a drag or a key
 * keeps a width within, the width each key moves to, where a drag lands, and the px widths a
 * weighted table saves on its first resize. React Fuse's `DataTable.ResizeHandle` and Effect Fuse's
 * resize handle read it, and core's `dom/data-table/column-resize.ts` measures the widths it takes.
 * Every width here is in px at a 16px root font size, as TanStack stores widths and
 * `data-table-layout.ts` reads them. A pointer's travel is in screen px until `dragTarget` converts
 * it.
 */
import { columnBoundsOf, DEFAULT_MAX_SIZE } from "./data-table-layout";
import type { ColumnBounds, ColumnSizingState, PixelTrack, ShareTrack } from "./data-table-layout";

/**
 * The custom property a drag writes on its column's `<col>`, a width in rem; see
 * `writePreviewWidth`. The `<col>` reads it ahead of the width the renderer writes, so removing it
 * shows the renderer's latest width, whatever changed during the drag.
 */
export const PREVIEW_WIDTH = "--_data-table-column-preview";

/** The width in px that one arrow key press adds or removes. */
export const KEYBOARD_STEP = 10;

/**
 * How far in screen px the pointer moves from the press before a drag on a weighted table changes a
 * width, at any root font size. Freezing the table saves every visible column in px, so a press whose
 * pointer jitters by a fraction of a pixel, as a touch contact or a zoomed or high-resolution pointer
 * may, must not do it. A pointer that reports whole pixels moves at least 1px.
 */
export const DRAG_THRESHOLD = 1;

/**
 * The attribute a drag sets on a weighted table and on that table's viewport, which lays the table
 * out as a pixel table for the drag; see `data-table-variants.ts` and the weighted table classes in
 * `table-classes.ts`.
 */
export const FROZEN = "data-resizing";

/**
 * How far in px a measured width may sit from a bound and still count as at it. Layout draws widths
 * in 64ths of a screen px, so a column at a bound that is not a whole 64th renders up to 1/64px
 * past it or short of it, and a computed width prints three decimals, which adds up to 0.0005px.
 * The measurement divides both by the root font size over 16px, which at a root of 12px or more
 * multiplies them by up to 4/3, and then rounds to a 64th of a px, which adds up to 1/128px. The
 * rounding alone takes a 20px root past 1/64px, and a 14px root needs the 4/3 factor as well; a
 * 16px root needs only 1/64px. The extra 0.001px covers float error.
 */
const LAYOUT_PRECISION = (1 / 64 + 0.0005) / (12 / 16) + 1 / 128 + 0.001;

/** What `boundedSnapshot` reads of a layout's track: a px width, or a weighted column's bounds. */
export type SnapshotTrack = PixelTrack | Pick<ShareTrack, "_tag" | "id" | "base" | "maxSize">;

/** Column widths in px, by column id. */
export type ColumnWidths = ReadonlyMap<string, number>;

/** A column as the handle bounds it: its `minSize` and `maxSize`, and whether it can resize. */
export type BoundedColumn = Parameters<typeof columnBoundsOf>[0];

/**
 * The bounds of a column that is `size` px wide, from `columnBoundsOf`, with the minimum never above
 * `size`, so the range contains the width.
 *
 * @param column - The column's `minSize`, `maxSize` and whether it can resize.
 * @param size - The column's width now.
 * @returns The bounds.
 */
export function boundsAt(column: BoundedColumn, size: number): ColumnBounds {
  const { min, max } = columnBoundsOf(column);
  return { min: Math.min(min, size), max };
}

/**
 * A whole-pixel width inside the bounds. TanStack clamps a width only when it reads one, so the
 * handle clamps before it writes, and the app never stores a width the table cannot show.
 *
 * @param size - The width.
 * @param bounds - The bounds.
 * @returns The rounded, bounded width.
 */
export function clampSize(size: number, bounds: ColumnBounds): number {
  return Math.min(Math.max(Math.round(size), bounds.min), bounds.max);
}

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
 * @param tracks - The tracks of the table's layout now. A column it no longer shows gets no entry.
 * @param measured - The header cell widths the input measured.
 * @returns The widths to write, by column id.
 */
export function boundedSnapshot(tracks: ReadonlyArray<SnapshotTrack>, measured: ColumnWidths): ColumnWidths {
  const widths = new Map<string, number>();
  for (const track of tracks) {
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

/** A key the handle handles. */
export type ResizeKey = "Enter" | "ArrowRight" | "ArrowLeft" | "Home" | "End";

/**
 * The key as a `ResizeKey`.
 *
 * @param key - The `KeyboardEvent`'s `key`.
 * @returns The key, or `undefined` for a key the handle leaves alone.
 */
export function resizeKeyOf(key: string): ResizeKey | undefined {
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
 *
 * @param key - The key.
 * @param size - The column's width now.
 * @param bounds - The column's bounds at that width.
 * @param direction - `1` when a larger clientX widens the column, `-1` in a right-to-left layout.
 * @returns The width, or `"reset"`.
 */
export function keyTarget(
  key: ResizeKey,
  size: number,
  bounds: ColumnBounds,
  direction: 1 | -1
): number | "reset" {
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

/**
 * How a drag reads the pointer, from its press: `direction` is `1` when a larger clientX widens the
 * column and `-1` in a right-to-left layout, and `scale` is the root font size over 16px, the screen
 * px that one px at a 16px root spans.
 */
export type DragAxis = {
  readonly direction: 1 | -1;
  readonly scale: number;
};

/** Where a drag stands: where it started, whether it has moved, and on what kind of table. */
export type DragStart = {
  readonly startSize: number;
  readonly bounds: ColumnBounds;
  /** Whether the drag is on a weighted table, whose press measured every visible column. */
  readonly weighted: boolean;
  /** Whether the drag has changed the width yet. */
  readonly moved: boolean;
  /** How the drag reads the pointer since its press. */
  readonly axis: DragAxis;
};

/**
 * The width a drag previews with the pointer `travel` screen px past the press. At the press the
 * column keeps its exact start width, so a click on a fractional width writes nothing. A weighted
 * drag stays at the press while the pointer is within `DRAG_THRESHOLD` of it on the screen, also
 * when it comes back. Elsewhere the travel, multiplied by the axis's direction and divided by its
 * scale into px at a 16px root, moves the start width, and the rounded target compares with the
 * exact width.
 *
 * @param drag - Where the drag stands.
 * @param travel - The pointer's `clientX` less the press's, in screen px.
 * @returns The width.
 */
export function dragTarget(drag: DragStart, travel: number): number {
  const atPress = drag.weighted ? Math.abs(travel) < DRAG_THRESHOLD : !drag.moved && travel === 0;
  const { direction, scale } = drag.axis;
  return atPress ? drag.startSize : clampSize(drag.startSize + (travel * direction) / scale, drag.bounds);
}

/**
 * A column's own `columnSizing` entry. An inherited member, such as `constructor`, is no entry.
 *
 * @param sizing - The table's `columnSizing`, or `undefined` without one.
 * @param id - The column's id.
 * @returns The entry, or `undefined` when the column has none.
 */
export function ownEntry(sizing: ColumnSizingState | undefined, id: string): number | undefined {
  return sizing !== undefined && Object.hasOwn(sizing, id) ? sizing[id] : undefined;
}

/**
 * Whether `columnSizing` still holds the entries a drag recorded at its press.
 *
 * @param saved - The recorded entries by column id, `undefined` for a column without one.
 * @param sizing - The table's `columnSizing` now.
 * @returns `true` when every recorded entry is unchanged.
 */
export function sameEntries(
  saved: ReadonlyMap<string, number | undefined>,
  sizing: ColumnSizingState | undefined
): boolean {
  return [...saved].every(([id, entry]) => ownEntry(sizing, id) === entry);
}
