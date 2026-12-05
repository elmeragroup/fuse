import { expect } from "vitest";

import { mountAlerts } from "../../fixtures/effect/alert";
import { renderAlertsOracle } from "../../fixtures/react/alert";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * A frame of whole pixels for one side, taller than the alerts at either density, so the second
 * column starts on a whole pixel whatever fractional height the first side draws.
 *
 * @param column - The side's column.
 * @returns The frame, in the column.
 */
function frame(column: HTMLElement): HTMLElement {
  const element = document.createElement("div");
  element.setAttribute("data-looks-frame", "");
  element.style.height = "440px";
  column.append(element);
  return element;
}

/**
 * A warning Alert with a description and an action, then a title-only Alert in each other status.
 * Each alert is first held to the outline Item row's 1px border and its 20px icon, so a sheet that
 * misses the recipes cannot pass.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "alert-statuses",
      draw: (react, effect, theme) => {
        const oracle = renderAlertsOracle(theme);
        frame(react).append(oracle.host);
        const fixture = mountAlerts(frame(effect));
        return async () => {
          oracle.unmount();
          await fixture.stop();
        };
      },
      ready: '[data-slot="item-actions"]',
      subject: "[data-looks-frame]",
      check: (sheet) => {
        for (const alert of document.querySelectorAll("[data-alert]")) {
          expect(getComputedStyle(alert).borderTopWidth, `${sheet}: the outline row's border`).toBe("1px");
        }
        for (const icon of document.querySelectorAll('[data-slot="alert-icon"]')) {
          expect(getComputedStyle(icon).width, `${sheet}: the alert icon's size`).toBe("20px");
        }
      },
    }),
  ],
};
