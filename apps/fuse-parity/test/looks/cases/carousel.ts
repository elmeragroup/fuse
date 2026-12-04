import { expect } from "vitest";

import { mountCarousel } from "../../fixtures/effect/carousel";
import { renderCarouselOracle } from "../../fixtures/react/carousel";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Three slides on the first page, under Previous, the dots and Next. Each viewport is first held to
 * the recipe's scroll snapping, so a sheet that misses the recipe cannot pass.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "carousel",
      draw: (react, effect, theme) => {
        const oracle = renderCarouselOracle(theme);
        react.append(oracle.host);
        const fixture = mountCarousel(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="carousel-indicator"][data-current]',
      check: (sheet) => {
        for (const viewport of document.querySelectorAll('[data-slot="carousel-viewport"]')) {
          expect(getComputedStyle(viewport).scrollSnapType, `${sheet}: the carousel recipe's snapping`).toBe(
            "x mandatory"
          );
        }
      },
    }),
  ],
};
