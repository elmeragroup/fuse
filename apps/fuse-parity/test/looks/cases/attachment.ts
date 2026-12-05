import { expect } from "vitest";

import { mountAttachment, ATTACHMENT_DEFAULTS } from "../../fixtures/effect/attachment";
import type { AttachmentFixtureOptions } from "../../fixtures/effect/attachment";
import { renderAttachmentOracle } from "../../fixtures/react/attachment";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const STATES: ReadonlyArray<readonly [string, AttachmentFixtureOptions]> = [
  ["row", ATTACHMENT_DEFAULTS],
  ["error-tile", { state: "error", orientation: "vertical" }],
];

/**
 * A group of two settled attachment rows, and of two failed tiles. Zero differing pixels proves the renderers match, not that either is styled, so each case
 * first holds both sides to the recipe: each attachment lays its parts out as a `flex` box, which a sheet that misses the recipe leaves as a block box.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `attachment-${state}`,
      draw: (react, effect, theme) => {
        const oracle = renderAttachmentOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountAttachment(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="attachment"]',
      check: (sheet) => {
        for (const attachment of document.querySelectorAll('[data-slot="attachment"]'))
          expect(getComputedStyle(attachment).display, `${sheet}: the attachment recipe`).toBe("flex");
      },
    })
  ),
};
