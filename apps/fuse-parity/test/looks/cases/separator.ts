import { expect } from "vitest";

import { mountSeparator } from "../../fixtures/effect/separator";
import { renderSeparatorOracle } from "../../fixtures/react/separator";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * The Separator across each orientation. Zero differing pixels proves the renderers match, not that
 * either is styled, so each case first holds both lines to the recipe: 1px across the orientation
 * with a fill, where a sheet that misses the hairline's classes leaves an empty `<div>`.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: (["horizontal", "vertical"] as const).map((orientation) =>
    columnsCase({
      name: `separator-${orientation}`,
      draw: (react, effect, theme) => {
        const oracle = renderSeparatorOracle({ orientation }, theme);
        react.append(oracle.host);
        const adapter = mountSeparator({ orientation }, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="separator"]',
      check: (sheet) => {
        for (const line of document.querySelectorAll('[data-slot="separator"]')) {
          const box = line.getBoundingClientRect();
          expect(orientation === "horizontal" ? box.height : box.width, `${sheet}: the hairline`).toBe(1);
          expect(getComputedStyle(line).backgroundColor, `${sheet}: the line's fill`).not.toBe(
            "rgba(0, 0, 0, 0)"
          );
        }
      },
    })
  ),
};
