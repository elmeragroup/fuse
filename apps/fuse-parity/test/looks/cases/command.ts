import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountCommand } from "../../fixtures/effect/command";
import type { CommandFixtureOptions } from "../../fixtures/effect/command";
import { renderCommandOracle } from "../../fixtures/react/command";
import { columnsCase, pageCase, settled, shootWithFrame } from "../looks-case";
import type { LooksModule, SheetName } from "../looks-case";

/**
 * Holds every palette on the page to the recipe: the input's field box lays out as `flex`, and the
 * list scrolls, where a sheet that misses the recipe's classes leaves a block that overflows.
 */
const checkPalette = (sheet: SheetName): void => {
  for (const group of document.querySelectorAll('[data-slot="command-input"]'))
    expect(getComputedStyle(group).display, `${sheet}: the field box's display`).toBe("flex");
  for (const list of document.querySelectorAll('[data-slot="command-list"]'))
    expect(getComputedStyle(list).overflowY, `${sheet}: the list's overflow`).toBe("auto");
};

/** A palette in two columns, its first row highlighted. */
const inColumns = (name: string, options: CommandFixtureOptions) =>
  columnsCase({
    name,
    draw: (react, effect, theme) => {
      const oracle = renderCommandOracle(options, theme);
      react.append(oracle.host);
      const adapter = mountCommand(options, effect);
      return async () => {
        oracle.unmount();
        await adapter.stop();
      };
    },
    ready: '[role="option"][data-highlighted]',
    check: checkPalette,
  });

/**
 * The palette inline with its page trigger, a shortcut and the footer's hints; the virtual list's
 * first window; and the palette in its dialog, opened from its trigger, with the scrim and the
 * popup's place in the frame.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    inColumns("command-inline", { palette: "inline" }),
    inColumns("command-virtual", { palette: "virtual" }),
    pageCase({
      name: "command-dialog",
      oracle: (theme) => renderCommandOracle({ palette: "dialog" }, theme),
      effect: () => mountCommand({ palette: "dialog" }),
      shoot: async (name, side) => {
        await userEvent.click(page.getByRole("button", { name: "Open palette" }));
        await expect.element(page.getByRole("dialog")).toBeInTheDocument();
        await expect
          .element(page.getByRole("option", { name: "Customers" }))
          .toHaveAttribute("data-highlighted");
        await settled();
        checkPalette("standalone");
        return shootWithFrame('[role="dialog"]', name, side);
      },
    }),
  ],
};
