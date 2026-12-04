import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { mountPopoverInfoButton } from "../../fixtures/effect/anchored-popups";
import { renderPopoverInfoButtonOracle } from "../../fixtures/react/anchored-popups";
import { pageCase, settled } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Opens the PopoverInfoButton fixture drawn on the page from its trigger, holds its popup to the
 * recipe's `max-w-md` cap and the right side, so an unstyled or flipped popup cannot pass, and
 * shoots the popup and the whole frame.
 */
async function openInfo(name: string, side: "react" | "effect") {
  await userEvent.click(page.getByRole("button", { name: "More information" }));
  await expect.element(page.getByRole("dialog", { name: "More information" })).toBeInTheDocument();
  await settled();
  const popup = document.querySelector('[data-slot="popover-content"]');
  if (popup === null) throw new Error("Expected the popup");
  expect(getComputedStyle(popup).maxWidth, `${side}: the info recipe's width cap`).toBe("448px");
  expect(popup.getAttribute("data-side"), `${side}: the popup's side`).toBe("right");
  return {
    popup: await commands.shoot('[data-slot="popover-content"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

/**
 * The PopoverInfoButton, opened from its trigger to its right, popup and frame. The frame holds the
 * trigger, so the popup's and the arrow's places against it are compared too.
 */
export const looks: LooksModule = {
  order: 90,
  cases: [
    pageCase({
      name: "popover-info-button",
      oracle: (theme) => renderPopoverInfoButtonOracle(theme),
      effect: () => mountPopoverInfoButton(),
      shoot: async (name, side) => {
        const { popup, frame } = await openInfo(name, side);
        return [
          ["", popup],
          ["-frame", frame],
        ];
      },
    }),
  ],
};
