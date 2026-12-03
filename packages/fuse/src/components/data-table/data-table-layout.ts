/**
 * Package-private column layout of a table with `columnSizingFeature`. One resolver serves the
 * `<colgroup>` that `DataTable.Header` and `DataTable.Content` render, the table-level width that
 * `DataTable.Root` sets, and `DataTable.ResizeHandle`, so they cannot disagree on a column.
 *
 * A weighted column, one with a positive finite weight and no `columnSizing` entry, takes a share
 * of the space the pixel columns leave, by weight and within its own `minSize` and `maxSize`. The
 * resolver holds each column that its share would take past a bound at that bound, and divides the
 * width left among the other weighted columns by weight, as CSS flexbox resolves flexible lengths.
 * A `maxSize` below `minSize` wins, as in the width TanStack reads back. Each weighted `<col>`
 * renders its width as a CSS expression of `100cqi`, the inline size of the table's scroll viewport,
 * which `TableContainer` makes an inline-size container for a weighted table. The width is
 * piecewise linear in the viewport width. The resolver returns it as numbers: a base width and the
 * stretches of viewport width the column grows over, each shared by a fixed set of columns.
 * `shareWidthCss` writes each stretch's growth as a `clamp()`, or as a `max()` for an unbounded
 * stretch. A `<col>` reads a `calc()` that mixes `%` with px as `auto`, and `cqi` avoids that in
 * Chromium and WebKit alike. The browser lays the table out from server markup, and nothing is measured to lay
 * out.
 *
 * The table is at least as wide as its pixel columns and the weighted columns' lower bounds
 * together, and below that its viewport scrolls sideways. A size container takes no width from its
 * table, so `TableContainer` gives a host that sizes to its content that minimum through an empty
 * box after the viewport. The table fills the viewport up to its pixel columns and the weighted
 * maximums together. When every weighted column has a `maxSize`, a wider viewport leaves space after
 * the table.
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
const HANDLE_MIN_SIZE = 32;

/** A column's width bounds in px, `min` at most `max`. */
export type ColumnBounds = { readonly min: number; readonly max: number };

/**
 * A column's width bounds in px, in the order TanStack applies them when it reads a width: the
 * minimum is raised to the handle's floor, `HANDLE_MIN_SIZE`, when the column can resize, and the
 * maximum wins over it. A `maxSize` that is not finite becomes TanStack's default maximum, so ARIA
 * reads a finite `aria-valuemax`. The layout, the handle's keys and drags and the handle's ARIA values
 * read these bounds.
 *
 * @param column - The column's `minSize` and `maxSize`, TanStack's defaults when unset, and whether
 * it can resize.
 * @returns The bounds.
 */
export function columnBoundsOf(column: {
  readonly columnDef?:
    | { readonly minSize?: number | undefined; readonly maxSize?: number | undefined }
    | undefined;
  readonly getCanResize?: (() => boolean) | undefined;
}): ColumnBounds {
  const maxSize = column.columnDef?.maxSize ?? DEFAULT_MAX_SIZE;
  const max = Number.isFinite(maxSize) ? Math.min(maxSize, DEFAULT_MAX_SIZE) : DEFAULT_MAX_SIZE;
  const minSize = column.columnDef?.minSize ?? TANSTACK_MIN_SIZE;
  const min = column.getCanResize?.() === true ? Math.max(minSize, HANDLE_MIN_SIZE) : minSize;
  return { min: Math.min(min, max), max };
}

/** The narrowest header cell that holds the handle's 24px target 2px inside its end. */
const HANDLE_REACH = 26;

/**
 * Whether a resizable column has a range for its handle to move it over. A weighted column's width
 * stays within `columnBoundsOf`, so it needs a minimum below its maximum. A column with a px width,
 * stored or never weighted, may sit below the handle's floor, so it has a range when its own
 * `minSize` is below its `maxSize` and its `maxSize` reaches the width that holds the handle's
 * target, 26px. A column capped at 24px has no handle that fits.
 *
 * @param column - The column's `minSize` and `maxSize`, and whether it can resize.
 * @param track - `"share"` for a weighted column, `"pixels"` for a column with a px width.
 * @returns `true` when the column has a range.
 */
