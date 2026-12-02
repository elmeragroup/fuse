import { describe, expect, it } from "vitest";

import {
  FIRST_PAINT_CASES,
  abortScriptRequests,
  collectThemeWarnings,
  expectDelayedMountKeepsBootstrap,
  expectDocumentDensity,
  expectFirstPaintWithoutReact,
  expectServedDocument,
  expectFixedDocumentBrand,
  expectTokenCanvas,
  holdScriptRequests,
  isThemeWarning,
  probeFirstPaint,
  seedStorage,
  waitForBootstrap,
} from "../../docs/test/host-first-paint";
import type { HostPage, OpenContext } from "../../docs/test/host-first-paint";
import { hostBaseUrl } from "../../docs/test/host-server";
import { launchSuiteBrowser } from "../../docs/test/suite-browser";
import { EXPECTED_BOOTSTRAP_MANIFEST, EXPECTED_FORCED_DARK_MANIFEST } from "./html";

const browser = launchSuiteBrowser();
const openContext: OpenContext = async (options) => await browser().newContext(options);

// The app renders `main` on the client only, so its presence means React ran.
function hostPage(pathname: string, manifest: HostPage["manifest"] = EXPECTED_BOOTSTRAP_MANIFEST): HostPage {
  return {
    url: `${hostBaseUrl()}${pathname}`,
    manifest,
    mountedSelector: "main",
    keptBootstrapScripts: 1,
  };
}

describe("static theme first paint with React blocked", () => {
  it("serves the bootstrap before paint and the module entry, and a render-blocking canvas stylesheet", async () => {
    await expectServedDocument(openContext, hostPage("/"));
  });

  it.each(FIRST_PAINT_CASES)(
    "$name sets brand, marker, manifest, and the matching canvas before the module bundle",
    async (firstPaintCase) => {
      await expectFirstPaintWithoutReact(openContext, hostPage("/"), "dense", firstPaintCase);
    }
  );

  it("stamps comfortable density on the isolated preview before React", async () => {
    const page = hostPage("/comfortable.html");
    const context = await browser().newContext({ colorScheme: "light" });
    const tab = await context.newPage();
    await tab.route("**/*", abortScriptRequests);
    await tab.goto(page.url, { waitUntil: "commit" });
    await waitForBootstrap(tab);

    const probe = await probeFirstPaint(tab, page.mountedSelector);
    expectFixedDocumentBrand(probe);
    expectDocumentDensity(probe, "comfortable");
    expect(probe.reactMounted).toBe(false);

    await context.close();
  });
});

describe("static theme delayed React mount", () => {
  it("preserves the bootstrap values then exercises the provider runtime", async () => {
    await expectDelayedMountKeepsBootstrap(openContext, hostPage("/"));
  });

  it("keeps a matching forced-dark configuration after delayed mount", async () => {
    const page = hostPage("/forced-dark.html", EXPECTED_FORCED_DARK_MANIFEST);
    const context = await browser().newContext({ colorScheme: "light" });
    await seedStorage(context, page.manifest.storageKey, "light");
    const tab = await context.newPage();
    const warnings = collectThemeWarnings(tab);
    const scripts = holdScriptRequests();
    await tab.route("**/*", scripts.handler);

    await tab.goto(page.url, { waitUntil: "commit" });
    await scripts.held;
    await waitForBootstrap(tab);

    const beforeReact = await probeFirstPaint(tab, page.mountedSelector);
    expect(beforeReact.dataTheme).toBe("dark");
    expect(beforeReact.manifest).toEqual(EXPECTED_FORCED_DARK_MANIFEST);
    expect(beforeReact.reactMounted).toBe(false);

    scripts.release();
    await tab.getByRole("heading", { name: "Static theme fixture" }).waitFor();

    const afterMount = await probeFirstPaint(tab, page.mountedSelector);
    expectFixedDocumentBrand(afterMount);
    expectDocumentDensity(afterMount, "dense");
    expect(afterMount.dataTheme).toBe("dark");
    expect(afterMount.manifest).toEqual(EXPECTED_FORCED_DARK_MANIFEST);
    expectTokenCanvas(afterMount);
    expect(afterMount.reactMounted).toBe(true);
    expect(warnings.filter((text) => isThemeWarning(text))).toEqual([]);

    await context.close();
  });
});
