import type { LooksModule } from "../looks-case";
import { dataTableCase, expectEach } from "./data-table";

/**
 * The DataTable's Pagination, Server-paged and Loading demos. Each case first holds both sides to a
 * property its recipe sets, so an unstyled pair cannot pass.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    dataTableCase("pagination", '[data-slot="data-table-page-status"]', (sheet) =>
      expectEach(sheet, '[data-slot="data-table-page-status"]', "white-space", "nowrap", "the page status")
    ),
    dataTableCase("server", '[data-slot="data-table-page-status"]', (sheet) =>
      expectEach(sheet, '[data-slot="data-table-page-status"]', "white-space", "nowrap", "the page status")
    ),
    dataTableCase("loading", '[data-slot="data-table-skeleton-row"]', (sheet) =>
      expectEach(
        sheet,
        '[data-slot="data-table-skeleton-row"] [data-slot="skeleton"]',
        "max-width",
        "128px",
        "the skeleton bar"
      )
    ),
  ],
};
