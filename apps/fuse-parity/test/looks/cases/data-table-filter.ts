import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { mountDataTableFilter } from "../../fixtures/effect/data-table-filter";
import { renderDataTableFilterOracle } from "../../fixtures/react/data-table-filter";
import { columnsCase, pageCase, settled } from "../looks-case";
import type { LooksModule } from "../looks-case";
import { expectEach } from "./data-table";

/**
 * Stops the chip strip's edge fade for the shots. It is a scroll-driven animation, whose `finished`
 * never settles while nothing scrolls, so the case could not settle with it running. The strip
 * fades nothing at rest, since no chip hides past an end.
 *
 * @returns What removes the rule.
 */
function stopStripFade(): () => void {
  const style = document.createElement("style");
  style.textContent = '[data-slot="data-table-filter-chips"] { animation: none !important; }';
  document.head.append(style);
  return () => {
    style.remove();
  };
}

/** The add menu's toggle row. */
const TOGGLE_ROW = '[data-slot="data-table-filter-field"][data-toggle]';

/**
 * The DataTableFilter's Toggle demo, narrowed to its "My orders" toggle. Both sides are first held
 * to the chip's solid hairline, so an unstyled pair cannot pass. The second case opens the add menu
 * and shoots its toggle row, with its count and switch. React Fuse's popup is a dialog around a
 * search field and the menu, where the adapter's is the menu alone, so the row is what the two
 * popups share.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "data-table-filter-toggle",
      draw: (react, effect, theme) => {
        const restart = stopStripFade();
        const oracle = renderDataTableFilterOracle(theme);
        react.append(oracle.host);
        const fixture = mountDataTableFilter(effect);
        return async () => {
          oracle.unmount();
          await fixture.stop();
          restart();
        };
      },
      ready: '[data-slot="data-table-filter-chip"]',
      check: (sheet) =>
        expectEach(
          sheet,
          '[data-slot="data-table-filter-chip"]',
          "border-top-style",
          "solid",
          "the chip's border"
        ),
    }),
    pageCase({
      name: "data-table-filter-toggle-menu",
      setup: stopStripFade,
      oracle: (theme) => renderDataTableFilterOracle(theme),
      effect: () => mountDataTableFilter(),
      shoot: async (name, side) => {
        await userEvent.click(page.getByRole("button", { name: "Filter", exact: true }));
        await expect.element(page.getByRole("menuitemcheckbox", { name: "My orders" })).toBeVisible();
        await settled();
        const row = document.querySelector(TOGGLE_ROW);
        const toggle = row?.querySelector('[data-slot="data-table-filter-toggle-switch"]');
        if (row === null || toggle === null || toggle === undefined)
          throw new Error("Expected the toggle row");
        expect(row.textContent, `${side}: the row's name and count`).toBe("My orders4");
        expect(toggle.hasAttribute("data-checked"), `${side}: the switch is on`).toBe(true);
        expect(getComputedStyle(toggle).borderRadius, `${side}: the switch's round track`).not.toBe("0px");
        return [["", await commands.shoot(TOGGLE_ROW, `looks/shots/${name}-${side}.png`)]];
      },
    }),
  ],
};
