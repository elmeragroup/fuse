import { expect } from "vitest";

import { mountCheckboxCards } from "../../fixtures/effect/checkbox-card";
import { renderCheckboxCardsOracle } from "../../fixtures/react/checkbox-card";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * CheckboxCards in a group: a checked tagged card with a link, a muted card and a disabled one. Each
 * card's checkbox is held to its 24px glyph square, so a sheet that misses the card's classes
 * cannot pass.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "checkbox-card",
      draw: (react, effect, theme) => {
        const oracle = renderCheckboxCardsOracle(theme);
        react.append(oracle.host);
        const fixture = mountCheckboxCards(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="card"]',
      subject: '[data-slot="checkbox-group"]',
      check: (sheet) => {
        for (const box of document.querySelectorAll('[data-slot="card-content"] [role="checkbox"]')) {
          expect(box.getBoundingClientRect().width, `${sheet}: the card checkbox's size`).toBe(24);
        }
      },
    }),
  ],
};
