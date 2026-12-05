import { expect, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { mountSelect } from "../../fixtures/effect/menus";
import { renderSelectOracle } from "../../fixtures/react/menus";
import { differenceCase, forParts, openedDifferences, upTo } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { BASE_UI_FOCUSABLE } from "../shared-causes";

/** The parts of the select. Its positioner and list carry no slot on either side. */
const SLOTS = new Set([
  "select-trigger",
  "select-value",
  "select-content",
  "select-scroll-up-button",
  "select-scroll-down-button",
  "select-group",
  "select-label",
  "select-item",
  "select-separator",
]);

/** Waits for the open select's enter transition to finish, so neither side shows its first frame. */
async function settledSelect(): Promise<void> {
  await expect.element(page.getByRole("listbox")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
  await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
}

/** The select open over its trigger with an option selected. */
export const parity: ParityModule = {
  order: 110,
  cases: [
    differenceCase("Select, open over its trigger with an option selected", "select/open", (compare) =>
      openedDifferences({
        compare,
        slots: SLOTS,
        oracle: () => renderSelectOracle(),
        effect: () => mountSelect(),
        ready: () => expect.element(page.getByRole("combobox", { name: "Fruit" })).toBeInTheDocument(),
        open: async () => {
          await userEvent.click(page.getByRole("combobox", { name: "Fruit" }));
          await settledSelect();
        },
      })
    ),
  ],
  expected: {},
  recorded: {
    'select/open select-content: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
    'select/open select-trigger: data-base-ui-inert="" only in React':
      "Base UI's marker on the page outside its modal popup, which includes the trigger; the kit writes no marker",
    'select/open select-item > span: data-selected="" only in React':
      "Base UI passes the item's selected state to its indicator; the kit draws the indicator only while the item is selected and marks the item alone",
    ...forParts(
      "select/open select-item > div",
      upTo(4),
      'data-select-item-text="" only in Effect',
      "the kit's marker for an option's text, which it lines up with the trigger's value when the popup opens over the trigger"
    ),
    'select/open select-value: data-select-value="" only in Effect':
      "the kit's marker for the trigger's value, which it lines up with the selected option's text",
  },
  idReferences: [],
  gatedData: [],
};
