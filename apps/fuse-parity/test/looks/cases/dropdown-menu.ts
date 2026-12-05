import { expect, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { mountDropdownMenu } from "../../fixtures/effect/menus";
import { renderDropdownMenuOracle } from "../../fixtures/react/menus";
import { pageCase, settled } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Opens the dropdown menu fixture drawn on the page, with a press on its trigger, or from the
 * keyboard on into its submenu, holds its popup to the recipe's 128px minimum width and the bottom
 * side, so an unstyled or flipped popup cannot pass, and shoots the popup and the whole frame.
 */
async function openMenu(name: string, side: "react" | "effect", into: "menu" | "submenu") {
  const trigger = page.getByRole("button", { name: "Open" });
  if (into === "menu") await userEvent.click(trigger);
  else {
    await expect.element(trigger).toBeInTheDocument();
    const element = trigger.element();
    if (!(element instanceof HTMLElement)) throw new Error("Expected the trigger");
    element.focus();
    // The focused item is read from the page: the frame's modal menu hides the page around it.
    const focusedItem = () =>
      document.activeElement?.getAttribute("role") === "menuitem" ? document.activeElement.textContent : null;
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => {
      expect(focusedItem()).toBe("Profile⌘P");
    });
    await userEvent.keyboard("{End}{ArrowRight}");
    await vi.waitFor(() => {
      expect(focusedItem()).toBe("Team");
    });
  }
  await settled();
  const popup = document.querySelector('[data-slot="dropdown-menu-content"]');
  if (popup === null) throw new Error("Expected the popup");
  expect(getComputedStyle(popup).minWidth, `${side}: the menu recipe's minimum width`).toBe("128px");
  expect(popup.getAttribute("data-side"), `${side}: the menu's side`).toBe("bottom");
  return {
    popup: await commands.shoot('[data-slot="dropdown-menu-content"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

/**
 * The dropdown menu, opened with a press and opened from the keyboard on into its submenu, popup and
 * frame. The frame holds the trigger and the submenu, so their places are compared too.
 */
export const looks: LooksModule = {
  order: 110,
  cases: (["menu", "submenu"] as const).map((into) =>
    pageCase({
      name: into === "menu" ? "dropdown-menu" : "dropdown-menu-submenu",
      oracle: (theme) => renderDropdownMenuOracle(theme),
      effect: () => mountDropdownMenu(),
      shoot: async (name, side) => {
        const { popup, frame } = await openMenu(name, side, into);
        return [
          ["", popup],
          ["-frame", frame],
        ];
      },
    })
  ),
};
