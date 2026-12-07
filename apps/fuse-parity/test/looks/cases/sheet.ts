import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { mountSheet } from "../../fixtures/effect/sheet";
import { renderSheetOracle } from "../../fixtures/react/sheet";
import { pageCase, settled } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Opens the sheet fixture drawn on the page from its trigger, holds its panel to the recipe's
 * bottom edge, pinned and full width, so an unstyled panel cannot pass, and shoots the panel and
 * the whole frame.
 */
async function openSheet(name: string, side: "react" | "effect") {
  await userEvent.click(page.getByRole("button", { name: "Open details" }));
  await expect.element(page.getByRole("dialog")).toBeInTheDocument();
  await settled();
  const panel = page.getByRole("dialog").element();
  const box = panel.getBoundingClientRect();
  expect(panel.getAttribute("data-side"), `${name} ${side}`).toBe("bottom");
  expect([box.left, box.right, box.bottom], `${name} ${side}`).toEqual([
    0,
    document.documentElement.clientWidth,
    window.innerHeight,
  ]);
  return {
    panel: await commands.shoot('[role="dialog"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

const OPTIONS = { side: "bottom", locale: "en-US" } as const;

/**
 * The sheet on the bottom edge, opened from its trigger, panel and frame. The frame holds the scrim
 * above the panel, so the scrim and the panel's place are compared too.
 */
export const looks: LooksModule = {
  order: 70,
  cases: [
    pageCase({
      name: "sheet",
      oracle: (theme) => renderSheetOracle(OPTIONS, theme),
      effect: () => mountSheet(OPTIONS),
      shoot: async (name, side) => {
        const { panel, frame } = await openSheet(name, side);
        return [
          ["", panel],
          ["-frame", frame],
        ];
      },
    }),
  ],
};
