import { expect } from "vitest";

import { mountSelectionItems } from "../../fixtures/effect/selection-item";
import { renderSelectionItemsOracle } from "../../fixtures/react/selection-item";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * CheckboxItem rows, stacked and in a line: a checked row with a description, a price and a
 * SubSection, a disabled row, and a row with its control at the end. Each row is held to the shell's
 * grid, so a sheet that misses the shell's classes cannot pass.
 *
 * Chromium shows exact-only differences here, 0 at the 0.1 threshold, in the neutral themes (482 to
 * 2,741 pixels) and in branded comfortable vertical (2 pixels). Both columns start on whole pixels.
 * A scratch capture made while each side drew in a 260px frame traced them to the page position, not
 * the renderer: React Fuse in both columns differed from itself by the same count as the React
 * against Effect row, Effect in both columns did the same, and React against Effect in the same
 * column was 0 at both positions. The neutral differences were 1-level steps on every other pixel row
 * of the disabled row's hatch gradient. WebKit was 0 in every pairing. Layer 1 recorded the same
 * Chromium behavior for the artwork case.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: (["vertical", "horizontal"] as const).map((orientation) =>
    columnsCase({
      name: `selection-item-${orientation}`,
      draw: (react, effect, theme) => {
        const oracle = renderSelectionItemsOracle({ orientation }, theme);
        react.append(oracle.host);
        const fixture = mountSelectionItems({ orientation }, effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="checkbox-item"]',
      check: (sheet) => {
        for (const row of document.querySelectorAll('[data-slot="checkbox-item"]')) {
          expect(getComputedStyle(row).display, `${sheet}: the selection shell's grid`).toBe("grid");
        }
      },
    })
  ),
};
