/**
 * Package-private column layout of a table with `columnSizingFeature`. `tableLayoutOf` reads a
 * table's visible leaf headers into core's `resolveTableLayout`, which serves the `<colgroup>` that
 * `DataTable.Header` and `DataTable.Content` render, the table-level width that `DataTable.Root`
 * sets, and `DataTable.ResizeHandle`, so they cannot disagree on a column. Core's
 * `data-table-layout.ts` holds the layout rules. `createLayoutCache` keeps a root's layout while
 * its inputs stay the same.
 */
import type { ColumnSizingState } from "@tanstack/react-table";

import {
  columnBoundsOf,
  resolveTableLayout,
} from "@elmeragroup/fuse-core/components/data-table/data-table-layout";
import type {
  ColumnWeights,
  LayoutColumn,
  PixelTrack,
  ShareTrack,
  TableLayout,
} from "@elmeragroup/fuse-core/components/data-table/data-table-layout";

import type {
  HeaderGroupsSource,
  HeaderGroupSource,
  HeaderSource,
  SizingStateSource,
} from "./data-table-source";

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
