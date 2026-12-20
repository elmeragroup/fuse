import { AxeBuilder } from "@axe-core/playwright";
// Every docs route, once, in Chromium. Units under test: the pages the docs build prerenders.
// Oracles: a page that renders reports no console error and no uncaught exception while it loads
// and hydrates, and axe-core's WCAG 2.2 A and AA rules find no violation at the default zoom,
// and its `landmark-unique` rule finds no two landmarks that share a role and a name, apart from
// the subtrees `AXE_EXCLUSIONS_BY_RULE` excludes from one listed rule.
// The route list is the build's own prerender manifest, so a new page joins the sweep the moment
// it exists, and routes that serve no HTML page (API, Open Graph images, text endpoints) stay out.
// The block at the end checks two docs tables against the width of their column.
import type { Page } from "playwright";
import { describe, expect, it } from "vitest";

import {
  DESKTOP_VIEWPORT,
  waitForBlockPreviewHydration,
  waitForDocsShellHydration,
  waitForEveryDemoHydration,
} from "./demo-page";
import { docsBaseUrl, prerenderedRoutes } from "./docs-server";
import { collectPageErrors, waitForLandingHydration } from "./landing-page";
import { isFocused, waitForStudioReady } from "./studio/page";
import { launchSuiteBrowser } from "./suite-browser";

/** Resources a demo requests on purpose to show its fallback, such as Avatar's broken image. */
const EXPECTED_MISSING = ["/this-avatar-does-not-exist.png"];

/**
 * The selectors each listed rule skips, in groups. Each group's comment names what keeps it out:
 * an open issue, a WCAG exemption or a reason axe's check does not apply. When a selector matches,
 * its rule runs in a scan of its own that skips the whole subtree of each match. The skip
 * holds for that rule only. Every other rule still checks the subtree, and a node outside every
 * subtree still fails the route.
 */
const AXE_EXCLUSIONS_BY_RULE = {
  "color-contrast": [
    // WCAG 1.4.3 exempts the text of an inactive control.
    '[data-slot="file-upload"][data-disabled] [data-slot="file-upload-description"]',
    '[data-slot="input-group"]:has(> [data-slot="input-group-control"]:disabled) [data-slot="input-group-text"]',
  ],
  "target-size": [
    // axe measures the 16px box, not the Checkbox's 38x30 `::after` hit area (#510).
    '[data-slot="data-table-select-all"]',
    // The studio canvas shows each artboard's preview scaled down to fit. axe still checks the
    // studio chrome, the artboard name labels included.
    "[data-artboard-id] > [data-demo-stage]",
  ],
  // axe-core tags this rule `best-practice`, so `AXE_TAGS` never selects it. It is listed here
  // to run on every route, because landmarks that share a role and a name give a screen reader's
  // landmark list identical entries.
  "landmark-unique": [
    // An app has one `Toast.Viewport`, and its name is Fuse's localized default. Each Toast demo
    // stages one, and a consumer copies the demo's source, so a label that told the demos apart
    // would be wrong in the app and would drop the default. A studio screen is not source anyone
    // copies, so its viewport takes a name. axe still checks the docs shell's viewport.
    '[data-demo-frame] [data-slot="toast-viewport"]',
    // The Density page's twin artboards render one specimen twice, to compare its parts across
    // the densities, so the open Accordion panel has the same name in both.
    '[data-artboard-id^="density-twin-"] [data-slot="accordion-content"]',
  ],
} satisfies { readonly [rule: string]: ReadonlyArray<string> };

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const ROUTES = prerenderedRoutes();

/** The landing and the shared addresses that render it in one theme. */
const LANDING = /^\/(?:themed\/.+)?$/u;

