import { expect } from "vitest";

import { mountFrame, FRAME_DEFAULTS } from "../../fixtures/effect/frame";
import type { FrameFixtureOptions } from "../../fixtures/effect/frame";
import { renderFrameOracle } from "../../fixtures/react/frame";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const STATES: ReadonlyArray<readonly [string, FrameFixtureOptions]> = [
  ["gutter", FRAME_DEFAULTS],
  ["flush", { layout: "flush" }],
];

/**
 * The Frame in its gutter and flush layouts, with a text panel and a panel holding only a table. Zero differing pixels proves the renderers match, not that either is styled, so each case
 * first holds both sides to the recipe: the text panel pads and the panel holding only a table does not, where a sheet that misses the frame classes pads neither.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `frame-${state}`,
      draw: (react, effect, theme) => {
        const oracle = renderFrameOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountFrame(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="frame-panel"]',
      check: (sheet) => {
        for (const panel of document.querySelectorAll('[data-slot="frame-panel"]')) {
          const sole = panel.getAttribute("data-sole-table") === "true";
          const padding = getComputedStyle(panel).paddingTop;
          expect(padding === "0px", `${sheet}: a panel pads unless it holds only a table`).toBe(sole);
        }
      },
    })
  ),
};
