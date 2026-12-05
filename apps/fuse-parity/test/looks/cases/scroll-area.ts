import { expect } from "vitest";

import { mountScrollArea, SCROLL_AREA_DEFAULTS } from "../../fixtures/effect/scroll-area";
import type { ScrollAreaFixtureOptions } from "../../fixtures/effect/scroll-area";
import { renderScrollAreaOracle } from "../../fixtures/react/scroll-area";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const CASES: ReadonlyArray<readonly [string, ScrollAreaFixtureOptions, string]> = [
  ["scroll-area-vertical", SCROLL_AREA_DEFAULTS, "data-has-overflow-y"],
  ["scroll-area-horizontal", { ...SCROLL_AREA_DEFAULTS, orientation: "horizontal" }, "data-has-overflow-x"],
];

/**
 * The ScrollArea with an always-shown scrollbar, vertical and horizontal, once both renderers have
 * measured the overflow. Zero differing pixels proves the renderers match, not that either is
 * styled, so each case first holds the scrollbar to the recipe's 10px track along the root's edge
 * and the thumb to a length shorter than the track: a sheet that misses the recipe leaves the track
 * 0px thick.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: CASES.map(([name, options, overflow]) =>
    columnsCase({
      name,
      draw: (react, effect, theme) => {
        const oracle = renderScrollAreaOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountScrollArea(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: `[data-slot="scroll-area"][${overflow}] [data-slot="scroll-area-thumb"]`,
      check: (sheet) => {
        const vertical = options.orientation === "vertical";
        for (const bar of document.querySelectorAll('[data-slot="scroll-area-scrollbar"]')) {
          const track = bar.getBoundingClientRect();
          const thumb = bar.querySelector('[data-slot="scroll-area-thumb"]')?.getBoundingClientRect();
          if (thumb === undefined) throw new Error("expected the thumb");
          expect(vertical ? track.width : track.height, `${sheet}: the track recipe's thickness`).toBe(10);
          expect(vertical ? thumb.height : thumb.width, `${sheet}: the thumb's length`).toBeLessThan(
            vertical ? track.height : track.width
          );
        }
      },
    })
  ),
};
