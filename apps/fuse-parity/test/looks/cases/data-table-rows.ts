import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { mountDataTableRows } from "../../fixtures/effect/data-table-rows";
import type { DataTableRowsFixtureOptions } from "../../fixtures/effect/data-table-rows";
import { renderDataTableRowsOracle } from "../../fixtures/react/data-table-rows";
import { columnsCase, pageCase, settled } from "../looks-case";
import type { ColumnsCase, LooksModule, PageCase, SheetName, Side } from "../looks-case";
import { expectEach } from "./data-table";

/**
 * One of slice two's DataTable demos side by side.
 *
 * @param demo - The demo.
 * @param ready - The slot that shows once each side has drawn.
 * @param check - Holds both sides to a property the recipe sets.
 * @returns The case.
 */
const rowsCase = (
  demo: DataTableRowsFixtureOptions["demo"],
  ready: string,
  check: (sheet: SheetName) => void
): ColumnsCase =>
  columnsCase({
    name: `data-table-${demo}`,
    draw: (react, effect, theme) => {
      const oracle = renderDataTableRowsOracle({ demo }, theme);
      react.append(oracle.host);
      const fixture = mountDataTableRows({ demo }, effect);
      return async () => {
        oracle.unmount();
        await fixture.stop();
      };
    },
    ready,
    check,
  });

/**
 * One of slice two's DataTable demos drawn on the page, interacted with, and shot.
 *
 * @param demo - The demo.
 * @param name - The row's name.
 * @param shoot - Interacts with the side, holds it to the recipe, and returns the selector to shoot.
 * @returns The case.
 */
const interactedCase = (
  demo: DataTableRowsFixtureOptions["demo"],
  name: string,
  shoot: (side: Side) => Promise<string>
): PageCase =>
  pageCase({
    name,
    oracle: (theme) => renderDataTableRowsOracle({ demo }, theme),
    effect: () => mountDataTableRows({ demo }),
    shoot: async (shotName, side) => {
      const subject = await shoot(side);
      await settled();
      return [["", await commands.shoot(subject, `looks/shots/${shotName}-${side}.png`)]];
    },
  });

/** Opens the menu a button names and waits for one of its items. */
const openMenu = async (trigger: string, role: "menuitem" | "menuitemcheckbox", item: string) => {
  await userEvent.click(page.getByRole("button", { name: trigger, exact: true }));
  await expect.element(page.getByRole(role, { name: item, exact: true })).toBeVisible();
};

/** The open menu's popup, React Fuse's and the kit's. */
const POPUP = '[data-slot="dropdown-menu-content"]';

/**
 * The DataTable's Row selection, Column visibility, Row press, Row actions, Cell overrides and
 * Plain parts demos. Each case first holds both sides to a property its recipe sets, so an unstyled
 * pair cannot pass.
 */
export const looks: LooksModule = {
  order: 1001,
  cases: [
    rowsCase("row-selection", '[data-slot="data-table-select-row"]', (sheet) =>
      expectEach(sheet, '[data-slot="data-table-select-all"]', "width", "16px", "the checkbox's box")
    ),
    rowsCase("column-visibility", '[data-slot="data-table-column-toggle"]', (sheet) =>
      expectEach(
        sheet,
        '[data-slot="data-table-column-toggle"]',
        "display",
        "flex",
        "the toggle's button, blockified in its flex row"
      )
    ),
    rowsCase("row-press", '[data-slot="data-table-row"]', (sheet) =>
      expectEach(sheet, '[data-slot="data-table-row"]', "cursor", "pointer", "the pressable row")
    ),
    rowsCase("row-actions", '[data-slot="data-table-row-actions"]', (sheet) =>
      expectEach(
        sheet,
        'td:has([data-slot="data-table-row-actions"]) > div',
        "display",
        "flex",
        "the actions cell"
      )
    ),
    rowsCase("cell-overrides", '[data-slot="data-table-number"]', (sheet) =>
      expectEach(
        sheet,
        '[data-slot="data-table-number"]',
        "font-variant-numeric",
        "tabular-nums",
        "the number cell"
      )
    ),
    rowsCase("plain-parts", '[data-slot="data-table-currency"]', (sheet) =>
      expectEach(
        sheet,
        '[data-slot="data-table-currency"]',
        "font-variant-numeric",
        "tabular-nums",
        "the currency cell"
      )
    ),
    interactedCase("row-selection", "data-table-row-selection-selected", async (side) => {
      await userEvent.click(page.getByRole("checkbox", { name: "Select Aurora Bakeri", exact: true }));
      await expect.element(page.getByText("1 selected.", { exact: true })).toBeVisible();
      const all = page.getByRole("checkbox", { name: "Select all rows on this page" }).element();
      expect(all.getAttribute("aria-checked"), `${side}: select-all is mixed`).toBe("mixed");
      const row = document.querySelector('[data-slot="data-table-row"][data-state="selected"]');
      if (row === null) throw new Error("Expected the selected row");
      expect(getComputedStyle(row).backgroundColor, `${side}: the selected row's fill`).not.toBe(
        "rgba(0, 0, 0, 0)"
      );
      return '[data-slot="table-container"]';
    }),
    interactedCase("column-visibility", "data-table-column-toggle-menu", async (side) => {
      await openMenu("Columns", "menuitemcheckbox", "Amount");
      const items = [...document.querySelectorAll(`${POPUP} [role="menuitemcheckbox"]`)];
      expect(
        items.map((item) => [item.textContent, item.getAttribute("aria-checked")]),
        `${side}: the hideable columns, each shown`
      ).toEqual([
        ["Customer", "true"],
        ["Amount", "true"],
      ]);
      return POPUP;
    }),
    interactedCase("row-actions", "data-table-row-actions-menu", async (side) => {
      await openMenu("Actions for Wireless Headphones", "menuitem", "Archive");
      // The kit keeps each row's closed menu in the page, so the open one is marked for the shot.
      const menu = page.getByRole("menu", { name: "Actions for Wireless Headphones" }).element();
      menu.setAttribute("data-looks-subject", "");
      const archive = menu.querySelector('[data-variant="destructive"]');
      const edit = menu.querySelector('[role="menuitem"]');
      if (archive === null || edit === null) throw new Error("Expected the menu's items");
      expect(getComputedStyle(archive).color, `${side}: the destructive item's color`).not.toBe(
        getComputedStyle(edit).color
      );
      expect(
        page.getByRole("menuitem", { name: "Restock" }).element().getAttribute("aria-disabled"),
        `${side}: Restock is disabled while in stock`
      ).toBe("true");
      return "[data-looks-subject]";
    }),
  ],
};
