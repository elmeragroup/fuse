/**
 * The filter's facets from a TanStack table, over core's facet policy: server facets win over
 * TanStack faceting, and with `manualFiltering` TanStack's page-local facets never show.
 */
import { createFacetReader as createPolicyReader } from "@elmeragroup/fuse-core/components/data-table-filter/filter-facets";
import type { FacetReader } from "@elmeragroup/fuse-core/components/data-table-filter/filter-facets";

import type { FilterTableSource } from "./data-table-filter-source";
import type { AnyFilterFacets, FilterFieldMap } from "./filter-fields";

export type { FacetReader } from "@elmeragroup/fuse-core/components/data-table-filter/filter-facets";

/**
 * Creates a reader for each field's counts and range. It reads the server's facets first, then
 * TanStack faceting, which server mode skips. A number field's configured `min` and `max` stand in
 * for an unknown range.
 *
 * @param table - The table, for faceting and `options.manualFiltering`.
 * @param fields - The fields, for a number field's configured range.
 * @param facets - The server's facets, if any.
 * @returns The reader.
 */
export function createFacetReader(
  table: FilterTableSource,
  fields: FilterFieldMap,
  facets: AnyFilterFacets | undefined
): FacetReader {
  // In server mode TanStack's faceting counts the current page only. Page-local counts never show
  // as totals.
  return createPolicyReader(
    fields,
    facets,
    table.options.manualFiltering === true
      ? undefined
      : {
          counts: (fieldId) => table.getColumn(fieldId)?.getFacetedUniqueValues?.(),
          range: (fieldId) => table.getColumn(fieldId)?.getFacetedMinMaxValues?.(),
        }
  );
}
