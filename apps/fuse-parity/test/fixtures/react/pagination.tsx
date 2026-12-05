import { Pagination } from "@elmeragroup/fuse/pagination";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

// React Fuse drawing the row of `../effect/pagination.ts`.

/**
 * Renders React Fuse's Pagination row, as `mountPagination` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderPaginationOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <LocaleProvider locale="en-US">
      <Pagination.Root>
        <Pagination.Content>
          <Pagination.Item>
            <Pagination.Previous href="#previous" />
          </Pagination.Item>
          {[1, 2, 3].map((page) => (
            <Pagination.Item key={page}>
              <Pagination.Link href={`#page-${String(page)}`} isActive={page === 2}>
                {page}
              </Pagination.Link>
            </Pagination.Item>
          ))}
          <Pagination.Item>
            <Pagination.Ellipsis />
          </Pagination.Item>
          <Pagination.Item>
            <Pagination.Next href="#next" />
          </Pagination.Item>
        </Pagination.Content>
      </Pagination.Root>
    </LocaleProvider>,
    theme
  );
