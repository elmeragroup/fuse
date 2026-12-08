import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { mountDataTableFilter } from "../../fixtures/effect/data-table-filter";
import type { Demo } from "../../fixtures/effect/data-table-filter";
import { renderDataTableFilterOracle } from "../../fixtures/react/data-table-filter";
import { columnsCase, pageCase, settled } from "../looks-case";
import type { LooksCase, LooksModule, Shot, Side } from "../looks-case";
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

/** The add menu's popup, a value submenu's popup and the value popover's popup. */
const MENU = '[data-slot="data-table-filter-content"]';
const SUBMENU = '[data-slot="data-table-filter-options-menu"]';
const POPOVER = '[data-slot="data-table-filter-value-content"]';

/** The element `selector` matches, which the shot needs. */
const element = (selector: string, side: Side): Element => {
  const found = document.querySelector(selector);
  if (found === null) throw new Error(`${side}: expected ${selector}`);
  return found;
};

/** Holds a popup to the shell's recipe, so an unstyled popup cannot pass: its corner is rounded. */
const expectShell = (selector: string, side: Side) => {
  expect(
    getComputedStyle(element(selector, side)).borderTopLeftRadius,
    `${side}: ${selector}'s corner`
  ).not.toBe("0px");
};

/** Opens the add menu from its Trigger and waits for its search. */
const openMenu = async () => {
  await userEvent.click(page.getByRole("button", { name: "Filter", exact: true }));
  await expect.element(page.getByRole("searchbox", { name: "Search fields" })).toHaveFocus();
};

/**
 * Opens a field's row in the add menu, and waits for its value submenu, a dialog named by the
 * field, or its editor in place, a group named by the field.
 */
const openField = async (label: string) => {
  await openMenu();
  await userEvent.click(page.getByRole("menuitem", { name: label, exact: true }));
  await expect
    .poll(
      () =>
        page.getByRole("dialog", { name: label, exact: true }).elements().length +
        page.getByRole("group", { name: label, exact: true }).elements().length
    )
    .toBeGreaterThan(0);
};

/**
 * Opens a field's value submenu from the keyboard, as React Fuse's suites open it: typed into the
 * search, which highlights the row, then ArrowRight. A submenu a press opens is one hovering opens
 * too, which the parked pointer would close before the shot.
 */
const openSubmenu = async (label: string) => {
  await openMenu();
  await userEvent.keyboard(label.slice(0, 3));
  await expect
    .element(page.getByRole("menuitem", { name: label, exact: true }))
    .toHaveAttribute("data-highlighted");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("searchbox", { name: `Search ${label}`, exact: true })).toHaveFocus();
};

/** Shoots `selector` once the page has settled, after `check`. */
const shoot = async (
  selector: string,
  name: string,
  side: Side,
  check: () => void
): Promise<ReadonlyArray<Shot>> => {
  await settled();
  check();
  return [["", await commands.shoot(selector, `looks/shots/${name}-${side}.png`)]];
};

/**
 * A case that opens an overlay of a demo and shoots it.
 *
 * @param name - The row's name.
 * @param demo - The demo.
 * @param open - Opens the overlay.
 * @param selector - The popup to shoot.
 * @param check - Holds the side to a recipe property before the shot.
 * @returns The case.
 */
const overlayCase = (
  name: string,
  demo: Demo,
  open: () => Promise<void>,
  selector: string,
  check: (side: Side) => void = (side) => {
    expectShell(selector, side);
  }
): LooksCase =>
  pageCase({
    name,
    setup: stopStripFade,
    oracle: (theme) => renderDataTableFilterOracle(demo, theme),
    effect: () => mountDataTableFilter(demo),
    shoot: async (shotName, side) => {
      await open();
      return shoot(selector, shotName, side, () => {
        check(side);
      });
    },
  });

