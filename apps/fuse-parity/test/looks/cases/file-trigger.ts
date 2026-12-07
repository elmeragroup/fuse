import { expect } from "vitest";

import { mountFileTrigger } from "../../fixtures/effect/file-upload";
import { renderFileTriggerOracle } from "../../fixtures/react/file-upload";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * The outline FileTrigger with its leading paperclip, and with `capture`, its camera. Zero differing
 * pixels proves the renderers match, not that either is styled, so each case first holds both
 * buttons to the leading-icon Button's padding: a sheet that misses the recipe's classes leaves both
 * sides equal.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [false, true].map((capture) =>
    columnsCase({
      name: capture ? "file-trigger-camera" : "file-trigger",
      draw: (react, effect, theme) => {
        const oracle = renderFileTriggerOracle({ disabled: false, capture }, theme);
        react.append(oracle.host);
        const adapter = mountFileTrigger({ disabled: false, capture }, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="file-trigger"]',
      check: (sheet) => {
        for (const button of document.querySelectorAll('[data-slot="file-trigger"]')) {
          const style = getComputedStyle(button);
          expect(
            Number.parseFloat(style.paddingLeft),
            `${sheet}: the leading icon's tighter padding`
          ).toBeLessThan(Number.parseFloat(style.paddingRight));
        }
      },
    })
  ),
};
