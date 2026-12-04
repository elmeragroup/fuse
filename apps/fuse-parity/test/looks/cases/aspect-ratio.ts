import { expect } from "vitest";

import { mountAspectRatio } from "../../fixtures/effect/aspect-ratio";
import type { AspectRatioFixtureOptions } from "../../fixtures/effect/aspect-ratio";
import { renderAspectRatioOracle } from "../../fixtures/react/aspect-ratio";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const RATIOS: ReadonlyArray<readonly [AspectRatioFixtureOptions["ratio"], number]> = [
  ["16:9", 9 / 16],
  ["9:16", 16 / 9],
];

/**
 * The AspectRatio wide and upright, around a muted fill. Zero differing pixels proves the renderers
 * match, not that either is styled, so each case first holds the 160px frame's height to its ratio:
 * a sheet that misses the ratio class leaves the frame as tall as its empty fill, 0px.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: RATIOS.map(([ratio, factor]) =>
    columnsCase({
      name: `aspect-ratio-${ratio.replace(":", "-")}`,
      draw: (react, effect, theme) => {
        const oracle = renderAspectRatioOracle({ ratio }, theme);
        react.append(oracle.host);
        const adapter = mountAspectRatio({ ratio }, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="aspect-ratio"]',
      check: (sheet) => {
        for (const frame of document.querySelectorAll('[data-slot="aspect-ratio"]')) {
          const box = frame.getBoundingClientRect();
          expect(Math.abs(box.height - 160 * factor), `${sheet}: the ${ratio} height`).toBeLessThan(0.5);
        }
      },
    })
  ),
};