export function hasResizeRange(
  column: Parameters<typeof columnBoundsOf>[0],
  track: "share" | "pixels"
): boolean {
  if (track === "share") {
    const { min, max } = columnBoundsOf(column);
    return min < max;
  }
  const { min, max } = columnBoundsOf({ columnDef: column.columnDef });
  return min < max && max >= HANDLE_REACH;
}

/**
 * The weight of each column in proportional units, by column id, as `{ subject: 12, channel: 3 }`
 * for CSS `12fr` and `3fr`.
 */
export type ColumnWeights = Readonly<Record<string, number>>;

/** One visible leaf column as the resolver reads it. */
type LayoutColumn = {
  readonly id: string;
  /** The column's width in px as TanStack resolves it, within its bounds. */
  readonly size: number;
  /** Whether `columnSizing` holds an entry for the column, which wins over a weight. */
  readonly stored: boolean;
  /** The narrowest the column may be, from `columnBoundsOf`, at most `maxSize`. */
  readonly minSize: number;
  /** The widest the column may be, `DEFAULT_MAX_SIZE` when it sets no finite maximum. */
  readonly maxSize: number;
};

/** A `<col>` width in px. */
export type PixelTrack = { readonly _tag: "pixels"; readonly id: string; readonly px: number };

/**
 * A stretch of viewport width over which a set of weighted columns grows. Each px of the stretch
 * goes to those columns by weight, so `fr`, the width of one unit of weight, grows by one px over
 * the stretch's summed weight.
 */
export type GrowthStretch = {
  /** The viewport width in px at which the stretch starts. */
  readonly from: number;
  /** The summed weight of the columns that grow over the stretch. */
  readonly weight: number;
  /** How far `fr` grows over the stretch, in px, `Infinity` for a stretch with no end. */
  readonly length: number;
};

/**
 * A weighted `<col>` width as a function of the viewport's inline size: `base` px, plus `weight`
 * times the growth of `fr` over each of its stretches. `base` and `maxSize` are the column's bounds
 * in px, which a resize clamps its measured width to. `shareWidthCss` writes it as the `<col>` width.
 */
export type ShareTrack = {
  readonly _tag: "share";
  readonly id: string;
  /**
   * The column's lower bound in px, which is its width at or below the viewport width where its
   * first stretch starts.
   */
  readonly base: number;
  /** The column's weight over the largest weight. */
  readonly weight: number;
  /** The stretches the column grows over, in order of `from`. */
  readonly stretches: ReadonlyArray<GrowthStretch>;
  readonly maxSize: number;
};

/**
 * The resolved layout. A pixel table is exactly as wide as its columns. A weighted table fills its
 * viewport between `minWidth` and `maxWidth`, both in px, where `maxWidth` is `undefined` when a
 * weighted column sets no finite `maxSize`.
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
 * A weighted column with its weight over the largest weight, and its bounds in px, `min` at most
 * `max`.
 */
type Flexible = {
  readonly id: string;
  readonly weight: number;
  readonly min: number;
  /** `Infinity` for a column with no finite `maxSize`. */
  readonly max: number;
};

/** A px number as CSS. */
function cssPx(value: number): string {
  return `${String(value)}px`;
}

/**
 * A weighted track's width as a CSS length of `100cqi`, the inline size of the viewport that
 * `TableContainer` makes an inline-size container. Each stretch's growth of `fr` is a `clamp()`. A
 * stretch with no end has no upper limit, so its growth is a `max()` with `0px`. A track with no
 * stretch is its base in px.
 *
 * @param track - The weighted track.
 * @returns The `<col>` width.
 */
export function shareWidthCss({ base, weight, stretches }: ShareTrack): string {
  if (stretches.length === 0) {
    return cssPx(base);
  }
  const terms = stretches.map(({ from, weight: shared, length }) => {
    const growth = `(100cqi - ${cssPx(from)}) / ${String(shared)}`;
    return Number.isFinite(length) ? `clamp(0px, ${growth}, ${cssPx(length)})` : `max(0px, ${growth})`;
  });
  return `calc(${cssPx(base)} + ${String(weight)} * (${terms.join(" + ")}))`;
}

