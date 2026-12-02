/**
 * Package-private column layout of a table with `columnSizingFeature`. One resolver serves the
 * `<colgroup>` that `DataTable.Header` and `DataTable.Content` render, the table-level width that
 * `DataTable.Root` sets, and `DataTable.ResizeHandle`, so they cannot disagree on a column.
 *
 * A weighted column, one with a positive finite weight and no `columnSizing` entry, renders a plain
 * percentage `<col>` width: its weight over the sum of the visible weights. Under
 * `table-layout: fixed` a `width: 100%` table gives its pixel columns their widths first and splits
 * the rest between the percentage columns by those shares, in Chromium and WebKit alike, which is
 * CSS `fr` behavior from server markup. A `calc()`, `clamp()` or `max()` that mixes `%` with px is
 * read as `auto` on a `<col>`, so the shares stay plain percentages and the bounds go on the table:
 * its `min-width` keeps every weighted column at its lower bound, and its `max-width` stops the
 * fill when the first weighted column reaches a `maxSize`. Nothing is measured to lay out.
 */
import type { ColumnSizingState } from "@tanstack/react-table";

import type {
  HeaderGroupsSource,
  HeaderGroupSource,
  HeaderSource,
  SizingStateSource,
} from "./data-table-source";

/** TanStack's `minSize` for a column definition that sets none. */
const TANSTACK_MIN_SIZE = 20;

/** TanStack's `maxSize` for a column definition that sets none. */
export const DEFAULT_MAX_SIZE = Number.MAX_SAFE_INTEGER;

/**
 * The handle's floor for a column's lower bound. The handle is at least 24px wide and stands 2px
 * inside the header cell's end, so a narrower column would push it past the cell's start, into the
 * neighbor's handle or out of the table. 32px holds that footprint up to a 20px host root, where the
 * handle is 1.5rem, 30px, wide. TanStack's default `minSize` of 20 is below it.
 */
export const HANDLE_MIN_SIZE = 32;

/**
 * The weight of each column in proportional units, by column id, as `{ subject: 12, channel: 3 }`
 * for CSS `12fr` and `3fr`.
 */
export type ColumnWeights = Readonly<Record<string, number>>;

/** One visible leaf column as the resolver reads it. */
export type LayoutColumn = {
  readonly id: string;
  /** The column's width in px as TanStack resolves it, within its bounds. */
  readonly size: number;
  /** Whether `columnSizing` holds an entry for the column, which wins over a weight. */
  readonly stored: boolean;
  /** The narrowest the column may be, with the handle's floor when it can resize. */
  readonly minSize: number;
  /** The widest the column may be, `DEFAULT_MAX_SIZE` when it sets no finite maximum. */
  readonly maxSize: number;
};

/** A `<col>` width in px. */
export type PixelTrack = { readonly _tag: "pixels"; readonly id: string; readonly px: number };

/**
 * A `<col>` width as a share of the space the pixel columns leave, in percent, with the column's
 * bounds in px, which a resize clamps its measured width to.
 */
export type ShareTrack = {
  readonly _tag: "share";
  readonly id: string;
  readonly percent: number;
  readonly minSize: number;
  readonly maxSize: number;
};

/**
 * The resolved layout. A pixel table is exactly as wide as its columns. A weighted table fills its
 * container between `minWidth` and `maxWidth`, both in px, where `maxWidth` is `undefined` when no
 * weighted column sets a finite `maxSize`.
 */
export type TableLayout =
  | { readonly _tag: "pixels"; readonly tracks: ReadonlyArray<PixelTrack> }
  | {
      readonly _tag: "weighted";
      readonly tracks: ReadonlyArray<PixelTrack | ShareTrack>;
      readonly minWidth: number;
      readonly maxWidth: number | undefined;
    };

/** The column's usable weight, or `undefined` when it has a stored width or no positive finite weight. */
function weightOf(column: LayoutColumn, weights: ColumnWeights | undefined): number | undefined {
  if (column.stored || weights === undefined || !Object.hasOwn(weights, column.id)) {
    return undefined;
  }
  const weight = weights[column.id];
  return weight !== undefined && Number.isFinite(weight) && weight > 0 ? weight : undefined;
}

