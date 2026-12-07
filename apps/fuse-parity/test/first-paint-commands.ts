import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import type { BrowserCommand } from "vitest/node";

/** The app's page as served: its navigation response, and what it draws for its two Save buttons. */
export type ServedApp = {
  readonly html: string;
  readonly primary: string;
  readonly effect: string;
  readonly react: string;
};

const APP = fileURLToPath(new URL("..", import.meta.url));

/**
 * The command that serves the app through its own `vite.config.ts`, loaded from disk, so a test
 * reads the page the dev server writes. Vitest's config copies the app's config without its
 * plugins, so a test page alone never sees them. It runs in the Vitest server.
 */
export const firstPaintCommands = {
  /**
   * Starts the app's dev server through its own `vite.config.ts`, opens its `index.html` in a page
   * of the test's browser, and returns the navigation response's HTML, the fills of both
   * renderers' Save buttons and the document's `--primary`. The page's mount points, script tag, stylesheet and `<html>` stamp are the app's
   * own, so dropping any of them leaves a button missing or unfilled.
   */
  servedApp: (async (context) => {
    const server = await createServer({
      root: APP,
      configFile: `${APP}vite.config.ts`,
      configLoader: "runner",
      logLevel: "silent",
      // Its own cache, apart from the one Vitest optimizes the test pages into.
      cacheDir: `${APP}node_modules/.vite/app-check`,
      server: { host: "127.0.0.1", port: 0, hmr: false },
    });
    try {
      await server.listen();
      const url = server.resolvedUrls?.local[0];
      if (url === undefined) throw new Error("The app's dev server reports no local URL");
      const page = await context.context.newPage();
      try {
        const response = await page.goto(url);
        if (response === null) throw new Error("The app's page sent no response");
        const html = await response.text();
        const effect = page.getByRole("button", { name: "Save", exact: true });
        const react = page.getByRole("button", { name: "Save (React)", exact: true });
        // Inside the test's hang guard, so a missing button fails on its locator.
        await effect.waitFor({ timeout: 15_000 });
        await react.waitFor({ timeout: 15_000 });
        const fill = async (button: typeof effect) =>
          button.evaluate((element) => getComputedStyle(element).backgroundColor);
        const primary = await page.evaluate(() => {
          const probe = document.createElement("div");
          probe.style.backgroundColor = "var(--primary)";
          document.body.append(probe);
          const color = getComputedStyle(probe).backgroundColor;
          probe.remove();
          return color;
        });
        return { html, primary, effect: await fill(effect), react: await fill(react) } satisfies ServedApp;
      } finally {
        await page.close();
      }
    } finally {
      await server.close();
    }
  }) satisfies BrowserCommand<[]>,
};