/** A demo's resting bar, in two columns, held first to the chip's or Trigger's border. */
const barCase = (name: string, demo: Demo, ready: string, selector: string): LooksCase =>
  columnsCase({
    name,
    draw: (react, effect, theme) => {
      const restart = stopStripFade();
      const oracle = renderDataTableFilterOracle(demo, theme);
      react.append(oracle.host);
      const fixture = mountDataTableFilter(demo, effect);
      return async () => {
        oracle.unmount();
        await fixture.stop();
        restart();
      };
    },
    ready,
    check: (sheet) => {
      expectEach(sheet, selector, "border-top-style", "solid", "the bar's hairline");
    },
  });

const CHIP = '[data-slot="data-table-filter-chip"]';
const TRIGGER = '[data-slot="data-table-filter-trigger"]';

/**
 * The DataTableFilter docs demos: each resting bar with its chips, then the overlays the demos
 * open. Every case is first held to a recipe property, so an unstyled pair cannot pass. React
 * Fuse's add menu popup is itself the dialog, where Effect UI's holds the dialog inside it, so the
 * shots take the popup, which both draw the same.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    barCase("data-table-filter-default", "default", TRIGGER, TRIGGER),
    barCase("data-table-filter-toggle", "toggle", CHIP, CHIP),
    barCase("data-table-filter-composed-bar", "composed", CHIP, CHIP),
    barCase("data-table-filter-3000-options", "high", CHIP, CHIP),
    overlayCase("data-table-filter-add-menu", "default", openMenu, MENU),
    overlayCase("data-table-filter-value-submenu", "default", () => openSubmenu("Status"), SUBMENU),
    overlayCase("data-table-filter-text-editor", "default", () => openField("Customer"), MENU),
    overlayCase(
      "data-table-filter-number-editor",
      "default",
      () => openField("Amount"),
      MENU,
      (side) => {
        expectShell(MENU, side);
        expect(element('[data-slot="slider-thumb"]', side), `${side}: the slider's thumb`).toBeTruthy();
      }
    ),
    overlayCase("data-table-filter-date-editor", "default", () => openField("Created"), MENU),
    overlayCase("data-table-filter-toggle-menu", "toggle", openMenu, MENU, (side) => {
      expectShell(MENU, side);
      expect(
        element('[data-slot="data-table-filter-toggle-switch"]', side).hasAttribute("data-checked"),
        `${side}: the switch is on`
      ).toBe(true);
    }),
    overlayCase(
      "data-table-filter-option-editor",
      "composed",
      () => userEvent.click(page.getByRole("button", { name: "Paid", exact: true })),
      POPOVER
    ),
    overlayCase("data-table-filter-server-facets", "server", () => openSubmenu("Status"), SUBMENU),
    overlayCase(
      "data-table-filter-3000-options-list",
      "high",
      () => openSubmenu("Product"),
      SUBMENU,
      (side) => {
        expectShell(SUBMENU, side);
        expect(element(`${SUBMENU} [data-slot="data-table-filter-narrow"]`, side).textContent, side).toBe(
          "Type to narrow the list"
        );
      }
    ),
    overlayCase(
      "data-table-filter-quick-search",
      "high",
      async () => {
        await openMenu();
        await userEvent.keyboard("oak shelf");
        await expect.element(page.getByRole("group", { name: "Values" })).toBeVisible();
      },
      MENU
    ),
    overlayCase(
      "data-table-filter-values-footer",
      "footer",
      () => openSubmenu("Status"),
      SUBMENU,
      (side) => {
        expectShell(SUBMENU, side);
        expectEach(
          "tailwind",
          '[data-slot="data-table-filter-values-footer"]',
          "border-top-style",
          "solid",
          side
        );
      }
    ),
    overlayCase(
      "data-table-filter-date-calendar",
      "calendar",
      () => openField("Created"),
      MENU,
      (side) => {
        expectShell(MENU, side);
        expect(element('[role="grid"]', side), `${side}: the calendar's grid`).toBeTruthy();
      }
    ),
  ],
};
