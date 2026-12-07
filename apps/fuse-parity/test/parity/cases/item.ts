import { expect, vi } from "vitest";

import { mountItems } from "../../fixtures/effect/item";
import type { ItemFixtureOptions } from "../../fixtures/effect/item";
import { renderItemsOracle } from "../../fixtures/react/item";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set([
  "item-group",
  "item",
  "item-listitem",
  "item-separator",
  "item-media",
  "item-content",
  "item-title",
  "item-description",
  "item-actions",
  "item-header",
  "item-footer",
  "item-footer-content",
]);

const GROUPS: ReadonlyArray<ItemFixtureOptions["group"]> = ["default", "compact"];

/**
 * The Item attributes that the recipes, the density roles and SelectionItem's band select, wherever
 * Item parts are drawn.
 */
export const ITEM_GATED_DATA = ["data-variant", "data-size", "data-mode", "data-item-footer"];

/** A group of a plain row, a separator and a link row, then a loose row with a footer and a loose separator. */
export const parity: ParityModule = {
  order: 1000,
  cases: GROUPS.map((group) =>
    differenceCase(`Item, ${group} group`, `item/${group}`, async (compare) => {
      const { host: oracle } = renderItemsOracle({ group });
      const { host: effect } = mountItems({ group });
      await vi.waitFor(() => {
        expect(effect.querySelectorAll('[data-slot="item"]')).toHaveLength(3);
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: ITEM_GATED_DATA,
};