/**
 * Waits until the parts that wire accessible names in effects have hydrated, so axe reads the
 * page a visitor uses rather than its server HTML. `load` can come first: on a saturated CI runner
 * axe once read Base UI switches, checkboxes and a meter before Field and the labelable parts had
 * linked their labels. Next hydrates each route segment in a pass of its own after the layouts,
 * so no one layout signal covers every page: the landing, the docs shell, every demo frame, the
 * studio canvas and the block previews each have their own. These signals, and the settled
 * reveals below, are the readiness waits. `networkidle` is not one: it also counts a block page's
 * preview frame and Next's link prefetches, which axe never reads, and on a loaded runner it once
 * held `/blocks/app-shell`, a route that settles in two seconds locally, past the 60-second guard.
 */
async function waitForHydration(page: Page, route: string): Promise<void> {
  if (LANDING.test(route)) await waitForLandingHydration(page);
  if (route.startsWith("/studio")) await waitForStudioReady(page);
  if (route.startsWith("/blocks/") && route.includes("/preview")) await waitForBlockPreviewHydration(page);
  if ((await page.getByRole("navigation", { name: "Main navigation" }).count()) > 0) {
    await waitForDocsShellHydration(page);
  }
  await waitForEveryDemoHydration(page);
}

/**
 * The SkeletonReveal demos that pass `loading` for good, so their roots keep `aria-busy` and their
 * bones keep pulsing. A demo that never lands and is missing here holds the wait below until the
 * page guard fails the route, rather than letting a scan race it.
 */
const STAYS_LOADING = ["reveal-refetch", "reveal-plain-children", "reveal-markers"]
  .map((id) => `[data-demo-frame][aria-labelledby="${id}"]`)
  .join(", ");

/**
 * Waits until no SkeletonReveal on the page will change again: every reveal has landed its
 * content, apart from the demos `STAYS_LOADING` names, no leaving pane is left, and no fade under
 * a reveal is still running. Reduced motion keeps a reveal's opacity fades, so text axe reads
 * mid-fade fails contrast, and the skeleton page's timed demos land their data while the scans
 * may be running. Once every condition holds it stays true, since nothing loads again without a
 * click. Only a running, finite animation on the document timeline counts: a pulse never ends,
 * and a scroll-driven animation stays running at rest.
 */
async function waitForSettledReveals(page: Page): Promise<void> {
  await page.waitForFunction(
    (staysLoading) =>
      [...document.querySelectorAll('[data-slot="skeleton-reveal"]')].every(
        (root) =>
          (root.getAttribute("aria-busy") !== "true" || root.closest(staysLoading) !== null) &&
          root.querySelector(":scope > [data-exiting]") === null &&
          !root
            .getAnimations({ subtree: true })
            .some(
              (animation) =>
                animation.playState === "running" &&
                animation.timeline instanceof DocumentTimeline &&
                animation.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY
            )
      ),
    STAYS_LOADING
  );
}

/**
 * An axe scan of the page. Frames stay out of the scan: the only framed
 * content, the block previews under /blocks/<block>/preview, is in ROUTES and checked as a route of
 * its own. Legacy mode runs one axe.run in the page, which honours iframes: false; the partial
 * runner descends into every frame whatever the options say. The frame element itself is still
 * checked. Keep every violating node. Generating selectors for thousands of passing nodes on the
 * chart page costs over a second locally, and the assertions read only violations.
 */
function axeScan(page: Page, rules: Record<string, { enabled: boolean }> = {}): AxeBuilder {
  return new AxeBuilder({ page })
    .options({ iframes: false, rules, resultTypes: ["violations"] })
    .setLegacyMode();
}

