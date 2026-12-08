// The guidance demo frame and its comparison cards in a browser. The server HTML and the
// `/demo-source` route are checked in guidance-pages.server.test.ts; this file covers what only a
// browser shows.
import type { Locator, Page } from "playwright";
import { expect, it } from "vitest";

import { DESKTOP_VIEWPORT, waitForDemoHydration, waitForDocsShellHydration } from "./demo-page";
import { docsBaseUrl } from "./docs-server";
import { collectPageErrors, settleFrames } from "./landing-page";
import { launchSuiteBrowser } from "./suite-browser";

const browser = launchSuiteBrowser();

// Unit under test: the Show code toggle of a guidance page's demo frame, which opens the demo file's
// source under the stage. Oracle: the Forms anatomy demo's opening line and export, written out by
// hand, and the highlighter's keyword token, which only the `/demo-source` markup carries. The
// toggle controls this demo's source panel, the press reveals the source in place, the client
// fetches its highlighted markup, and a second press hides it again.
it("opens a guidance demo's highlighted source in place and hides it again", async () => {
  const page = await browser().newPage({ viewport: DESKTOP_VIEWPORT });
  const errors = collectPageErrors(page);
  try {
    await page.goto(`${docsBaseUrl()}/patterns/forms`, { waitUntil: "load" });
    const demo = page.getByRole("region", { name: "Anatomy", exact: true });
    await waitForDemoHydration(demo);
    const source = demo.locator("[data-demo-source]");
    expect(await source.isVisible()).toBe(false);

    const show = demo.getByRole("button", { name: "Show code", exact: true });
    expect(await show.getAttribute("aria-expanded")).toBe("false");
    // The toggle names this demo's own source panel, not another demo's.
    const controls = (await show.getAttribute("aria-controls")) ?? "";
    expect(await source.evaluate((panel, id) => panel === document.getElementById(id), controls)).toBe(true);
    await show.click();

    const hide = demo.getByRole("button", { name: "Hide code", exact: true });
    expect(await hide.getAttribute("aria-expanded")).toBe("true");
    expect(await source.isVisible()).toBe(true);
    await source.locator(".sh__token--keyword").first().waitFor();
    const text = (await source.locator("pre").textContent()) ?? "";
    expect(text.startsWith('"use client";')).toBe(true);
    expect(text).toContain("export function FormsAnatomy()");

    await hide.click();
    expect(await show.getAttribute("aria-expanded")).toBe("false");
    expect(await source.isVisible()).toBe(false);
    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
});

/**
 * Opens the Tabs Guidelines page at `width`, previews `identity` through the header's Theme settings
 * menu, and returns its "Write the labels" demo once it has hydrated.
 */
async function tabsLabelsDemo(page: Page, identity: "Neutral" | "Branded"): Promise<Locator> {
  await page.goto(`${docsBaseUrl()}/components/tabs/guidelines`, { waitUntil: "load" });
  await waitForDocsShellHydration(page);
  const demo = page.locator("section[data-demo-frame]:has(#write-the-labels-demo)");
  await waitForDemoHydration(demo);
  if (identity === "Branded") {
    await page.getByRole("button", { name: "Theme settings", exact: true }).click();
    await page.getByRole("menuitemradio", { name: "Branded", exact: true }).click();
    await page.keyboard.press("Escape");
    await demo.locator("[data-density=comfortable]").first().waitFor();
  }
  return demo;
}

/** The comparison card in `demo` that holds the tab named `tab`. */
function cardWithTab(demo: Locator, tab: string): Locator {
  return demo.getByRole("figure").filter({ has: demo.page().getByRole("tab", { name: tab, exact: true }) });
}

// Unit under test: a comparison card whose tab strip is wider than the card: the Don't case's long
// labels at the 320px reflow width and at a 720px tablet, where the strip sits further from the
// page's start, and the Do case's three tabs at the Branded preview's comfortable density. Oracle: the card's own box, measured in the page. The strip rests at its
// first tab and scrolls itself: nothing between the strip and the card scrolls, so the card keeps
// its header and the panel stays in view. The arrow-focused tab shows whole, and the panel Tab
// moves to shows its whole text.
it.each([
  { identity: "Neutral", width: 320, from: "Your account details", to: "Change password", presses: 1 },
  { identity: "Neutral", width: 720, from: "Your account details", to: "Change password", presses: 1 },
  { identity: "Branded", width: 320, from: "Account", to: "Billing", presses: 2 },
] as const)(
  "scrolls the tab strip alone in a $identity card at $width px, so the focused tab and its panel show whole",
  async ({ identity, width, from, to, presses }) => {
    const page = await browser().newPage({ viewport: { width, height: 720 } });
    const errors = collectPageErrors(page);
    try {
      const card = cardWithTab(await tabsLabelsDemo(page, identity), from);
      // At rest the strip shows its first tab.
      expect(await card.getByRole("tablist").evaluate((strip) => strip.scrollLeft)).toBe(0);
      await card.getByRole("tab", { name: from, exact: true }).click();
      for (let press = 0; press < presses; press += 1) await page.keyboard.press("ArrowRight");
      const tab = card.getByRole("tab", { name: to, exact: true });
      expect(await tab.evaluate((element) => element === document.activeElement)).toBe(true);
      const tabFit = await tab.evaluate((element) => {
        const figure = element.closest("figure");
        const strip = element.closest("[role=tablist]");
        if (figure === null || strip === null) return null;
        const scrolled: string[] = [];
        for (
          let box = strip.parentElement;
          box !== null && box !== figure.parentElement;
          box = box.parentElement
        ) {
          if (box.scrollLeft !== 0) scrolled.push(box.tagName);
        }
        const rect = element.getBoundingClientRect();
        const shown = [figure, strip].every((box) => {
          const view = box.getBoundingClientRect();
          return rect.left >= view.left - 0.5 && rect.right <= view.right + 0.5;
        });
        return { scrolled, shown };
      });
      expect(tabFit).toEqual({ scrolled: [], shown: true });

      await page.keyboard.press("Tab");
      const panel = card.getByRole("tabpanel");
      expect(await panel.evaluate((element) => element === document.activeElement)).toBe(true);
      const textShown = await panel.evaluate((element) => {
        const view = element.closest("figure")?.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(element);
        const text = range.getBoundingClientRect();
        return view !== undefined && text.left >= view.left - 0.5 && text.right <= view.right + 0.5;
      });
      expect(textShown).toBe(true);
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
  }
);

// Unit under test: the comparison grid's column switch, with the Tabs Do case at the Branded
// preview's comfortable density. Oracle: the card's own box, measured in the page. Just below the
// width where a wide grid goes two-up, at that width (a 736px column) and at a wide desktop, the
// three tabs Do sets beside each other show whole, with nothing in the card scrolled or able to
// scroll.
it.each([1094, 1252, 1440])(
  "shows every tab of the Tabs Do case at once in the Branded preview at %ipx",
  async (width) => {
    const page = await browser().newPage({ viewport: { width, height: 900 } });
    const errors = collectPageErrors(page);
    try {
      const card = cardWithTab(await tabsLabelsDemo(page, "Branded"), "Billing");
      const fit = await card.evaluate((figure) => {
        const view = figure.getBoundingClientRect();
        const strip = figure.querySelector("[role=tablist]");
        const scrolls: string[] = [];
        for (let box = strip; box !== null && box !== figure.parentElement; box = box.parentElement) {
          if (box.scrollWidth > box.clientWidth || box.scrollLeft !== 0) scrolls.push(box.tagName);
        }
        const hidden = [...figure.querySelectorAll("[role=tab]")]
          .filter((tab) => {
            const rect = tab.getBoundingClientRect();
            return rect.left < view.left - 0.5 || rect.right > view.right + 0.5;
          })
          .map((tab) => tab.textContent);
        return { scrolls, hidden };
      });
      expect(fit).toEqual({ scrolls: [], hidden: [] });
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
  }
);

// Unit under test: the overflow measurement of a comparison card's stage, which decides its tab
// stop and its focus reveal. Oracle: the stage's own scroll box, found by the name its stop
// carries. The test widens the Tabs Do case's root to the stage, lets its strip overflow, and only
// then lengthens a label, a change deep in the case that resizes none of the stage's own boxes.
// The stage must still take its named stop, and a tab that takes focus by arrow key must sit
// wholly inside that same stop, with the card unscrolled so its header stays in view.
it("measures a comparison card again when content deep in its case changes", async () => {
  const page = await browser().newPage({ viewport: { width: 320, height: 720 } });
  const errors = collectPageErrors(page);
  try {
    // Found by the tab whose label stays, since the test renames Billing.
    const card = cardWithTab(await tabsLabelsDemo(page, "Neutral"), "Account");
    const stop = card.getByRole("group", { name: "Do example", exact: true });
    const billing = card.getByRole("tab", { name: "Billing", exact: true });
    await billing.evaluate((tab) => {
      const root = tab.closest<HTMLElement>("[data-slot=tabs]");
      const strip = tab.closest<HTMLElement>("[role=tablist]");
      if (root === null || strip === null) return;
      root.style.width = "100%";
      strip.style.overflow = "visible";
    });
    await settleFrames(page);
    expect(await stop.count()).toBe(0);

    await billing.evaluate((tab) => {
      tab.textContent = "Manage billing preferences";
    });
    await stop.waitFor();
    expect(await stop.getAttribute("tabindex")).toBe("0");

    await card.getByRole("tab", { name: "Account", exact: true }).click();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    const focused = card.getByRole("tab", { name: "Manage billing preferences", exact: true });
    expect(await focused.evaluate((tab) => tab === document.activeElement)).toBe(true);
    const fit = await stop.evaluate((stage) => {
      const view = stage.getBoundingClientRect();
      const tab = document.activeElement?.getBoundingClientRect();
      return {
        cardScroll: stage.closest("figure")?.scrollLeft,
        tabInside: tab !== undefined && tab.left >= view.left - 0.5 && tab.right <= view.right + 0.5,
      };
    });
    expect(fit).toEqual({ cardScroll: 0, tabInside: true });
    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
});
