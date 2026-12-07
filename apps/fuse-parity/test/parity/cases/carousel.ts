import { expect, vi } from "vitest";

import { mountCarousel } from "../../fixtures/effect/carousel";
import { renderCarouselOracle } from "../../fixtures/react/carousel";
import { differenceCase, forParts, upTo } from "../parity-module";
import type { ParityModule } from "../parity-module";

const FOCUSABLE_ENABLED =
  'Base UI writes aria-disabled="false" on an enabled button that stays focusable when disabled; the kit\'s button writes aria-disabled only while disabled and focusable, so Next reads the same';

const SLIDE_MARKER =
  "the viewport's mount finds the slides by this private marker, the carousel's own key, so a slide whose data-slot the consumer renames still counts; React Fuse's slides register through context";

const SLOTS = new Set([
  "carousel",
  "carousel-viewport",
  "carousel-slide",
  "carousel-controls",
  "carousel-previous",
  "carousel-next",
  "carousel-indicators",
  "carousel-indicator",
]);

/** Three slides on the first page, under Previous, the slide picker and Next, once measured. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    differenceCase("Carousel measured", "carousel/measured", async (compare) => {
      const { host: oracle } = renderCarouselOracle();
      const { host: effect } = mountCarousel();
      await vi.waitFor(() => {
        for (const host of [oracle, effect]) {
          expect(host.querySelectorAll('[data-slot="carousel-indicator"]')).toHaveLength(3);
          expect(host.querySelectorAll('[data-slot="carousel-slide"][inert]')).toHaveLength(2);
        }
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    }),
  ],
  expected: { 'carousel/measured carousel-next: aria-disabled="false" only in React': FOCUSABLE_ENABLED },
  recorded: forParts(
    "carousel/measured carousel-slide",
    upTo(3),
    'data-carousel-slide="→?" only in Effect',
    SLIDE_MARKER
  ),
  // The slide marker carries a generated key, which names no element.
  idReferences: ["data-carousel-slide"],
  // The indicator's recipe selects it.
  gatedData: ["data-current"],
};
