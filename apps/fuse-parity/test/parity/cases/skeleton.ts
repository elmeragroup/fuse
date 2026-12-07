import { expect, vi } from "vitest";

import { mountSkeleton } from "../../fixtures/effect/skeleton";
import type { SkeletonFixtureOptions } from "../../fixtures/effect/skeleton";
import { renderSkeletonOracle } from "../../fixtures/react/skeleton";
import { differenceCase, forCases } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { BUTTON_GATED_DATA } from "./button";

const SLOTS = new Set([
  "skeleton",
  "skeleton-reveal",
  "skeleton-reveal-label",
  "skeleton-reveal-skeleton",
  "skeleton-reveal-ghost",
  "skeleton-reveal-fieldset",
  "skeleton-reveal-bones",
  "skeleton-reveal-bone",
  "skeleton-reveal-content",
  "button",
]);

const STATES: ReadonlyArray<readonly [string, SkeletonFixtureOptions]> = [
  ["loading", { loading: true }],
  ["content", { loading: false }],
  ["fallback", { loading: true, fallback: true }],
];

/**
 * The Skeleton bar, and the reveal of one card while loading, with its bones drawn, and loaded, and
 * a data reveal with nothing to draw from, which draws three lines.
 */
const FIRST_PANE_IN_PLACE =
  "the reveal's first skeleton pane draws its ghost in place, without React Fuse's private form, since a view cannot tell hydration from a fresh mount; recorded in SkeletonReveal's JSDoc";

/** The skeleton attributes its recipes select, wherever skeleton parts are drawn. */
export const SKELETON_GATED_DATA = ["data-skeleton-part", "data-measured", "data-skeleton-covered"];

export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`Skeleton ${state}`, `skeleton/${state}`, async (compare) => {
      const { host: oracle } = renderSkeletonOracle(options);
      const { host: effect } = mountSkeleton(options);
      const ready = options.loading
        ? '[data-slot="skeleton-reveal-bone"]'
        : '[data-slot="skeleton-reveal-content"]';
      await vi.waitFor(() => {
        expect(oracle.querySelectorAll(ready).length).toBeGreaterThan(0);
        expect(effect.querySelectorAll(ready).length).toBe(oracle.querySelectorAll(ready).length);
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {
    ...forCases(
      ["skeleton/loading", "skeleton/fallback"],
      "skeleton-reveal-ghost > form: 1 in React, 0 in Effect",
      FIRST_PANE_IN_PLACE
    ),
    ...forCases(
      ["skeleton/loading", "skeleton/fallback"],
      "skeleton-reveal-ghost > div: 1 in React, 0 in Effect",
      FIRST_PANE_IN_PLACE
    ),
  },
  idReferences: [],
  gatedData: [...SKELETON_GATED_DATA, ...BUTTON_GATED_DATA],
};
