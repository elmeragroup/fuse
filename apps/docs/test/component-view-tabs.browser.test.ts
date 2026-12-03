// Unit under test: the "Usage | Code" strip of a component with a Usage tab, and the SideNav entry
// it shares, across client-side navigation. Oracle: the route scheme, Code at /components/<slug>
// and Usage at /components/<slug>/usage, with the link to the address on screen as the current
// page. The server HTML of both pages is checked in site-inventory.test.ts; this file covers what
// only a browser shows: after a click inside the same document, the strip and the SideNav, which
// reads the pathname on the client, move their marks to the new address.
import type { Page } from "playwright";
import { expect, it } from "vitest";

import { DESKTOP_VIEWPORT, waitForDocsShellHydration } from "./demo-page";
import { docsBaseUrl } from "./docs-server";
import { collectPageErrors } from "./landing-page";
import { launchSuiteBrowser } from "./suite-browser";

const browser = launchSuiteBrowser();

/** Waits until the shell and every example or demo frame on the page have hydrated. */
async function waitForPage(page: Page): Promise<void> {
  await waitForDocsShellHydration(page);
  await page.waitForFunction(() =>
    [...document.querySelectorAll("[data-demo-frame]")].every((frame) =>
      frame.hasAttribute("data-demo-hydrated")
    )
  );
}

/** The aria-current of each strip link, Usage first, and of the SideNav's Button entry. */
async function marks(page: Page): Promise<{ usage: string | null; code: string | null; nav: string | null }> {
  const strip = page.getByRole("navigation", { name: "Page views" });
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  return {
    usage: await strip.getByRole("link", { name: "Usage", exact: true }).getAttribute("aria-current"),
    code: await strip.getByRole("link", { name: "Code", exact: true }).getAttribute("aria-current"),
    nav: await nav.getByRole("link", { name: "Button", exact: true }).getAttribute("aria-current"),
  };
}

it("moves the current mark between Usage and Code without leaving the document", async () => {
  const page = await browser().newPage({ viewport: DESKTOP_VIEWPORT });
  page.setDefaultTimeout(5000);
  const errors = collectPageErrors(page);
  try {
    await page.goto(`${docsBaseUrl()}/components/button/usage`, { waitUntil: "load" });
    await waitForPage(page);
    expect(await marks(page)).toEqual({ usage: "page", code: null, nav: "true" });
    // A full page load would drop this, so its survival proves the click stayed client-side.
    await page.evaluate(() => {
      document.documentElement.dataset.sameDocument = "yes";
    });

    const strip = page.getByRole("navigation", { name: "Page views" });
    await strip.getByRole("link", { name: "Code", exact: true }).click();
    await page.waitForURL(`${docsBaseUrl()}/components/button`);
    await expect.poll(async () => marks(page)).toEqual({ usage: null, code: "page", nav: "page" });

    await strip.getByRole("link", { name: "Usage", exact: true }).click();
    await page.waitForURL(`${docsBaseUrl()}/components/button/usage`);
    await expect.poll(async () => marks(page)).toEqual({ usage: "page", code: null, nav: "true" });
    expect(await page.evaluate(() => document.documentElement.dataset.sameDocument)).toBe("yes");
    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
});
