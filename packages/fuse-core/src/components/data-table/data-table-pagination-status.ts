/**
 * How many pages a paginated table has. A server that counts its rows reports a known page count.
 * A cursor or keyset API only reports whether another page exists.
 */
export type PaginationTotal =
  | {
      /** The server reports the page count. */
      readonly kind: "known";
      /** Total pages. Zero, negative and non-finite counts read as one empty page. */
      readonly pageCount: number;
    }
  | {
      /** The server reports only whether another page follows. */
      readonly kind: "unknown";
      /** Whether a page follows the current one. */
      readonly hasMore: boolean;
    };

/** What the pagination controls show and allow for one page of a total. */
export type PageStatus =
  | {
      readonly kind: "known";
      /** One-based current page, at most `pageCount`. */
      readonly page: number;
      /** Total pages, at least one. */
      readonly pageCount: number;
      readonly canPrevious: boolean;
      readonly canNext: boolean;
    }
  | {
      readonly kind: "unknown";
      /** One-based current page. */
      readonly page: number;
      readonly canPrevious: boolean;
      readonly canNext: boolean;
    };

function knownPageCount(pageCount: number): number {
  return Number.isFinite(pageCount) && pageCount > 1 ? Math.floor(pageCount) : 1;
}

/**
 * Resolves the controls for a page. The total is the only source of Next and Last, because
 * TanStack's `getCanNextPage()` reads the `-1` unknown-count sentinel as "always another page".
 * An index past a known total's last page, as after the total shrank, shows as the last page.
 *
 * @param pageIndex - The zero-based current page index.
 * @param total - The known page count or the unknown total's `hasMore`.
 * @returns The one-based page, the page count when known, and which moves are available from that
 * page. With a known total, Last is available when Next is, and also when `pageIndex` lies past the
 * last page.
 */
export function pageStatus(pageIndex: number, total: PaginationTotal): PageStatus {
  const index = Number.isFinite(pageIndex) && pageIndex > 0 ? Math.floor(pageIndex) : 0;
  if (total.kind === "unknown") {
    return { kind: "unknown", page: index + 1, canPrevious: index > 0, canNext: total.hasMore };
  }
  const pageCount = knownPageCount(total.pageCount);
  const shown = Math.min(index, pageCount - 1);
  return {
    kind: "known",
    page: shown + 1,
    pageCount,
    canPrevious: shown > 0,
    canNext: shown < pageCount - 1,
  };
}
