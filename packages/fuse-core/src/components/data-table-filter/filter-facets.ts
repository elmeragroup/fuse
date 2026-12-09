/**
 * The filter's facet policy: where each field's option counts and number range come from. Server
 * facets win per field over the client's, and a number field's configured `min` and `max` stand in
 * for an unknown range. Each renderer supplies its client facets: React Fuse reads TanStack's
 * faceting, and fuse-effect the counts its engine derives.
 */
import type { AnyFilterFacets, FilterFieldMap } from "./filter-fields";

/** Counts and ranges per field. */
export type FacetReader = {
  /** Option counts, or `undefined` when unknown, such as in server mode without facets. */
  readonly counts: (fieldId: string) => ReadonlyMap<string, number> | undefined;
  /** A number field's range, or `undefined` when unknown. */
  readonly range: (fieldId: string) => readonly [number, number] | undefined;
};

/** Where counts come from: a counts object, or a map keyed by the cell values themselves. */
export type CountsSource = Readonly<Record<string, number>> | ReadonlyMap<unknown, number>;

/** What a renderer's client faceting knows about one field, or nothing in server mode. */
export type ClientFacets = {
  /** The field's value counts among the rows every other filter keeps. */
  readonly counts: (fieldId: string) => CountsSource | undefined;
  /** The field's lowest and highest number among those rows. */
  readonly range: (fieldId: string) => readonly [number, number] | undefined;
};

const countsBySource = new WeakMap<CountsSource, ReadonlyMap<string, number>>();

/**
 * Counts normalized to string keys, once per source: a server's counts object, or a map the
 * renderer's faceting memoizes until its rows change. Every value row reads its field's counts, so
 * a list of 50 rows over thousands of facet entries reads one map, not 50 copies.
 */
function normalizedCounts(source: CountsSource): ReadonlyMap<string, number> {
  const cached = countsBySource.get(source);
  if (cached !== undefined) {
    return cached;
  }
  const counts: ReadonlyMap<string, number> =
    source instanceof Map
      ? new Map([...source].map(([key, count]) => [String(key), count]))
      : new Map(Object.entries(source));
  countsBySource.set(source, counts);
  return counts;
}

/**
 * Creates a reader for each field's counts and range. It reads the server's facets first, then the
 * client's, which server mode leaves out. A number field's configured `min` and `max` stand in for
 * an unknown range.
 *
 * @param fields - The fields, for a number field's configured range.
 * @param server - The server's facets, if any.
 * @param client - The client faceting, or `undefined` when the server filters.
 * @returns The reader.
 */
export function createFacetReader(
  fields: FilterFieldMap<unknown>,
  server: AnyFilterFacets | undefined,
  client: ClientFacets | undefined
): FacetReader {
  return {
    counts: (fieldId) => {
      const source = server?.[fieldId]?.counts ?? client?.counts(fieldId);
      return source === undefined ? undefined : normalizedCounts(source);
    },
    range: (fieldId) => {
      const known = server?.[fieldId]?.range;
      if (known !== undefined) {
        return known;
      }
      const field = Object.hasOwn(fields, fieldId) ? fields[fieldId] : undefined;
      const fromConfig: readonly [number, number] | undefined =
        field?.kind === "number" && field.min !== undefined && field.max !== undefined
          ? [field.min, field.max]
          : undefined;
      return client?.range(fieldId) ?? fromConfig;
    },
  };
}
