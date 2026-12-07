import { expect } from "vitest";

import { mountBreadcrumb } from "../../fixtures/effect/breadcrumb";
import { renderBreadcrumbOracle } from "../../fixtures/react/breadcrumb";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * The trail of two links, an ellipsis, a caret and a slash separator, and the current page. The
 * list is first held to the recipe's wrapping row, so a sheet that misses the recipe cannot pass.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "breadcrumb",
      draw: (react, effect, theme) => {
        const oracle = renderBreadcrumbOracle(theme);
        react.append(oracle.host);
        const fixture = mountBreadcrumb(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="breadcrumb-page"]',
      check: (sheet) => {
        for (const list of document.querySelectorAll('[data-slot="breadcrumb-list"]')) {
          expect(getComputedStyle(list).flexWrap, `${sheet}: the breadcrumb recipe's row`).toBe("wrap");
        }
      },
    }),
  ],
};
