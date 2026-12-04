import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import type { BrowserCommand } from "vitest/node";

const APP = fileURLToPath(new URL("..", import.meta.url));

/**
 * The command that serves the app's `index.html` through the app's own `vite.config.ts`, loaded
 * from disk, so a test reads the first-paint HTML the dev server and the build write. Vitest's
 * config copies the app's config without its plugins, so a test page alone never sees them. It
 * runs in the Vitest server.
 */
export const firstPaintCommands = {
  servedIndexHtml: (async () => {
    const server = await createServer({
      root: APP,
      configFile: `${APP}vite.config.ts`,
      configLoader: "runner",
      appType: "custom",
      logLevel: "silent",
      server: { middlewareMode: true, hmr: false, ws: false },
      optimizeDeps: { noDiscovery: true, include: [] },
    });
    try {
      return await server.transformIndexHtml("/", await readFile(`${APP}index.html`, "utf8"));
    } finally {
      await server.close();
    }
  }) satisfies BrowserCommand<[]>,
};
