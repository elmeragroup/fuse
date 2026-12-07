import { playwright } from "@vitest/browser-playwright";
import { defineConfig, mergeConfig } from "vitest/config";

import { pageSizeCommands } from "../../packages/fuse/test/page-size-commands.ts";
import { pointerCommands } from "../../packages/fuse/test/pointer-commands.ts";
import { firstPaintCommands } from "./test/first-paint-commands.ts";
import { artifactCommands, captureCommands } from "./test/looks/capture-commands.ts";
import viteConfig from "./vite.config.ts";

/** Fuse's browser projects' frame, so the oracle and the adapter lay out as in Fuse's own suites. */
const VIEWPORT = { width: 414, height: 896 } as const;

/** A hang guard, not a budget, as in `packages/fuse/vitest.config.ts`. */
const HANG_GUARD = 30_000;

/**
 * What `page-frame-setup.ts` calls in both projects, the parity record's writer, and the app's
 * `index.html` served through its own config.
 */
const browserCommands = {
  parkPointer: pointerCommands.parkPointer,
  ...pageSizeCommands,
  ...artifactCommands,
  ...firstPaintCommands,
};

/** The browser project's commands, and the screenshot and pixel-difference commands of the captures. */
const looksCommands = { ...browserCommands, ...captureCommands };

const optimizeDeps = {
  include: [
    "react",
    "react-dom",
    "react-dom/client",
    "react/jsx-runtime",
    "@elmeragroup/fuse > @base-ui/react",
    "axe-core",
    "@elmeragroup/fuse > clsx",
    "@elmeragroup/fuse > tailwind-merge",
    "@elmeragroup/fuse > tailwind-variants",
    // The consumer-class suite compiles a consumer's utilities in the page.
    "tailwindcss",
    "@elmeragroup/fuse-effect > @internationalized/string",
    "@elmeragroup/fuse-effect > clsx",
    "@elmeragroup/fuse-effect > tailwind-merge",
    "@elmeragroup/fuse-effect > tailwind-variants/lite",
    "effect/Cause",
    "effect/Effect",
    "effect/Exit",
    "effect/Fiber",
    "effect/Function",
    "effect/Layer",
    "effect/Option",
    "effect/Predicate",
    "effect/Schema",
    "effect/Stream",
    "effect/ui/Command",
    "effect/ui/Component",
    "effect/ui/Mount",
    "effect/ui/UiSchema",
    "effect/ui/View",
    "effect/ui/html/BrowserHost",
    "effect/ui/html/Html",
    "effect/ui/kit",
    "effect/ui/kit/ListNavigation",
    "effect",
  ],
};

export default mergeConfig(
  // The app's `<html>` stamp stays out of the test pages, which stamp and restore the document
  // themselves. `servedApp` loads the app's own config to serve the page.
  { ...viteConfig, plugins: [] },
  defineConfig({
    optimizeDeps,
    test: {
      testTimeout: HANG_GUARD,
      hookTimeout: HANG_GUARD,
      expect: { poll: { timeout: 10_000 } },
      projects: [
        {
          optimizeDeps,
          test: {
            name: "browser",
            include: ["test/**/*.browser.test.{ts,tsx}"],
            setupFiles: ["../../packages/fuse/test/page-frame-setup.ts"],
            browser: {
              enabled: true,
              headless: true,
              viewport: VIEWPORT,
              provider: playwright({ contextOptions: { viewport: VIEWPORT } }),
              instances: [{ browser: "chromium" }],
              commands: browserCommands,
            },
          },
        },
        {
          // Row C's capture: screenshots of React Fuse and the adapter side by side, with a pixel
          // difference per case, written to `.artifacts/looks`. It records, it does not gate, so
          // `test:browser` and `check` leave it out.
          optimizeDeps,
          test: {
            name: "looks",
            include: ["test/looks/*.capture.tsx"],
            browser: {
              enabled: true,
              headless: true,
              viewport: { width: 640, height: 720 },
              provider: playwright({ contextOptions: { viewport: { width: 640, height: 720 } } }),
              instances: [{ browser: "chromium" }, { browser: "webkit" }],
              commands: looksCommands,
            },
          },
        },
      ],
    },
  })
);
