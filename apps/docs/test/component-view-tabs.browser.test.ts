// Unit under test: the "Guidelines | Code" strip of a component with a Guidelines page, and the SideNav entry
// it shares, across client-side navigation. Oracle: the route scheme, Code at /components/<slug>
// and Guidelines at /components/<slug>/guidelines, with the link to the address on screen as the current
// page. The server HTML of both pages is checked in site-inventory.server.test.ts; this file covers what
// only a browser shows: after a click inside the same document, the strip and the SideNav, which
// reads the pathname on the client, move their marks to the new address.
import type { Page, Route } from "playwright";
import { expect, it } from "vitest";

import { DESKTOP_VIEWPORT, waitForDocsShellHydration, waitForEveryDemoHydration } from "./demo-page";
import { docsBaseUrl } from "./docs-server";
import { collectPageErrors, settleFrames } from "./landing-page";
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

/** Whether the focused element is the page's H1, and whether all of it shows below the sticky header. */
async function titleFocus(page: Page): Promise<{ focused: boolean; belowHeader: boolean }> {
  return page.evaluate(() => {
    const title = document.querySelector("h1");
    const header = document.querySelector("header");
    if (title === null || header === null) return { focused: false, belowHeader: false };
    const { top, bottom } = title.getBoundingClientRect();
    return {
      focused: document.activeElement === title,
      belowHeader: top >= header.getBoundingClientRect().bottom - 0.5 && bottom <= innerHeight + 0.5,
    };
  });
}

// Unit under test: the card at the end of a component view, followed by keyboard on a short
// landscape phone. Oracle: the viewport and the sticky header, measured in the page. At 390px Next
// keeps the scroll position, which leaves the H1 below the viewport; at 375px it scrolls the
// breadcrumb to the top, which puts the H1 under the header. Either way the focused H1 must show
// whole below the header, and Tab must go on to the page's first link after it.
it.each([390, 375])(
  "brings the focused title of the new view into sight below the header at 667 × %ipx",
  async (height) => {
    const page = await browser().newPage({ viewport: { width: 667, height } });
    const errors = collectPageErrors(page);
    try {
      await page.goto(`${docsBaseUrl()}/components/button/guidelines`, { waitUntil: "load" });
      await waitForDocsShellHydration(page);
      await waitForEveryDemoHydration(page);
      await page.getByRole("link", { name: /^Building it\?/ }).focus();
      await page.keyboard.press("Enter");
      await page.waitForURL(`${docsBaseUrl()}/components/button`);
      await expect.poll(async () => titleFocus(page)).toEqual({ focused: true, belowHeader: true });

      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => document.activeElement?.textContent.trim())).toBe("View as Markdown");
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
  }
);

// Unit under test: the card's focus handoff when another navigation overtakes the card's. Oracle:
// the reader's own focus. The test holds the Code view's requests, follows the card, then follows
// the sidebar's Badge link, which commits first. The Badge page is not where the card leads, so
// focus stays on the Badge link, and it stays there after the held requests go through.
it("leaves focus on the link the reader followed when it overtakes the card's navigation", async () => {
  const page = await browser().newPage({ viewport: DESKTOP_VIEWPORT });
  const errors = collectPageErrors(page);
  const held: Route[] = [];
  try {
    // Installed before the page loads, so the card's prefetch is held too and cannot commit at once.
    await page.route(
      (url) => url.pathname === "/components/button",
      (route) => {
        held.push(route);
      }
    );
    await page.goto(`${docsBaseUrl()}/components/button/guidelines`, { waitUntil: "load" });
    await waitForDocsShellHydration(page);
    await waitForEveryDemoHydration(page);
    await page.getByRole("link", { name: /^Building it\?/ }).focus();
    await page.keyboard.press("Enter");

    const badge = page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Badge", exact: true });
    await badge.focus();
    await page.keyboard.press("Enter");
    await page.waitForURL(`${docsBaseUrl()}/components/badge`);
    await expect.poll(async () => badge.getAttribute("aria-current")).toBe("page");
    expect(await badge.evaluate((link) => link === document.activeElement)).toBe(true);

    // The card's navigation was still waiting on its request when the Badge page committed.
    expect(held.length).toBeGreaterThan(0);
    const released = held.splice(0);
    const answered = Promise.all(
      released.map(async (route) =>
        page.waitForResponse((response) => response.request() === route.request())
      )
    );
    await Promise.all(released.map(async (route) => route.continue()));
    await answered;
    await settleFrames(page);
    expect(await badge.evaluate((link) => link === document.activeElement)).toBe(true);
    expect(page.url()).toBe(`${docsBaseUrl()}/components/badge`);
    expect(errors).toEqual([]);
  } finally {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.close();
  }
});
