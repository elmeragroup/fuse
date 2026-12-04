/**
 * Unit under test: the docs sheet, which compiles core's recipe classes only while `globals.css`
 * sources core. Oracle: core's switch recipe, whose default track is 18.4px tall through an
 * arbitrary-value class; an uncompiled class leaves the track at its content's height.
 */
import { describe, expect, it } from "vitest";

import { DESKTOP_VIEWPORT, waitForDocsShellHydration } from "./demo-page";
import { docsBaseUrl } from "./docs-server";
import { launchSuiteBrowser } from "./suite-browser";

describe("core's recipe classes in the docs sheet", () => {
  const browser = launchSuiteBrowser();

  it("draws the default Switch track 18.4px tall on the Switch page", async () => {
    const page = await browser().newPage({ viewport: DESKTOP_VIEWPORT });
    await page.goto(new URL("/components/switch", docsBaseUrl()).href);
    await waitForDocsShellHydration(page);
    const track = page.locator('[data-slot="switch"][data-size="default"]').first();
    const height = await track.evaluate((element) => element.getBoundingClientRect().height);
    // Layout rounds 18.4px to the engine's subpixel grid, such as 18.390625px in Chromium.
    expect(Math.abs(height - 18.4)).toBeLessThan(0.05);
    await page.context().close();
  });
});
