// Unit under test: the "Guidelines | Code" strip of a component with a Guidelines page, and the SideNav entry
// it shares, across client-side navigation. Oracle: the route scheme, Code at /components/<slug>
// and Guidelines at /components/<slug>/guidelines, with the link to the address on screen as the current
// page. The server HTML of both pages is checked in site-inventory.server.test.ts; this file covers what
// only a browser shows: after a click inside the same document, the strip and the SideNav, which
// reads the pathname on the client, move their marks to the new address.
import type { Page } from "playwright";
import { expect, it } from "vitest";

import { DESKTOP_VIEWPORT, waitForDocsShellHydration, waitForEveryDemoHydration } from "./demo-page";
import { docsBaseUrl } from "./docs-server";
import { collectPageErrors } from "./landing-page";
import { launchSuiteBrowser } from "./suite-browser";

const browser = launchSuiteBrowser();

/** The aria-current of each strip link, Guidelines first, and of the SideNav's Button entry. */
async function marks(
  page: Page
): Promise<{ guidelines: string | null; code: string | null; nav: string | null }> {
  const strip = page.getByRole("navigation", { name: "Page views" });
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  return {
    guidelines: await strip
      .getByRole("link", { name: "Guidelines", exact: true })
      .getAttribute("aria-current"),
    code: await strip.getByRole("link", { name: "Code", exact: true }).getAttribute("aria-current"),
    nav: await nav.getByRole("link", { name: "Button", exact: true }).getAttribute("aria-current"),
  };
}

it("moves the current mark between Guidelines and Code without leaving the document", async () => {
  const page = await browser().newPage({ viewport: DESKTOP_VIEWPORT });
  const errors = collectPageErrors(page);
  try {
    await page.goto(`${docsBaseUrl()}/components/button/guidelines`, { waitUntil: "load" });
    await waitForDocsShellHydration(page);
    await waitForEveryDemoHydration(page);
    expect(await marks(page)).toEqual({ guidelines: "page", code: null, nav: "true" });
    // A full page load would drop this, so its survival proves the click stayed client-side.
    await page.evaluate(() => {
      document.documentElement.dataset.sameDocument = "yes";
    });

    const strip = page.getByRole("navigation", { name: "Page views" });
    await strip.getByRole("link", { name: "Code", exact: true }).click();
    await page.waitForURL(`${docsBaseUrl()}/components/button`);
    await expect.poll(async () => marks(page)).toEqual({ guidelines: null, code: "page", nav: "page" });

    await strip.getByRole("link", { name: "Guidelines", exact: true }).click();
    await page.waitForURL(`${docsBaseUrl()}/components/button/guidelines`);
    await expect.poll(async () => marks(page)).toEqual({ guidelines: "page", code: null, nav: "true" });
    expect(await page.evaluate(() => document.documentElement.dataset.sameDocument)).toBe("yes");
    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
});