/**
 * The layout of a table's visible leaf columns, in display order.
 *
 * @param columns - The visible leaf columns.
 * @param weights - The weights by column id. A column with a stored width, or whose weight is not
 * positive and finite, renders its px width.
 * @returns A weighted layout when at least one visible column is weighted, else a pixel layout.
 */
export function resolveTableLayout(
  columns: ReadonlyArray<LayoutColumn>,
  weights: ColumnWeights | undefined
): TableLayout {
  const weighted = columns.flatMap((column) => {
    const weight = weightOf(column, weights);
    return weight === undefined ? [] : [{ column, weight }];
  });
  if (weighted.length === 0) {
    return {
      _tag: "pixels",
      tracks: columns.map((column) => ({ _tag: "pixels", id: column.id, px: column.size })),
    };
  }
  // Each weight over the largest, so a sum of weights near `Number.MAX_VALUE` stays finite.
  const largest = Math.max(...weighted.map(({ weight }) => weight));
  const normalized = weighted.map(({ column, weight }) => ({ column, weight: weight / largest }));
  const shares = new Map(normalized.map(({ column, weight }) => [column.id, weight]));
  const total = normalized.reduce((sum, { weight }) => sum + weight, 0);
  let pixels = 0;
  const tracks = columns.map((column): PixelTrack | ShareTrack => {
    const weight = shares.get(column.id);
    if (weight === undefined) {
      pixels += column.size;
      return { _tag: "pixels", id: column.id, px: column.size };
    }
    return {
      _tag: "share",
      id: column.id,
      percent: (weight / total) * 100,
      minSize: column.minSize,
      maxSize: column.maxSize,
    };
  });
  // The share space at which a column reaches a bound is that bound over its fraction of the total.
  const minWidth =
    pixels + Math.max(...normalized.map(({ column, weight }) => (column.minSize * total) / weight));
  const capped = normalized.filter(({ column }) => column.maxSize < DEFAULT_MAX_SIZE);
  const maxWidth =
    capped.length === 0
      ? undefined
      : Math.max(
          minWidth,
          pixels + Math.min(...capped.map(({ column, weight }) => (column.maxSize * total) / weight))
        );
  return { _tag: "weighted", tracks, minWidth, maxWidth };
}

/** A header's column as the resolver reads it, or `undefined` without `columnSizingFeature`. */
function layoutColumnOf(
  header: HeaderSource,
  sizing: ColumnSizingState | undefined
): LayoutColumn | undefined {
  if (header.getSize === undefined) {
    return undefined;
  }
  const { column } = header;
  const min = column.columnDef?.minSize ?? TANSTACK_MIN_SIZE;
  const max = column.columnDef?.maxSize ?? DEFAULT_MAX_SIZE;
  return {
    id: column.id,
    size: header.getSize(),
    stored: sizing !== undefined && Object.hasOwn(sizing, column.id),
    minSize: column.getCanResize?.() === true ? Math.max(min, HANDLE_MIN_SIZE) : min,
    maxSize: Number.isFinite(max) ? Math.min(max, DEFAULT_MAX_SIZE) : DEFAULT_MAX_SIZE,
  };
}

/**
 * The layout of a table with `columnSizingFeature`, or `undefined` without it or without a visible
 * column. The last header group holds one header per visible leaf column, in display order, and
 * only a header says whether the table is sized, so a table that shows no column keeps the normal
 * layout.
 *
 * @param table - The table.
 * @param weights - The weights by column id.
 * @returns The layout, or `undefined` for a table that is not sized.
 */
export function tableLayoutOf(
  table: HeaderGroupsSource<HeaderGroupSource> & SizingStateSource,
  weights: ColumnWeights | undefined
): TableLayout | undefined {
  const leaves = table.getHeaderGroups().at(-1)?.headers;
  if (leaves === undefined || leaves.length === 0) {
    return undefined;
  }
  const sizing = table.atoms?.columnSizing?.get();
  const columns: LayoutColumn[] = [];
  for (const header of leaves) {
    const column = layoutColumnOf(header, sizing);
    if (column === undefined) {
      return undefined;
    }
    columns.push(column);
  }
  return resolveTableLayout(columns, weights);
}

