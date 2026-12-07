import { expect } from "vitest";

import { mountDataTable } from "../../fixtures/effect/data-table";
import type { DataTableFixtureOptions } from "../../fixtures/effect/data-table";
import { renderDataTableOracle } from "../../fixtures/react/data-table";
import { columnsCase } from "../looks-case";
import type { ColumnsCase, LooksModule, SheetName } from "../looks-case";
import { stopPulse } from "./skeleton";

/**
 * Holds every element `selector` matches to one computed style, so a sheet that misses the recipe
 * fails.
 *
 * @param sheet - The sheet the case draws with.
 * @param selector - The elements to hold.
 * @param property - The CSS property.
 * @param value - Its computed value under the recipe.
 * @param recipe - What the property shows, for the failure message.
 */
export const expectEach = (
  sheet: SheetName,
  selector: string,
  property: string,
  value: string,
  recipe: string
): void => {
  const elements = document.querySelectorAll(selector);
  expect(elements.length, `${sheet}: ${selector} drawn`).toBeGreaterThan(0);
  for (const element of elements) {
    expect(getComputedStyle(element).getPropertyValue(property), `${sheet}: ${recipe}`).toBe(value);
  }
};

/**
 * One DataTable demo side by side. The skeleton's pulse never ends, so the case stops it, as
 * Skeleton's own case does.
 *
 * @param demo - The demo.
 * @param ready - The slot that shows once each side has drawn.
 * @param check - Holds both sides to a property the recipe sets.
 * @returns The case.
 */
export const dataTableCase = (
  demo: DataTableFixtureOptions["demo"],
  ready: string,
  check: (sheet: SheetName) => void
): ColumnsCase =>
  columnsCase({
    name: `data-table-${demo}`,
    draw: (react, effect, theme) => {
      const restart = stopPulse();
      const oracle = renderDataTableOracle({ demo }, theme);
      react.append(oracle.host);
      const fixture = mountDataTable({ demo }, effect);
      return async () => {
        oracle.unmount();
        await fixture.stop();
        restart();
      };
    },
    ready,
    check,
  });

/**
 * The DataTable's default, Sorting and Empty demos. Each case first holds both sides to a property
 * its recipe sets, so an unstyled pair cannot pass. The paged demos are in `data-table-paging.ts`,
 * so each module's cases fit one test's time.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    dataTableCase("default", '[data-slot="data-table-currency"]', (sheet) =>
      expectEach(
        sheet,
        '[data-slot="data-table-currency"]',
        "font-variant-numeric",
        "tabular-nums",
        "the number cell's figures"
      )
    ),
    dataTableCase("sorting", '[data-slot="data-table-sort-button"]', (sheet) =>
      expectEach(
        sheet,
        '[data-slot="data-table-sort-button"]',
        "max-width",
        "100%",
        "the sort button's width"
      )
    ),
    dataTableCase("empty", '[data-slot="data-table-empty-row"]', (sheet) =>
      expectEach(sheet, '[data-slot="data-table-empty-row"] td', "text-align", "center", "the empty row")
    ),
  ],
};
