import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { mountConfirmButton } from "../../fixtures/effect/confirm-button";
import { renderConfirmButtonOracle } from "../../fixtures/react/confirm-button";
import { pageCase, settled } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * A destructive ConfirmButton armed by a press, in its armed fill. Each side is drawn and armed
 * alone, since a press on the other side's button would move focus and disarm the first. The
 * armed fill is held against the resting one first, so a sheet that misses the recipe cannot pass.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    pageCase({
      name: "confirm-button-armed",
      oracle: (theme) => renderConfirmButtonOracle(theme),
      effect: () => mountConfirmButton(),
      shoot: async (name, side) => {
        const button = page.getByRole("button", { name: "Delete", exact: true });
        await expect.element(button).toBeInTheDocument();
        const element = button.element();
        const rest = getComputedStyle(element).backgroundColor;
        await userEvent.click(button);
        await expect
          .element(page.getByRole("button", { name: "Confirm delete" }))
          .toHaveAttribute("data-armed", "true");
        await settled();
        expect(getComputedStyle(element).backgroundColor, `${side}: the armed fill`).not.toBe(rest);
        return [["", await commands.shoot('[data-slot="button"]', `looks/shots/${name}-${side}.png`)]];
      },
    }),
  ],
};