/** Whether two weight records hold the same weights, so an app may pass a new literal each render. */
function sameWeights(left: ColumnWeights | undefined, right: ColumnWeights | undefined): boolean {
  if (left === right) {
    return true;
  }
  if (left === undefined || right === undefined) {
    return false;
  }
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => Object.hasOwn(right, key) && Object.is(left[key], right[key]))
  );
}

/** Whether two tracks render the same `<col>` width and bound a resize alike. */
function sameTrack(left: PixelTrack | ShareTrack, right: PixelTrack | ShareTrack): boolean {
  if (left._tag === "pixels" && right._tag === "pixels") {
    return left.id === right.id && Object.is(left.px, right.px);
  }
  if (left._tag === "pixels" || right._tag === "pixels") {
    return false;
  }
  return (
    left.id === right.id &&
    Object.is(left.percent, right.percent) &&
    Object.is(left.minSize, right.minSize) &&
    Object.is(left.maxSize, right.maxSize)
  );
}

/**
 * Whether two layouts are the same, track by track. Widths compare with `Object.is`, so an adapter
 * whose `getSize` returns `NaN` keeps one layout instead of a new one on every read.
 */
function sameLayout(left: TableLayout | undefined, right: TableLayout | undefined): boolean {
  if (left === undefined || right === undefined) {
    return left === right;
  }
  if (left._tag === "weighted" && right._tag === "weighted") {
    if (!Object.is(left.minWidth, right.minWidth) || !Object.is(left.maxWidth, right.maxWidth)) {
      return false;
    }
  } else if (left._tag !== right._tag) {
    return false;
  }
  const rightTracks: ReadonlyArray<PixelTrack | ShareTrack> = right.tracks;
  return (
    left.tracks.length === rightTracks.length &&
    left.tracks.every((track, index) => {
      const other = rightTracks[index];
      return other !== undefined && sameTrack(track, other);
    })
  );
}

/**
 * A table's layout that keeps its identity while the layout stays the same, so a part may compare
 * two layouts by identity. It is package-private.
 */
export type LayoutCache = (
  table: HeaderGroupsSource<HeaderGroupSource> & SizingStateSource,
  weights: ColumnWeights | undefined
) => TableLayout | undefined;

/**
 * A layout cache for one `DataTable.Root`, which reads it on every change of the table's state. It
 * resolves again only when TanStack's header groups, the `columnSizing` state, the
 * `enableColumnResizing` option or the weights change, so a change such as a row selection costs a
 * few comparisons. The header groups change with the column definitions, their order and their
 * visibility. A new layout equal to the last one returns the last one.
 *
 * @returns The cache.
 */
export function createLayoutCache(): LayoutCache {
  let last:
    | {
        readonly groups: ReadonlyArray<HeaderGroupSource>;
        readonly sizing: ColumnSizingState | undefined;
        readonly canResize: boolean | undefined;
        readonly weights: ColumnWeights | undefined;
        readonly layout: TableLayout | undefined;
      }
    | undefined;
  return (table, weights) => {
    const groups = table.getHeaderGroups();
    const sizing = table.atoms?.columnSizing?.get();
    // `getCanResize` reads the option from the column's table, whose options `table.setOptions`
    // changes in place. The `options` of the object `useTable` returns may be an older copy.
    const canResize = groups.at(-1)?.headers[0]?.column.table?.options?.enableColumnResizing;
    // Without a `columnSizing` atom, as in an adapter that is not a TanStack table, nothing tells a
    // width change apart, so the layout resolves again and keeps its identity only when it is equal.
    if (
      sizing !== undefined &&
      last?.groups === groups &&
      last.sizing === sizing &&
      last.canResize === canResize &&
      sameWeights(last.weights, weights)
    ) {
      // A new but equal weights literal, as an app may pass on each render, compares by identity next.
      last = { ...last, weights };
      return last.layout;
    }
    const next = tableLayoutOf(table, weights);
    const layout = last !== undefined && sameLayout(last.layout, next) ? last.layout : next;
    last = { groups, sizing, canResize, weights, layout };
    return layout;
  };
}
