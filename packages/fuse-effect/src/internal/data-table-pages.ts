/**
 * The DataTable's page rules, which `derive`, `update` and the pager share: what a page size is,
 * the one page index the table shows, the page a server-paged table asks for when its total shrank,
 * and where a page move lands.
 */
import * as Schema from "effect/Schema";

import { pageStatus } from "@elmeragroup/fuse-core/components/data-table/data-table-pagination-status";
import type {
  PageStatus,
  PaginationTotal,
} from "@elmeragroup/fuse-core/components/data-table/data-table-pagination-status";

/** A page size: a whole number of rows above zero, no larger than a safe integer. */
export const PageSize = Schema.Int.check(Schema.isGreaterThan(0));

/**
 * Whether a number is a page size, the rule the State, `makeState`, a pick and the rows-per-page
 * choices share.
 *
 * @param size - The number.
 * @returns `true` for a whole number above zero.
 */
export const isPageSize = (size: number): boolean => Schema.is(PageSize)(size);

/** A page move: to the first, previous, next or last page. */
export type PageMoveTo = "first" | "previous" | "next" | "last";

/**
 * The page index the table shows: the state's, held to the last page of a known total. The view,
 * the page status and every move read this one index, so a total that shrank under a later page
 * shows its last page. The state keeps its own index, which the server request reads, until the
 * consumer moves it, as `ShownPage.refetch` describes.
 *
 * @param pageIndex - The state's page index.
 * @param total - The page total.
 * @returns The page index shown.
 */
export const shownPageIndex = (pageIndex: number, total: PaginationTotal): number => {
  const status = pageStatus(0, total);
  return status.kind === "known" ? Math.min(pageIndex, status.pageCount - 1) : pageIndex;
};

/** The page a table shows for its state, as `derive`, `update` and the pager read it. */
export type ShownPage = {
  readonly status: PageStatus;
  /**
   * Under manual paging, the page index to fetch when the state's lies past the server's known last
   * page: that last page, which shows as loading until the state names it. Last moves there.
   * `undefined` otherwise.
   */
  readonly refetch: number | undefined;
};

/**
 * The page a table shows for a page index and a total, and under manual paging the page to fetch
 * when the index lies past a known total's last page.
 *
 * @param pageIndex - The state's page index.
 * @param total - The page total.
 * @param paging - Who pages the rows.
 * @returns The page status and the page to fetch.
 */
export const shownPage = (
  pageIndex: number,
  total: PaginationTotal,
  paging: "client" | "manual"
): ShownPage => {
  const shown = shownPageIndex(pageIndex, total);
  return {
    status: pageStatus(shown, total),
    refetch: paging === "manual" && shown !== pageIndex ? shown : undefined,
  };
};

/**
 * Whether a number is a page index: a whole number from zero, no larger than a safe integer.
 *
 * @param index - The number.
 * @returns `true` for a page index.
 */
export const isPageIndex = (index: number): boolean => Schema.is(Schema.Natural)(index);

/**
 * Where a page move lands from the page shown, when the move is open. First and Previous need a
 * page before, Next a page after, and Last a known total with a page after, or a page to fetch,
 * which it lands on. A move past the largest safe page index is closed. The reducer moves to this
 * index, and the pager enables the move's button when there is one.
 *
 * @param page - The page shown.
 * @param to - The move.
 * @returns The zero-based page index the move lands on, or `undefined` when the move is closed.
 */
export const moveTarget = ({ status, refetch }: ShownPage, to: PageMoveTo): number | undefined => {
  const pageIndex = status.page - 1;
  const target = (() => {
    switch (to) {
      case "first":
        return status.canPrevious ? 0 : undefined;
      case "previous":
        return status.canPrevious ? pageIndex - 1 : undefined;
      case "next":
        return status.canNext ? pageIndex + 1 : undefined;
      case "last":
        return refetch ?? (status.kind === "known" && status.canNext ? status.pageCount - 1 : undefined);
    }
  })();
  return target !== undefined && isPageIndex(target) ? target : undefined;
};