/**
 * The stretches each weighted column grows over, by id. The resolver sorts the values of `fr` at
 * which a column leaves its minimum or reaches its maximum, and between two such values a fixed set
 * of columns grows by weight. A column whose bounds are equal never grows, so it adds no value and
 * gets no stretch.
 *
 * @param columns - The weighted columns.
 * @param pixels - The width of the pixel columns.
 * @returns The stretches, by column id. A column with none has no entry.
 */
function growthOf(
  columns: ReadonlyArray<Flexible>,
  pixels: number
): ReadonlyMap<string, ReadonlyArray<GrowthStretch>> {
  const growing = columns.filter(({ min, max }) => min < max);
  const points = [...new Set(growing.flatMap(({ weight, min, max }) => [min / weight, max / weight]))]
    .filter((point) => Number.isFinite(point))
    .toSorted((left, right) => left - right);
  const stretches = new Map<string, GrowthStretch[]>();
  for (const [index, from] of points.entries()) {
    const to = points[index + 1] ?? Number.POSITIVE_INFINITY;
    const members = growing.filter(({ weight, min, max }) => min / weight <= from && max / weight >= to);
    if (members.length === 0) {
      continue;
    }
    const stretch: GrowthStretch = {
      from: columns.reduce(
        (sum, { weight, min, max }) => sum + Math.min(Math.max(min, from * weight), max),
        pixels
      ),
      weight: members.reduce((sum, column) => sum + column.weight, 0),
      length: to - from,
    };
    for (const { id } of members) {
      stretches.set(id, [...(stretches.get(id) ?? []), stretch]);
    }
  }
  return stretches;
}

/**
 * The layout of a table's visible leaf columns, in display order.
 *
 * @param columns - The visible leaf columns, each with its minimum at most its maximum, as
 * `columnBoundsOf` gives them.
 * @param weights - The weights by column id. A column with a stored width, or whose weight is not
 * positive and finite, renders its px width.
 * @returns A weighted layout when at least one visible column is weighted, else a pixel layout.
 */
function resolveTableLayout(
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
  const flexible = weighted.map(({ column, weight }): Flexible => {
    const max = column.maxSize < DEFAULT_MAX_SIZE ? column.maxSize : Number.POSITIVE_INFINITY;
    return { id: column.id, weight: weight / largest, min: column.minSize, max };
  });
  const byId = new Map(flexible.map((column) => [column.id, column]));
  const pixels = columns.reduce((sum, column) => (byId.has(column.id) ? sum : sum + column.size), 0);
  const growth = growthOf(flexible, pixels);
  const tracks = columns.map((column): PixelTrack | ShareTrack => {
    const share = byId.get(column.id);
    if (share === undefined) {
      return { _tag: "pixels", id: column.id, px: column.size };
    }
    return {
      _tag: "share",
      id: column.id,
      base: share.min,
      weight: share.weight,
      stretches: growth.get(column.id) ?? [],
      maxSize: column.maxSize,
    };
  });
  const minWidth = pixels + flexible.reduce((sum, { min }) => sum + min, 0);
  const maxWidth = pixels + flexible.reduce((sum, { max }) => sum + max, 0);
  return {
    _tag: "weighted",
    tracks,
    minWidth,
    maxWidth: Number.isFinite(maxWidth) ? maxWidth : undefined,
  };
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
  const { min, max } = columnBoundsOf(column);
  return {
    id: column.id,
    size: header.getSize(),
    stored: sizing !== undefined && Object.hasOwn(sizing, column.id),
    minSize: min,
    maxSize: max,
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
    Object.is(left.base, right.base) &&
    Object.is(left.weight, right.weight) &&
    Object.is(left.maxSize, right.maxSize) &&
    left.stretches.length === right.stretches.length &&
    left.stretches.every((stretch, index) => {
      const other = right.stretches[index];
      return (
        other !== undefined &&
        Object.is(stretch.from, other.from) &&
        Object.is(stretch.weight, other.weight) &&
        Object.is(stretch.length, other.length)
      );
    })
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
