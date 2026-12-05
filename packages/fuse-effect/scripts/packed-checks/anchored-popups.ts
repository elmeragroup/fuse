import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The anchored popups out of the clipping ancestor, each placed against its trigger: the
 * Popover, the Tooltip with its enter motion, and the PopoverInfoButton.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkAnchoredPopups(page: Page, { label, root }: CheckContext): Promise<void> {
  // The Popover entry: a dialog in the top layer, out of the clipping ancestor, placed 4px from
  // its trigger with focus inside, closed by a press outside and by Escape, which returns focus to
  // the trigger.
  const filters = root.getByRole("button", { name: "Filters" });
  await filters.click();
  const filtersPopup = root.getByRole("dialog", { name: "Filter orders" });
  await filtersPopup.waitFor();
  // The popup slides in from the trigger's side, so it is measured once its transitions finish.
  await page.waitForFunction(
    (family) => family.querySelector("[data-starting-style]") === null,
    await root.elementHandle()
  );
  await filtersPopup.evaluate((popup) =>
    Promise.allSettled(popup.getAnimations().map((animation) => animation.finished))
  );
  assert.equal(
    await filtersPopup.evaluate(
      (popup) => popup.parentElement?.parentElement?.matches(":popover-open") === true
    ),
    true,
    `${label}: popover in the top layer`
  );
  // Unit under test: the popup's place. Oracle: the trigger's box, read from the page, with the 4px
  // default offset applied by hand on the side the popup names, below the trigger or, flipped near
  // the page's end, above it. The clipping ancestor ends at the trigger, so its full height shows.
  const placed = await filtersPopup.evaluate(
    (popup, family) => {
      const trigger = [...family.querySelectorAll("button")]
        .find((button) => button.textContent === "Filters")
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
      return { side, gap, height: box.height };
    },
    await root.elementHandle()
  );
  assert.ok(
    Math.abs(placed.gap - 4) < 1,
    `${label}: popover 4px from its trigger, got ${String(placed.gap)} on ${String(placed.side)}`
  );
  assert.ok(placed.height > 60, `${label}: popover not clipped, got ${String(placed.height)}`);
  assert.equal(
    await filtersPopup
      .getByRole("textbox", { name: "Customer" })
      .evaluate((input) => input === document.activeElement),
    true,
    `${label}: focus inside the popover`
  );
  await page.mouse.click(400, 2);
  await filtersPopup.waitFor({ state: "detached" });
  await filters.click();
  await filtersPopup.waitFor();
  await page.keyboard.press("Escape");
  await filtersPopup.waitFor({ state: "detached" });
  assert.equal(
    await filters.evaluate((button) => button === document.activeElement),
    true,
    `${label}: focus back on the popover trigger`
  );

  // The Tooltip entry: hovering its trigger shows a tooltip that describes it, in the top layer, out
  // of the clipping ancestor, placed 4px from the trigger, and Escape hides it. It enters with the
  // fade, the zoom and the slide. WebKit drops a slide that sets one axis inside `@starting-style`.
  // The listener, on this family's element, writes the properties it saw on `<html>`, for the check
  // after the hover.
  await root.evaluate((family) => {
    const started = new Set<string>();
    family.addEventListener(
      "transitionrun",
      (event) => {
        if (
          !(event instanceof TransitionEvent) ||
          !(event.target instanceof Element) ||
          !event.target.matches('[data-slot="tooltip-content"]')
        )
          return;
        started.add(event.propertyName);
        document.documentElement.dataset.tooltipTransitions = [...started].toSorted().join(" ");
      },
      { capture: true }
    );
  });
  const copy = root.getByRole("button", { name: "Copy link" });
  await copy.hover();
  const copyTip = root.getByRole("tooltip", { name: "Copies the order's link" });
  await copyTip.waitFor();
  await copyTip.evaluate((popup) =>
    Promise.allSettled(popup.getAnimations().map((animation) => animation.finished))
  );
  // Unit under test: the tooltip's enter motion. Oracle: the recipe's transition list, opacity, scale
  // and translate, each running from its starting style as the popup shows.
  assert.equal(
    await page.evaluate(() => document.documentElement.dataset.tooltipTransitions),
    "opacity scale translate",
    `${label}: the tooltip fades, zooms and slides in`
  );
  assert.equal(
    await copyTip.evaluate((popup) => popup.parentElement?.matches(":popover-open") === true),
    true,
    `${label}: tooltip in the top layer`
  );
  assert.equal(
    await copy.evaluate((button) => button.getAttribute("aria-describedby")),
    await copyTip.getAttribute("id"),
    `${label}: the tooltip describes its trigger`
  );
  // Unit under test: the tooltip's place. Oracle: the trigger's box, read from the page, with the 4px
  // default offset applied by hand on the side the tooltip names, above the trigger by default. The
  // clipping ancestor starts at the trigger, so a confined tooltip would not show above it.
  const tipPlaced = await copyTip.evaluate(
    (popup, family) => {
      const trigger = [...family.querySelectorAll("button")]
        .find((button) => button.textContent === "Copy link")
        ?.getBoundingClientRect();
      const box = popup.getBoundingClientRect();
      const side = popup.getAttribute("data-side");
      const gap =
        trigger === undefined
          ? Number.NaN
          : side === "top"
            ? trigger.top - box.bottom
            : side === "bottom"
              ? box.top - trigger.bottom
              : Number.NaN;
      return { side, gap };
    },
    await root.elementHandle()
  );
  assert.ok(
    Math.abs(tipPlaced.gap - 4) < 1,
    `${label}: tooltip 4px from its trigger, got ${String(tipPlaced.gap)} on ${String(tipPlaced.side)}`
  );
  await page.keyboard.press("Escape");
  await copyTip.waitFor({ state: "hidden" });

  // The PopoverInfoButton entry: a trigger named in the page's nb-NO locale opens a dialog of the
  // same name in the top layer, out of the clipping ancestor, 8px to the trigger's right, and Escape
  // closes it and returns focus to the trigger.
  const rent = root.getByRole("button", { name: "Mer informasjon", exact: true });
  await rent.click();
  const rentPopup = root.getByRole("dialog", { name: "Mer informasjon", exact: true });
  await rentPopup.waitFor();
  await page.waitForFunction(
    (family) => family.querySelector("[data-starting-style]") === null,
    await root.elementHandle()
  );
  await rentPopup.evaluate((popup) =>
    Promise.allSettled(popup.getAnimations().map((animation) => animation.finished))
  );
  assert.equal(
    await rentPopup.evaluate(
      (popup) => popup.parentElement?.parentElement?.matches(":popover-open") === true
    ),
    true,
    `${label}: info popover in the top layer`
  );
  // Unit under test: the popup's place. Oracle: the trigger's box, read from the page, with the 8px
  // offset applied by hand on the right, or on the left where the popup flips.
  const rentPlaced = await rentPopup.evaluate(
    (popup, family) => {
      const trigger = [...family.querySelectorAll("button")]
        .find((button) => button.getAttribute("aria-label") === "Mer informasjon")
        ?.getBoundingClientRect();
      const box = popup.getBoundingClientRect();
      const side = popup.getAttribute("data-side");
      const gap =
        trigger === undefined
          ? Number.NaN
          : side === "right"
            ? box.left - trigger.right
            : side === "left"
              ? trigger.left - box.right
              : Number.NaN;
      return { side, gap, width: box.width };
    },
    await root.elementHandle()
  );
  assert.ok(
    Math.abs(rentPlaced.gap - 8) < 1,
    `${label}: info popover 8px from its trigger, got ${String(rentPlaced.gap)} on ${String(rentPlaced.side)}`
  );
  // The clipping ancestor is 200px wide, so a confined popup could not be wider than the sentence's
  // first words.
  assert.ok(rentPlaced.width > 200, `${label}: info popover not clipped, got ${String(rentPlaced.width)}`);
  await page.keyboard.press("Escape");
  await rentPopup.waitFor({ state: "detached" });
  assert.equal(
    await rent.evaluate((button) => button === document.activeElement),
    true,
    `${label}: focus back on the info trigger`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 40, run: checkAnchoredPopups };
