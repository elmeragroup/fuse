// Unit under test: the address a block's preview shows after its page was left and opened again.
// Oracle: the preview iframe's own location. Next keeps a visited page mounted but hidden, and the
// browser loads its iframe again as the pages swap places, so the block is back at its first route.
import type { Page } from "playwright";
import { expect, it } from "vitest";

import { DESKTOP_VIEWPORT, waitForBlockPreviewHydration, waitForDocsShellHydration } from "./demo-page";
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

// Unit under test: the viewport a preview shows after its page was left and opened again on a phone.
// Oracle: the viewport the reader picked. The preview opens on Phone there, by its first measure.
it("keeps the picked viewport on a phone after the page was left and opened again", async () => {
  const page = await browser().newPage({ viewport: { width: 390, height: 800 } });
  await page.goto(`${docsBaseUrl()}/blocks/app-shell`, { waitUntil: "load" });
  await waitForDocsShellHydration(page);
  const pressed = page.getByRole("group", { name: "Viewport" }).locator('[aria-pressed="true"]');
  await expect.poll(async () => pressed.textContent()).toBe("Phone");
  await page.getByRole("button", { name: "Tablet", exact: true }).click();
  await expect.poll(async () => pressed.textContent()).toBe("Tablet");
  const fitted = page.locator("[data-measured]");
  const before = await fitted.getAttribute("style");

  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("link", { name: "Quick start", exact: true }).click();
  await page.getByRole("heading", { level: 1, name: "Quick start" }).waitFor();
  // The new width shows in the preview's style once it has measured itself again.
  await page.setViewportSize({ width: 410, height: 800 });
  await page.goBack();
  await expect.poll(async () => fitted.getAttribute("style")).not.toBe(before);
  expect(await pressed.textContent()).toBe("Tablet");
  await page.close();
});

// Unit under test: the App shell block's Ctrl+K. Oracle: one press of a toggle opens the menu once,
// however long the keys stay down. Every `down` of a held key after the first is a repeat.
it("opens the App shell's command menu once while its shortcut is held", async () => {
  const page = await browser().newPage({ viewport: DESKTOP_VIEWPORT });
  await page.goto(`${docsBaseUrl()}${BLOCK}`, { waitUntil: "load" });
  await waitForBlockPreviewHydration(page);
  await page.keyboard.down("Control");
  await page.keyboard.down("k");
  await page.keyboard.down("k");
  await page.keyboard.up("k");
  await page.keyboard.up("Control");
  // A menu that is closing is a dialog too, without `data-open`.
  await page.locator('[role="dialog"][data-open]').waitFor();
  await page.close();
});
