import { expect } from "vitest";

import { mountLink } from "../../fixtures/effect/link";
import { renderLinkOracle } from "../../fixtures/react/link";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/** Links in a sentence with each underline and two colors. */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "link",
      draw: (react, effect, theme) => {
        const oracle = renderLinkOracle(theme);
        react.append(oracle.host);
        const fixture = mountLink(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="link"]',
      check: (sheet) => {
        for (const element of document.querySelectorAll('a[data-slot="link"][href="#help"]')) {
          expect(
            getComputedStyle(element).textDecorationLine,
            `${sheet}: the link recipe's resting underline`
          ).toBe("underline");
        }
      },
    }),
  ],
};
