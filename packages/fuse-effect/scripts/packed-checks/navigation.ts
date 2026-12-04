import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The NavigationMenu: a panel and a submenu in the top layer, the inline menu in the panel, and
 * Tab and Escape between triggers and panels.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkNavigation(page: Page, { label, root }: CheckContext): Promise<void> {
  // The NavigationMenu entry: Enter on its trigger opens the panel in a popup in the top layer, out
  // of the transformed, clipping ancestor, 8px below the trigger and lined up with its start, with
  // focus left on the trigger. Escape from a link in the panel closes it and returns focus to the
  // trigger.
  const plans = root.getByRole("button", { name: "Plans", exact: true });
  await page.mouse.move(1, 1);
  await plans.evaluate((button) => {
    button.scrollIntoView({ block: "center" });
  });
  await plans.focus();
  await page.keyboard.press("Enter");
  const fixed = root.getByRole("link", { name: "Fixed price", exact: true });
  await fixed.waitFor();
  await page.waitForFunction(
    (family) => family.querySelector("[data-starting-style]") === null,
    await root.elementHandle()
  );
  await page.evaluate(() =>
    Promise.allSettled(document.getAnimations().map((animation) => animation.finished))
  );
  // Unit under test: the popup's place. Oracle: the trigger's box, read from the page, with React
  // Fuse's 8px offset applied by hand below it, or above where the popup flips, and its start edge.
  const plansPlaced = await plans.evaluate((button) => {
    const id = button.getAttribute("aria-controls");
    const popup = id === null ? null : document.getElementById(id);
    if (popup === null) return null;
    const trigger = button.getBoundingClientRect();
    const box = popup.getBoundingClientRect();
    const side = popup.getAttribute("data-side");
    return {
      topLayer: popup.parentElement?.parentElement?.matches(":popover-open") === true,
      expanded: button.getAttribute("aria-expanded"),
      focused: button === document.activeElement,
      side,
      gap:
        side === "bottom" ? box.top - trigger.bottom : side === "top" ? trigger.top - box.bottom : Number.NaN,
      start: box.left - trigger.left,
      height: box.height,
    };
  });
  assert.ok(plansPlaced !== null, `${label}: the trigger controls a popup`);
  assert.ok(
    plansPlaced.topLayer &&
      plansPlaced.expanded === "true" &&
      plansPlaced.focused &&
      Math.abs(plansPlaced.gap - 8) < 1 &&
      Math.abs(plansPlaced.start) < 1,
    `${label}: navigation popup in the top layer, 8px from its trigger at its start, got ${JSON.stringify(plansPlaced)}`
  );
  // The clipping ancestor is 40px tall, so a confined popup could not show both links below the trigger.
  assert.ok(
    plansPlaced.height > 40,
    `${label}: navigation popup not clipped, got ${String(plansPlaced.height)}`
  );
  // Tab from the open trigger, the last in its list, goes to the panel's first link, in WebKit too,
  // whose Tab skips links as Safari's does by default.
  await page.keyboard.press("Tab");
  assert.equal(
    await fixed.evaluate((link) => link === document.activeElement),
    true,
    `${label}: Tab from the navigation trigger into its panel`
  );

  // The submenu in the Plans panel: Enter on its trigger opens its own popup in the top layer, to
  // the right of the trigger, with the outer panel left open; Tab goes to its first link, and Escape
  // from there closes only the submenu and returns focus to its trigger.
  const north = root.getByRole("button", { name: "North", exact: true });
  await north.focus();
  await page.keyboard.press("Enter");
  const tromso = root.getByRole("link", { name: "Tromsø", exact: true });
  await tromso.waitFor();
  await page.waitForFunction(
    (family) => family.querySelector("[data-starting-style]") === null,
    await root.elementHandle()
  );
  const northPlaced = await north.evaluate((button) => {
    const id = button.getAttribute("aria-controls");
    const popup = id === null ? null : document.getElementById(id);
    if (popup === null) return null;
    return {
      topLayer: popup.parentElement?.parentElement?.matches(":popover-open") === true,
      beside: popup.getBoundingClientRect().left - button.getBoundingClientRect().right,
    };
  });
  assert.ok(
    northPlaced !== null && northPlaced.topLayer && northPlaced.beside >= 0,
    `${label}: submenu popup in the top layer to the right of its trigger, got ${JSON.stringify(northPlaced)}`
  );
  await page.keyboard.press("Tab");
  assert.equal(
    await tromso.evaluate((link) => link === document.activeElement),
    true,
    `${label}: Tab from the submenu trigger into its panel`
  );
  await page.keyboard.press("Escape");
  await tromso.waitFor({ state: "detached" });
  assert.equal(
    await north.evaluate((button) => button === document.activeElement),
    true,
    `${label}: focus back on the submenu trigger`
  );
  assert.equal(await plans.getAttribute("aria-expanded"), "true", `${label}: the Plans panel stays open`);

  // The inline menu in the Plans panel: Homes's panel shows in the viewport beside the list. Tab from
  // the submenu's trigger goes to Homes, ArrowDown to Businesses, and Enter shows its panel in place
  // of Homes's. Escape from there closes the Plans panel and returns focus to its trigger.
  const charger = root.getByRole("link", { name: "Home charger", exact: true });
  assert.equal(
    await charger.evaluate((link) => link.closest('[data-slot="navigation-menu-viewport"]') !== null),
    true,
    `${label}: the inline panel in its viewport`
  );
  const businesses = root.getByRole("button", { name: "Businesses", exact: true });
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowDown");
  assert.equal(
    await businesses.evaluate((button) => button === document.activeElement),
    true,
    `${label}: Tab and ArrowDown to the inline menu's second trigger`
  );
  await page.keyboard.press("Enter");
  await root.getByRole("link", { name: "Fleet", exact: true }).waitFor();
  await charger.waitFor({ state: "detached" });
  assert.equal(
    await root.getByRole("button", { name: "Homes", exact: true }).getAttribute("aria-expanded"),
    "false",
    `${label}: the inline menu's Homes panel hidden`
  );

  await page.keyboard.press("Escape");
  await fixed.waitFor({ state: "detached" });
  assert.equal(
    await plans.evaluate((button) => button === document.activeElement),
    true,
    `${label}: focus back on the navigation trigger`
  );

  // Tab out of the panel of Tariffs, the trigger before Plans. Tab from the open trigger goes to its
  // first link, Hourly. From there Chromium's Tab goes through Night to Plans, and so does WebKit's
  // on Linux. WebKit's Tab on macOS skips links, as Safari's does by default, and the kit leaves the
  // step from Hourly to the browser, since Night is the next stop in the page's order, so WebKit on
  // macOS goes past the menu. Both close the panel. React Fuse's focus guard lands on Plans in both
  // engines with the panel left open: the module record keeps both differences.
  const webkitTab =
    process.platform === "darwin" && page.context().browser()?.browserType().name() === "webkit";
  const menuNav = root.getByRole("navigation", { name: "Plans", exact: true });
  const tariffs = root.getByRole("button", { name: "Tariffs", exact: true });
  await tariffs.focus();
  await page.keyboard.press("Enter");
  const hourly = root.getByRole("link", { name: "Hourly", exact: true });
  await hourly.waitFor();
  await page.waitForFunction(
    (family) => family.querySelector("[data-starting-style]") === null,
    await root.elementHandle()
  );
  await page.keyboard.press("Tab");
  assert.equal(
    await hourly.evaluate((link) => link === document.activeElement),
    true,
    `${label}: Tab from the Tariffs trigger into its panel`
  );
  const tariffStops: Array<string> = [];
  for (const _ of webkitTab ? [1] : [1, 2]) {
    await page.keyboard.press("Tab");
    tariffStops.push(
      await menuNav.evaluate((nav) =>
        nav.contains(document.activeElement)
          ? (document.activeElement?.textContent.trim() ?? "")
          : "outside the menu"
      )
    );
  }
  assert.deepEqual(
    tariffStops,
    webkitTab ? ["outside the menu"] : ["Night", "Plans"],
    `${label}: Tab out of the Tariffs panel`
  );
  await hourly.waitFor({ state: "detached" });
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 70, run: checkNavigation };
