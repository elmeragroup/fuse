import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The DropdownMenu and the Select, each opened from the keyboard in the top layer, placed against
 * its trigger, and picking a value.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkMenusAndSelect(page: Page, { label, root }: CheckContext): Promise<void> {
  // The DropdownMenu entry: ArrowDown on its trigger opens a menu in the top layer, out of the
  // clipping ancestor, 4px below the trigger and lined up with its start, with focus on the first
  // item. Picking the second item sends its value, closes the menu and returns focus to the trigger.
  const orderTrigger = root.getByRole("button", { name: "Order actions", exact: true });
  // The pointer rests where the last press left it, which a menu opening above the trigger could
  // cover, and resting on an item highlights it. Park it in the page's corner first.
  await page.mouse.move(1, 1);
  await orderTrigger.focus();
  await page.keyboard.press("ArrowDown");
  const orderMenu = root.getByRole("menu");
  await orderMenu.waitFor();
  await page.waitForFunction(
    (family) => family.querySelector("[data-starting-style]") === null,
    await root.elementHandle()
  );
  await orderMenu.evaluate((popup) =>
    Promise.allSettled(popup.getAnimations().map((animation) => animation.finished))
  );
  assert.equal(
    await orderMenu.evaluate((popup) => popup.parentElement?.matches(":popover-open") === true),
    true,
    `${label}: menu in the top layer`
  );
  // The kit moves focus to the item once the popup has been placed, a frame after it shows.
  await page.waitForFunction(() => document.activeElement?.textContent === "Duplicate");
  // Unit under test: the menu's place. Oracle: the trigger's box, read from the page, with the 4px
  // default offset applied by hand below it, or above where the menu flips, and its start edge.
  const menuPlaced = await orderMenu.evaluate(
    (popup, family) => {
      const trigger = [...family.querySelectorAll("button")]
        .find((button) => button.textContent === "Order actions")
        ?.getBoundingClientRect();
      const box = popup.getBoundingClientRect();
      const side = popup.getAttribute("data-side");
      const gap =
        trigger === undefined
          ? Number.NaN
          : side === "bottom"
            ? box.top - trigger.bottom
            : side === "top"
              ? trigger.top - box.bottom
              : Number.NaN;
      return { side, gap, start: trigger === undefined ? Number.NaN : box.left - trigger.left };
    },
    await root.elementHandle()
  );
  assert.ok(
    Math.abs(menuPlaced.gap - 4) < 1 && Math.abs(menuPlaced.start) < 1,
    `${label}: menu 4px from its trigger at its start, got ${String(menuPlaced.gap)} on ${String(menuPlaced.side)}, ${String(menuPlaced.start)} from its start`
  );
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await orderMenu.waitFor({ state: "hidden" });
  assert.equal(
    await root.getByRole("status", { name: "Order action" }).textContent(),
    "archive",
    `${label}: the picked item's value`
  );
  assert.equal(
    await orderTrigger.evaluate((button) => button === document.activeElement),
    true,
    `${label}: focus back on the menu trigger`
  );

  // The Select entry: ArrowDown on its trigger opens a listbox in the top layer, out of the clipping
  // ancestor, over the trigger with the selected option's text on the trigger's value. The trigger
  // is scrolled to the viewport's middle first, since the kit places the popup below a trigger
  // within 20px of the viewport's edge instead. Picking the next option sends its value, shows it on
  // the trigger, puts it in the hidden form input and returns focus.
  const delivery = root.getByRole("combobox", { name: "Delivery", exact: true });
  await page.mouse.move(1, 1);
  await delivery.evaluate((button) => {
    button.scrollIntoView({ block: "center" });
  });
  await delivery.focus();
  await page.keyboard.press("ArrowDown");
  const deliveryList = root.getByRole("listbox");
  await deliveryList.waitFor();
  await page.waitForFunction(
    (family) => family.querySelector("[data-starting-style]") === null,
    await root.elementHandle()
  );
  await deliveryList.evaluate((list) =>
    Promise.allSettled((list.parentElement?.getAnimations() ?? []).map((animation) => animation.finished))
  );
  assert.equal(
    await deliveryList.evaluate(
      (list) => list.parentElement?.parentElement?.matches(":popover-open") === true
    ),
    true,
    `${label}: select popup in the top layer`
  );
  await page.waitForFunction(() => document.activeElement?.textContent === "Standard");
  // Unit under test: the popup's place. Oracle: the value's box, read from the page. Over the
  // trigger, the selected option's text starts where the value starts and shares its middle.
  const deliveryPlaced = await deliveryList.evaluate(
    (list, family) => {
      const popup = list.parentElement;
      const value = family.querySelector('[aria-label="Delivery"] [data-slot="select-value"]');
      const text = [...list.querySelectorAll('[role="option"]')]
        .find((row) => row.textContent === "Standard")
        ?.querySelector("[data-select-item-text]");
      if (!popup || !value || !text) return null;
      const own = value.getBoundingClientRect();
      const row = text.getBoundingClientRect();
      return {
        side: popup.getAttribute("data-side"),
        height: popup.getBoundingClientRect().height,
        start: row.left - own.left,
        middle: row.top + row.height / 2 - (own.top + own.height / 2),
      };
    },
    await root.elementHandle()
  );
  assert.ok(deliveryPlaced !== null, `${label}: select popup and value found`);
  assert.ok(
    deliveryPlaced.side === "none" &&
      Math.abs(deliveryPlaced.start) < 1 &&
      Math.abs(deliveryPlaced.middle) < 1,
    `${label}: select popup placed, got ${JSON.stringify(deliveryPlaced)}`
  );
  // The clipping ancestor is 40px tall, so a confined popup could not show its three rows.
  assert.ok(
    deliveryPlaced.height > 40,
    `${label}: select popup not clipped, got ${String(deliveryPlaced.height)}`
  );
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await deliveryList.waitFor({ state: "hidden" });
  assert.equal(await delivery.textContent(), "Express", `${label}: the picked option on the trigger`);
  assert.equal(
    await root.locator('input[name="delivery"]').inputValue(),
    "express",
    `${label}: the picked value in the form input`
  );
  assert.equal(
    await delivery.evaluate((button) => button === document.activeElement),
    true,
    `${label}: focus back on the select trigger`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 50, run: checkMenusAndSelect };
