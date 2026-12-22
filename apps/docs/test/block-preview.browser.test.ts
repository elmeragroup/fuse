// Unit under test: the address a block's preview shows after its page was left and opened again.
// Oracle: the preview iframe's own location. Next keeps a visited page mounted but hidden, and the
// browser loads its iframe again as the pages swap places, so the block is back at its first route.
import type { Page } from "playwright";
import { expect, it } from "vitest";

import { DESKTOP_VIEWPORT, waitForDocsShellHydration } from "./demo-page";
import { docsBaseUrl } from "./docs-server";
import { launchSuiteBrowser } from "./suite-browser";

const browser = launchSuiteBrowser();

const BLOCK = "/blocks/app-shell/preview";

/** The pathname the preview's iframe is at. */
function framePath(page: Page): string | undefined {
  const frame = page.frames().find((candidate) => candidate.parentFrame() === page.mainFrame());
  return frame === undefined ? undefined : new URL(frame.url()).pathname;
}

it("shows where the preview is after the page was left and opened again", async () => {
  const page = await browser().newPage({ viewport: DESKTOP_VIEWPORT });
  await page.goto(`${docsBaseUrl()}/quick-start`, { waitUntil: "load" });
  await waitForDocsShellHydration(page);
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  const preview = page.frameLocator('iframe[title="App shell preview"]');
  const address = page.getByText(/^Address: \//u);
  const openInNewTab = page.getByRole("button", { name: "Open in new tab" });

  await nav.getByRole("link", { name: "App shell", exact: true }).click();
  await preview.locator("html[data-preview-hydrated]").waitFor({ state: "attached" });
  await preview.getByRole("link", { name: "Invoices", exact: true }).first().press("Enter");
  await expect.poll(async () => address.textContent()).toBe(`Address: ${BLOCK}/invoices`);

  await nav.getByRole("link", { name: "Quick start", exact: true }).click();
  // The reloaded block reports its route before the reader returns.
  await expect.poll(() => framePath(page)).toBe(BLOCK);
  await preview.locator("html[data-preview-hydrated]").waitFor({ state: "attached" });

  await nav.getByRole("link", { name: "App shell", exact: true }).click();
  await address.waitFor();
  await expect.poll(async () => address.textContent()).toBe(`Address: ${BLOCK}`);
  expect(await openInNewTab.getAttribute("href")).toMatch(new RegExp(`^${BLOCK}\\?`, "u"));
  await page.close();
});
