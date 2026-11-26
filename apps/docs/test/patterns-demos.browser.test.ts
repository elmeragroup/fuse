import { expect, it } from "vitest";

import { DESKTOP_VIEWPORT, waitForDemoHydration } from "./demo-page";
import { docsBaseUrl } from "./docs-server";
import { collectPageErrors } from "./landing-page";
import { launchSuiteBrowser } from "./suite-browser";

const browser = launchSuiteBrowser();

/** Each pattern page and the live demos it was reviewed with. */
const PATTERN_DEMOS = [
  ["/patterns/feedback", 1],
  ["/patterns/loading", 1],
  ["/patterns/empty-and-error-states", 3],
  ["/patterns/destructive-actions", 3],
  ["/patterns/data-display", 1],
  ["/patterns/app-shell-and-navigation", 1],
  ["/patterns/sign-in-and-signing", 1],
] as const;

it.each(PATTERN_DEMOS)("hydrates every demo on %s without a page error", async (href, demos) => {
  const page = await browser().newPage({ viewport: DESKTOP_VIEWPORT });
  page.setDefaultTimeout(5000);
  const errors = collectPageErrors(page);
  await page.goto(`${docsBaseUrl()}${href}`, { waitUntil: "load" });

  const frames = page.locator("[data-demo-frame]");
  await expect.poll(async () => frames.count()).toBe(demos);
  for (const frame of await frames.all()) {
    await waitForDemoHydration(frame);
  }
  expect(errors).toEqual([]);
  await page.close();
});

it("keeps the loading demo's button focused while it reloads, then says the invoices loaded", async () => {
  const page = await browser().newPage({ viewport: DESKTOP_VIEWPORT });
  page.setDefaultTimeout(5000);
  await page.goto(`${docsBaseUrl()}/patterns/loading`, { waitUntil: "load" });

  const demo = page.getByRole("region", { name: "Example", exact: true });
  await waitForDemoHydration(demo);
  const reload = demo.getByRole("button", { name: "Reload invoices", exact: true });
  const status = demo.getByRole("status");

  await reload.click();
  await expect.poll(async () => status.textContent()).toBe("Loading invoices.");
  await expect.poll(async () => reload.getAttribute("aria-busy")).toBe("true");
  await expect.poll(async () => reload.evaluate((button) => button === document.activeElement)).toBe(true);
  await expect.poll(async () => status.textContent()).toBe("Invoices loaded.");
  await page.close();
});

it("opens the destructive dialog on Cancel and, once confirmed, says when the agreement ends", async () => {
  const page = await browser().newPage({ viewport: DESKTOP_VIEWPORT });
  page.setDefaultTimeout(5000);
  await page.goto(`${docsBaseUrl()}/patterns/destructive-actions`, { waitUntil: "load" });

  const demo = page.getByRole("region", { name: "Dialog", exact: true });
  await waitForDemoHydration(demo);
  await demo.getByRole("button", { name: "End agreement", exact: true }).click();

  // The dialog portals out of the demo, so it is found on the page.
  const dialog = page.getByRole("alertdialog", { name: "End the agreement for Storgata 1?", exact: true });
  await expect.poll(async () => dialog.isVisible()).toBe(true);
  await expect
    .poll(async () =>
      dialog
        .getByRole("button", { name: "Cancel", exact: true })
        .evaluate((button) => button === document.activeElement)
    )
    .toBe(true);

  await dialog.getByRole("button", { name: "End agreement", exact: true }).click();
  await expect.poll(async () => dialog.count()).toBe(0);
  // The source panel holds the same copy, so the outcome is read from where focus lands.
  await expect
    .poll(async () => page.evaluate(() => document.activeElement?.textContent))
    .toBe("The agreement for Storgata 1 ends on 31 October.");
  await page.close();
});

it("shows the forms anatomy demo's error under its field, clears it on edit and confirms a valid move", async () => {
  const page = await browser().newPage({ viewport: DESKTOP_VIEWPORT });
  page.setDefaultTimeout(5000);
  await page.goto(`${docsBaseUrl()}/patterns/forms`, { waitUntil: "load" });

  const demo = page.getByRole("region", { name: "Anatomy", exact: true });
  await waitForDemoHydration(demo);
  const meterPoint = demo.getByRole("textbox", { name: "Meter point ID", exact: true });
  const confirm = demo.getByRole("button", { name: "Confirm move", exact: true });
  // The demo's source panel holds the same copy, so the error is found by its role.
  const error = demo.getByRole("alert").filter({ hasText: "Enter all 18 digits of the meter point ID." });
  const status = demo.getByRole("status");

  await confirm.click();
  await expect.poll(async () => error.count()).toBe(1);
  await expect.poll(async () => meterPoint.getAttribute("aria-invalid")).toBe("true");
  const errorId = await error.getAttribute("id");
  await expect
    .poll(async () => (await meterPoint.getAttribute("aria-describedby"))?.split(" "))
    .toContain(errorId);
  await expect.poll(async () => status.textContent()).toBe("");

  await meterPoint.fill("707057500012345678");
  await expect.poll(async () => error.count()).toBe(0);

  await confirm.click();
  await expect.poll(async () => status.textContent()).toBe("Move confirmed.");
  await page.close();
});
