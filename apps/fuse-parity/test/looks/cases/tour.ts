import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { mountTour } from "../../fixtures/effect/tour";
import { renderTourOracle } from "../../fixtures/react/tour";
import { pageCase, settled } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Starts the tour fixture drawn on the page, holds its popup to the recipe's 320px width, so an
 * unstyled popup cannot pass, and shoots the popup and the whole frame.
 */
async function openTour(name: string, side: "react" | "effect") {
  await userEvent.click(page.getByRole("button", { name: "Start tour" }));
  await expect.element(page.getByRole("dialog", { name: "Usage" })).toBeVisible();
  await settled();
  const popup = document.querySelector('[data-slot="tour-popup"]');
  if (popup === null) throw new Error("Expected the popup");
  expect(popup.getBoundingClientRect().width, `${side}: the tour recipe's width`).toBe(320);
  return {
    popup: await commands.shoot('[data-slot="tour-popup"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

/**
 * The tour open on its first step, popup and frame. The frame holds the usage card the step points
 * at, so the popup's place against it is compared too.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    pageCase({
      name: "tour",
      oracle: (theme) => renderTourOracle(theme),
      effect: () => mountTour(),
      shoot: async (name, side) => {
        const { popup, frame } = await openTour(name, side);
        return [
          ["", popup],
          ["-frame", frame],
        ];
      },
    }),
  ],
};
