import { expect, vi } from "vitest";

import { mountBreadcrumb } from "../../fixtures/effect/breadcrumb";
import { renderBreadcrumbOracle } from "../../fixtures/react/breadcrumb";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set([
  "breadcrumb",
  "breadcrumb-list",
  "breadcrumb-item",
  "breadcrumb-link",
  "breadcrumb-page",
  "breadcrumb-separator",
  "breadcrumb-ellipsis",
]);

/** The trail of two links, an ellipsis, a caret and a slash separator, and the current page. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Breadcrumb trail", "breadcrumb/trail", async (compare) => {
      const { host: oracle } = renderBreadcrumbOracle();
      const { host: effect } = mountBreadcrumb();
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="breadcrumb-page"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
