import { expect, vi } from "vitest";

import { mountSkeleton } from "../../fixtures/effect/skeleton";
import type { SkeletonFixtureOptions } from "../../fixtures/effect/skeleton";
import { renderSkeletonOracle } from "../../fixtures/react/skeleton";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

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
  recorded: {},
  idReferences: [],
  gatedData: ["data-skeleton-part", "data-measured", "data-skeleton-covered"],
};
