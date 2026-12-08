import { expect } from "vitest";

import { mountSkeleton } from "../../fixtures/effect/skeleton";
import { renderSkeletonOracle } from "../../fixtures/react/skeleton";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Stops the Skeleton's pulse for the shots, which never ends, so the case can settle and both sides
 * show the fill at full opacity.
 *
 * @returns What removes the rule.
 */
export function stopPulse(): () => void {
  const style = document.createElement("style");
  style.textContent =
    '[data-slot="skeleton"], [data-slot="skeleton-reveal-bone"] { animation: none !important; }';
  document.head.append(style);
  return () => {
    style.remove();
  };
}

/**
 * The Skeleton bar over the reveal of one card, while loading with its bones measured and once
 * loaded, and over a data reveal's three lines. Each skeleton is first held to the recipe's `muted` fill, so a sheet that misses the
 * recipe cannot pass.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: (
    [
      ["loading", { loading: true }],
      ["content", { loading: false }],
      ["fallback", { loading: true, fallback: true }],
    ] as const
  ).map(([state, options]) =>
    columnsCase({
      name: `skeleton-${state}`,
      draw: (react, effect, theme) => {
        const restart = stopPulse();
        const oracle = renderSkeletonOracle(options, theme);
        react.append(oracle.host);
        const fixture = mountSkeleton(options, effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
          restart();
        };
      },
      ready: options.loading ? '[data-slot="skeleton-reveal-bone"]' : '[data-slot="skeleton-reveal-content"]',
      check: (sheet) => {
        const swatch = document.createElement("div");
        swatch.style.backgroundColor = "var(--muted)";
        document.body.append(swatch);
        const muted = getComputedStyle(swatch).backgroundColor;
        swatch.remove();
        for (const bar of document.querySelectorAll('[data-slot="skeleton"]')) {
          expect(getComputedStyle(bar).backgroundColor, `${sheet}: the skeleton recipe's fill`).toBe(muted);
        }
      },
    })
  ),
};
