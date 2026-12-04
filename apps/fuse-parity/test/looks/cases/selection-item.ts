import { expect } from "vitest";

import { mountSelectionItems } from "../../fixtures/effect/selection-item";
import { renderSelectionItemsOracle } from "../../fixtures/react/selection-item";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * A frame of whole pixels for one side, taller than the rows in either orientation and density.
 *
 * @param column - The side's column.
 * @returns The frame, in the column.
 */
function frame(column: HTMLElement): HTMLElement {
  const element = document.createElement("div");
  element.setAttribute("data-looks-frame", "");
  element.style.height = "260px";
  column.append(element);
  return element;
}

/**
 * CheckboxItem rows, stacked and in a line: a checked row with a description, a price and a
 * SubSection, a disabled row, and a row with its control at the end. Each row is held to the shell's
 * grid, so a sheet that misses the shell's classes cannot pass. The columns stack, and `leading-snug`
 * gives the rows a fractional height, which would start the second column on a fraction of a pixel and
 * shift its rounding, so each side draws in a frame of whole pixels taller than either orientation.
 *
 * Chromium still shows exact-only differences here, 0 at the 0.1 threshold, and they come from the
 * page position, not the renderer. In the neutral themes they are 1-level steps on every other pixel
 * row of the disabled row's hatch gradient (1,963 to 2,776 pixels); in branded comfortable vertical
 * they are 12 antialiased pixels at the last row's two top corners. A scratch capture drew every
 * pairing of renderers into the two columns, standalone sheet: React Fuse in both columns differs
 * from itself by the same count as the React against Effect row (2,137 neutral dense vertical, 2,776
 * horizontal, 12 branded comfortable vertical), Effect in both columns does the same, and React
 * against Effect in the same column is 0 at both positions. WebKit is 0 in every pairing. Layer 1
 * recorded the same Chromium behavior for the artwork case.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: (["vertical", "horizontal"] as const).map((orientation) =>
    columnsCase({
      name: `selection-item-${orientation}`,
      draw: (react, effect, theme) => {
        const oracle = renderSelectionItemsOracle({ orientation }, theme);
        frame(react).append(oracle.host);
        const fixture = mountSelectionItems({ orientation }, frame(effect));
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="checkbox-item"]',
      subject: "[data-looks-frame]",
      check: (sheet) => {
        for (const row of document.querySelectorAll('[data-slot="checkbox-item"]')) {
          expect(getComputedStyle(row).display, `${sheet}: the selection shell's grid`).toBe("grid");
        }
      },
    })
  ),
};
