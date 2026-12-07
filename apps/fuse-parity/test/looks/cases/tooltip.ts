import { expect, vi } from "vitest";
import { commands, page } from "vitest/browser";

import { mountTooltip } from "../../fixtures/effect/anchored-popups";
import { renderTooltipOracle } from "../../fixtures/react/anchored-popups";
import { pageCase, settled } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Waits for the tooltip fixture drawn on the page, open from the start, holds its popup to the
 * recipe's inline-flex box and its top side, so an unstyled or flipped popup cannot pass, and shoots
 * the popup and the whole frame.
 */
async function shootTooltip(name: string, side: "react" | "effect") {
  await vi.waitFor(() => {
    expect(page.getByRole("tooltip", { name: "Add to library" }).element().checkVisibility()).toBe(true);
  });
  await settled();
  const popup = document.querySelector('[data-slot="tooltip-content"]');
  if (popup === null) throw new Error("Expected the popup");
  expect(getComputedStyle(popup).display, `${side}: the tooltip recipe's box`).toBe("inline-flex");
  expect(popup.getAttribute("data-side"), `${side}: the tooltip's side`).toBe("top");
  return {
    popup: await commands.shoot('[data-slot="tooltip-content"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

/** The tooltip with its arrow, open from the start on its top side, popup and frame. */
export const looks: LooksModule = {
  order: 100,
  cases: [
    pageCase({
      name: "tooltip",
      oracle: (theme) => renderTooltipOracle(theme),
      effect: () => mountTooltip(),
      shoot: async (name, side) => {
        const { popup, frame } = await shootTooltip(name, side);
        return [
          ["", popup],
          ["-frame", frame],
        ];
      },
    }),
  ],
};
