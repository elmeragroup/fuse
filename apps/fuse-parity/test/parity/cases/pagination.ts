import { expect, vi } from "vitest";

import { mountPagination } from "../../fixtures/effect/pagination";
import { renderPaginationOracle } from "../../fixtures/react/pagination";
import { differenceCase, forParts } from "../parity-module";
import type { ParityModule } from "../parity-module";

const KIT_ACTIVE =
  "the kit's NavigationLinks marks its active link with `data-active` beside `aria-current`, as Pagination's record says";
const KIT_LINK_SCOPE =
  "the kit's NavigationLinks marker that scopes a list's links to one list, for its arrow keys, as Pagination's record says";

const SLOTS = new Set([
  "pagination",
  "pagination-content",
  "pagination-item",
  "pagination-link",
  "pagination-previous",
  "pagination-next",
  "pagination-ellipsis",
]);

/** Previous, three pages on page 2, an ellipsis and Next. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Pagination row", "pagination/row", async (compare) => {
      const { host: oracle } = renderPaginationOracle();
      const { host: effect } = mountPagination();
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="pagination-next"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: { 'pagination/row pagination-link #2: data-active="" only in Effect': KIT_ACTIVE },
  recorded: {
    ...forParts(
      "pagination/row pagination-link",
      [1, 2, 3],
      'data-navigation-item="→?" only in Effect',
      KIT_LINK_SCOPE
    ),
    'pagination/row pagination-previous: data-navigation-item="→?" only in Effect': KIT_LINK_SCOPE,
    'pagination/row pagination-next: data-navigation-item="→?" only in Effect': KIT_LINK_SCOPE,
  },
  idReferences: ["data-navigation-item"],
  gatedData: [],
};
