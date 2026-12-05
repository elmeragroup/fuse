import { expect } from "vitest";

import { mountPagination } from "../../fixtures/effect/pagination";
import { renderPaginationOracle } from "../../fixtures/react/pagination";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Previous, three pages on page 2, an ellipsis and Next. Each row is first held to the recipe's
 * wrapping row, so a sheet that misses the recipe cannot pass.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "pagination",
      draw: (react, effect, theme) => {
        const oracle = renderPaginationOracle(theme);
        react.append(oracle.host);
        const fixture = mountPagination(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="pagination-next"]',
      check: (sheet) => {
        for (const row of document.querySelectorAll('[data-slot="pagination-content"]')) {
          expect(getComputedStyle(row).flexWrap, `${sheet}: the pagination recipe's row`).toBe("wrap");
        }
      },
    }),
  ],
};