describe("every docs route", () => {
  const browser = launchSuiteBrowser();

  it("finds the pages to visit", () => {
    expect(ROUTES).toContain("/");
    expect(ROUTES).toContain("/components/button");
    expect(ROUTES.length).toBeGreaterThan(100);
  });

  // Five routes at once, each in a context of its own in the one browser: the project's
  // `maxConcurrency` bounds the pool, and no route shares state with another.
  it.concurrent.for(ROUTES)("renders %s without console errors and passes axe", async (route, { expect }) => {
    // axe-core opens a page of its own in the same context, so the page has an explicit one.
    // Reduced motion skips the chart entrances, whose mid-animation frames fail contrast. Waiting
    // for `[data-entering]` to clear races, because a chart below the fold starts its entrance
    // only when it scrolls into view, which can happen during the scan.
    const context = await browser().newContext({ viewport: DESKTOP_VIEWPORT, reducedMotion: "reduce" });
    const page = await context.newPage();
    const errors = collectPageErrors(page, {
      console: true,
      ignore: (message) => EXPECTED_MISSING.some((url) => message.location().url.endsWith(url)),
    });
    try {
      const response = await page.goto(`${docsBaseUrl()}${route}`, { waitUntil: "load" });
      expect(response?.status(), route).toBeLessThan(400);
      await waitForHydration(page, route);
      await waitForSettledReveals(page);
      // Each scan walks the whole page. Run a rule separately only where it has a subtree to
      // skip. Explicitly enabling the others includes landmark-unique despite its best-practice tag.
      const exclusions = await page.evaluate(
        (entries) =>
          entries.map(([rule, selectors]) => ({
            rule,
            selectors,
            separate: document.querySelector(selectors.join(",")) !== null,
          })),
        Object.entries(AXE_EXCLUSIONS_BY_RULE)
      );
      const rules = Object.fromEntries(
        exclusions.map(({ rule, separate }) => [rule, { enabled: !separate }])
      );
      const scans = [axeScan(page, rules).withTags(AXE_TAGS)];
      for (const { rule, selectors, separate } of exclusions) {
        if (separate) {
          scans.push(
            selectors.reduce((builder, selector) => builder.exclude(selector), axeScan(page).withRules(rule))
          );
        }
      }
      // The scans run one after another, because axe-core refuses to start a run while another is
      // in progress.
      const violations = [];
      for (const builder of scans) violations.push(...(await builder.analyze()).violations);
      expect(
        violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(" ")).join(", ")}`),
        route
      ).toEqual([]);
      expect(errors, route).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

// The sweep runs at 1280px, where no docs table is wider than the column. This block reruns two
// routes in narrower columns: at 320 CSS px, the width WCAG 1.4.10 Reflow names, which is narrower
// than any phone viewport the other suites use, and beside the open sidebar. It also checks that
// the fonts page keeps its table at 1280.
const REFLOW_VIEWPORT = { width: 320, height: 844 } as const;

/** A window at which the open sidebar leaves the content column about 430px wide. */
const SIDEBAR_VIEWPORT = { width: 768, height: 1024 } as const;

describe("a docs table and the width of its column", () => {
  const browser = launchSuiteBrowser();

  // Unit under test: a table's scroller, `DocsTable.Wrap`. Oracles: the heading the page author
  // wrote above the table names the scroller, a keyboard user scrolls it with ArrowRight, and
  // axe-core's `scrollable-region-focusable` finds every other scroller on the route reachable by
  // keyboard too. The test narrows the scroller itself, so the check does not depend on how wide
  // the table happens to be.
  it("names the scroller under Parts by role on /handbook/tokens and scrolls it by keyboard", async () => {
    const route = "/handbook/tokens";
    const page = await browser().newPage({ viewport: REFLOW_VIEWPORT, reducedMotion: "reduce" });
    try {
      await page.goto(`${docsBaseUrl()}${route}`, { waitUntil: "load" });
      await waitForHydration(page, route);
      const scroller = page.getByRole("group", { name: "Parts by role", exact: true });
      expect(await scroller.getByRole("table").count()).toBe(1);
      // The named group must be the table's own scroller, not an ancestor of it.
      expect(await scroller.evaluate((element) => getComputedStyle(element).overflowX)).toBe("auto");
      // `focus()` also lands on tabindex -1, which Tab skips.
      expect(await scroller.getAttribute("tabindex")).toBe("0");
      await scroller.evaluate((element) => {
        element.style.maxWidth = "160px";
      });
      await scroller.focus();
      expect(await isFocused(scroller)).toBe(true);
      expect(await scroller.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
      expect(await scroller.evaluate((element) => element.scrollLeft)).toBe(0);
      await page.keyboard.press("ArrowRight");
      // The browser scrolls after the trusted keydown resolves.
      await expect.poll(() => scroller.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
      const { violations } = await axeScan(page).withRules("scrollable-region-focusable").analyze();
      expect(violations.flatMap(({ nodes }) => nodes.map((node) => node.target.join(" ")))).toEqual([]);
    } finally {
      await page.context().close();
    }
  });

  // Unit under test: `BrandSiteFontTable`, whose five columns need about 580px. Oracles: in a
  // narrower column, the heading names a list of brands in place of the table's scroller; the
  // TrøndelagKraft entry shows every field the brand site's fonts were recorded with, Headings and
  // License included, which the clipped table hid (#1236); the page does not scroll sideways; and
  // axe-core's `scrollable-region-focusable` finds every scroller on the route reachable by
  // keyboard. At 768px the open sidebar narrows the column, so the switch must follow the column,
  // not the window.
  it.for([REFLOW_VIEWPORT, SIDEBAR_VIEWPORT])(
    "lists the brand sites on /foundations/fonts at $width px instead of the table",
    async (viewport) => {
      const route = "/foundations/fonts";
      const heading = "Fonts on the brand sites";
      const page = await browser().newPage({ viewport, reducedMotion: "reduce" });
      try {
        await page.goto(`${docsBaseUrl()}${route}`, { waitUntil: "load" });
        await waitForHydration(page, route);
        const list = page.getByRole("list", { name: heading, exact: true });
        expect(await list.isVisible()).toBe(true);
        expect(await list.getByRole("listitem").count()).toBe(3);
        expect(await page.getByRole("group", { name: heading, exact: true }).count()).toBe(0);
        const entry = list.getByRole("listitem").filter({ hasText: "TrøndelagKraft" });
        // In document order, so each label must come right before its value.
        const fields = entry.getByRole("term").or(entry.getByRole("definition"));
        expect(await fields.allTextContents()).toEqual([
          "Site",
          "trondelagkraft.no/strom/",
          "Body",
          "Museo Sans (body text, h4, h6, inputs)",
          "Headings",
          "Mohr (h1 to h3, forms)",
          "License",
          "Commercial. Museo Sans is by exljbris and Mohr by Latinotype. styleguide.fjordkraft.no serves both.",
        ]);
        // Headings and License, with their values.
        for (const index of [4, 5, 6, 7]) {
          expect(await fields.nth(index).isVisible()).toBe(true);
        }
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
          )
        ).toBe(true);
        const { violations } = await axeScan(page).withRules("scrollable-region-focusable").analyze();
        expect(violations.flatMap(({ nodes }) => nodes.map((node) => node.target.join(" ")))).toEqual([]);
      } finally {
        await page.context().close();
      }
    }
  );

  // Unit under test: `BrandSiteFontTable` in a column wide enough for its five columns. Oracle: the
  // heading names the table's scroller, which shows the table, and no list.
  it("shows the brand sites table on /foundations/fonts in the desktop column", async () => {
    const route = "/foundations/fonts";
    const heading = "Fonts on the brand sites";
    const page = await browser().newPage({ viewport: DESKTOP_VIEWPORT, reducedMotion: "reduce" });
    try {
      await page.goto(`${docsBaseUrl()}${route}`, { waitUntil: "load" });
      await waitForHydration(page, route);
      const scroller = page.getByRole("group", { name: heading, exact: true });
      expect(await scroller.isVisible()).toBe(true);
      expect(await scroller.getByRole("table").isVisible()).toBe(true);
      expect(await page.getByRole("list", { name: heading, exact: true }).count()).toBe(0);
    } finally {
      await page.context().close();
    }
  });
});
