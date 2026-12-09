import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import "../../../../../packages/fuse/test/pointer-press";
import { mountDataTableSizing } from "../../fixtures/effect/data-table-sizing";
import type { DataTableSizingFixtureOptions } from "../../fixtures/effect/data-table-sizing";
import { renderDataTableSizingOracle } from "../../fixtures/react/data-table-sizing";
import { columnsCase, pageCase, settled } from "../looks-case";
import type { ColumnsCase, LooksModule, PageCase, SheetName, Side } from "../looks-case";
import { expectEach } from "./data-table";

/**
 * One of slice three's DataTable demos side by side.
 *
 * @param demo - The demo.
 * @param check - Holds both sides to a property the recipe sets.
 * @returns The case.
 */
const sizingCase = (
  demo: DataTableSizingFixtureOptions["demo"],
  check: (sheet: SheetName) => void
): ColumnsCase =>
  columnsCase({
    name: `data-table-${demo}`,
    draw: (react, effect, theme) => {
      const oracle = renderDataTableSizingOracle({ demo }, theme);
      react.append(oracle.host);
      const fixture = mountDataTableSizing({ demo }, effect);
      return async () => {
        oracle.unmount();
        await fixture.stop();
      };
    },
    ready: '[data-slot="data-table-resize-handle"]',
    check,
  });

/**
 * One of slice three's DataTable demos drawn on the page, interacted with, and shot.
 *
 * @param demo - The demo.
 * @param name - The row's name.
 * @param shoot - Interacts with the side, holds it to the recipe, and shoots it.
 * @returns The case.
 */
const interactedCase = (
  demo: DataTableSizingFixtureOptions["demo"],
  name: string,
  shoot: (shotName: string, side: Side) => Promise<string>
): PageCase =>
  pageCase({
    name,
    oracle: (theme) => renderDataTableSizingOracle({ demo }, theme),
    effect: () => mountDataTableSizing({ demo }),
    shoot: async (shotName, side) => [["", await shoot(shotName, side)]],
  });

/** A column's resize handle on the page. */
const handleOf = (column: string): HTMLElement => {
  const element = page.getByRole("separator", { name: `Resize ${column} column`, exact: true }).element();
  if (!(element instanceof HTMLElement)) throw new Error(`Expected ${column}'s handle`);
  return element;
};

const CONTAINER = '[data-slot="table-container"]';

/**
 * The DataTable's Column resizing and Proportional widths demos, at rest, after a key resizes a
 * column with the handle's focus ring showing, and while a drag previews a width. Each case first
 * holds both sides to a property its recipe sets, so an unstyled pair cannot pass.
 */
export const looks: LooksModule = {
  order: 1002,
  cases: [
    sizingCase("column-resizing", (sheet) => {
      expectEach(sheet, '[data-slot="table"]', "table-layout", "fixed", "the sized table");
      expectEach(
        sheet,
        '[data-slot="data-table-resize-handle"]',
        "cursor",
        "col-resize",
        "the resize handle"
      );
    }),
    sizingCase("proportional-widths", (sheet) =>
      expectEach(
        sheet,
        '[data-slot="table-viewport"]',
        "container-type",
        "inline-size",
        "the weighted table's viewport"
      )
    ),
    interactedCase("column-resizing", "data-table-column-resizing-keyed", async (shotName, side) => {
      const subject = handleOf("Subject");
      subject.focus();
      await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
      await expect
        .poll(() => subject.getAttribute("aria-valuenow"), { message: `${side}: Subject's width` })
        .toBe("260");
      await settled();
      expect(subject.matches(":focus-visible"), `${side}: the handle's ring`).toBe(true);
      expect(getComputedStyle(subject).boxShadow, `${side}: the handle's ring`).not.toBe("none");
      return commands.shoot(CONTAINER, `looks/shots/${shotName}-${side}.png`);
    }),
    interactedCase(
      "proportional-widths",
      "data-table-proportional-widths-dragging",
      async (shotName, side) => {
        await settled();
        const subject = handleOf("Subject");
        const box = subject.getBoundingClientRect();
        const x = box.left + box.width / 2;
        const y = box.top + box.height / 2;
        await commands.movePointerTo(x, y);
        await commands.pointerDown();
        try {
          await commands.movePointerTo(x - 40, y);
          // The drag freezes the weighted table as px columns and draws the handle's line in the primary color.
          await expect
            .poll(() => subject.hasAttribute("data-resizing"), { message: `${side}: the drag` })
            .toBe(true);
          const table = subject.closest("table");
          expect(table?.hasAttribute("data-resizing"), `${side}: the frozen table`).toBe(true);
          expect(
            getComputedStyle(subject, "::after").backgroundColor,
            `${side}: the dragged handle's line`
          ).not.toBe(getComputedStyle(handleOf("Channel"), "::after").backgroundColor);
          return await commands.shoot(CONTAINER, `looks/shots/${shotName}-${side}.png`);
        } finally {
          await commands.pointerUp();
        }
      }
    ),
  ],
};
