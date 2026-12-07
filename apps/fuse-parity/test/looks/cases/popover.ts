import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { mountPopover } from "../../fixtures/effect/anchored-popups";
import { renderPopoverOracle } from "../../fixtures/react/anchored-popups";
import { pageCase, settled } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Opens the popover fixture drawn on the page from its trigger, holds its popup to the recipe's
 * 288px width, so an unstyled popup cannot pass, and shoots the popup and the whole frame.
 */
async function openPopover(name: string, side: "react" | "effect") {
  await userEvent.click(page.getByRole("button", { name: "Details" }));
  await expect.element(page.getByRole("dialog", { name: "Dimensions" })).toBeInTheDocument();
  await settled();
  const popup = document.querySelector('[data-slot="popover-content"]');
  if (popup === null) throw new Error("Expected the popup");
  expect(popup.getBoundingClientRect().width, `${side}: the popover recipe's width`).toBe(288);
  return {
    popup: await commands.shoot('[data-slot="popover-content"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

/**
 * The popover with its arrow, opened from its trigger, popup and frame. The frame holds the trigger,
 * so the popup's place against it and the arrow's are compared too.
 */
export const looks: LooksModule = {
  order: 80,
  cases: [
    pageCase({
      name: "popover",
      oracle: (theme) => renderPopoverOracle({ showArrow: true }, theme),
      effect: () => mountPopover({ showArrow: true }),
      shoot: async (name, side) => {
        const { popup, frame } = await openPopover(name, side);
        return [
          ["", popup],
          ["-frame", frame],
        ];
      },
    }),
  ],
};
