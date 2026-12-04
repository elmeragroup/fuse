import { expect, it } from "vitest";

import { DESKTOP_VIEWPORT, waitForDemoHydration } from "./demo-page";
import { docsBaseUrl } from "./docs-server";
import { launchSuiteBrowser } from "./suite-browser";

const browser = launchSuiteBrowser();

it("keeps the loading demo's button focused through the reload and says the invoices loaded", async () => {
  const page = await browser().newPage({ viewport: DESKTOP_VIEWPORT });
  try {
    await page.goto(`${docsBaseUrl()}/patterns/loading`, { waitUntil: "load" });

    const demo = page.getByRole("region", { name: "Example", exact: true });
    await waitForDemoHydration(demo);
    const reload = demo.getByRole("button", { name: "Reload invoices", exact: true });
    const status = demo.getByRole("status");

    await reload.click();
    await expect.poll(async () => status.textContent()).toBe("Invoices loaded.");
    expect(await reload.evaluate((button) => button === document.activeElement)).toBe(true);
  } finally {
    await page.close();
  }
});

it("lands focus on Cancel in the destructive dialog and, once confirmed, on the summary saying when the agreement ends", async () => {
  const page = await browser().newPage({ viewport: DESKTOP_VIEWPORT });
  try {
    await page.goto(`${docsBaseUrl()}/patterns/destructive-actions`, { waitUntil: "load" });

    const demo = page.getByRole("region", { name: "Dialog", exact: true });
    await waitForDemoHydration(demo);
    // The source panel holds the same copy in code, never in a paragraph.
    const summary = demo.locator("p").filter({ hasText: /^Storgata 1 · Electricity · Active$/u });
    await demo.getByRole("button", { name: "End agreement", exact: true }).click();

    // The dialog portals out of the demo, so it is found on the page.
    const dialog = page.getByRole("alertdialog", { name: "End the agreement for Storgata 1?", exact: true });
    await expect
      .poll(async () =>
        dialog
          .getByRole("button", { name: "Cancel", exact: true })
          .evaluate((button) => button === document.activeElement)
      )
      .toBe(true);
    // Nothing has ended while the dialog only asks.
    expect(await summary.count()).toBe(1);

    await dialog.getByRole("button", { name: "End agreement", exact: true }).click();
    await expect.poll(async () => dialog.count()).toBe(0);
    await expect
      .poll(async () => page.evaluate(() => document.activeElement?.textContent))
      .toBe("The agreement for Storgata 1 ends on 31 October.");
  } finally {
    await page.close();
  }
});

it("rejects the forms demo's 14-digit meter point ID and confirms the move once it has all 18", async () => {
  const page = await browser().newPage({ viewport: DESKTOP_VIEWPORT });
  try {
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
    expect(await status.textContent()).toBe("");

    await meterPoint.fill("707057500012345678");
    await confirm.click();
    await expect.poll(async () => status.textContent()).toBe("Move confirmed.");
  } finally {
    await page.close();
  }
});
