import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

/** The test iframe's size, as in Fuse's browser projects. */
const VIEWPORT = { width: 414, height: 896 } as const;

/** A hang guard, not a budget, as in `packages/fuse/vitest.config.ts`. */
const HANG_GUARD = 30_000;

export default defineConfig({
  test: {
    testTimeout: HANG_GUARD,
    hookTimeout: HANG_GUARD,
    projects: [
      {
        test: {
          name: "unit",
          include: ["test/**/*.test.ts"],
          exclude: ["test/**/*.browser.test.ts"],
          environment: "node",
        },
      },
      {
        optimizeDeps: {
          include: [
            "axe-core",
            "effect",
            "effect/Effect",
            "effect/Fiber",
            "effect/Layer",
            "effect/Option",
            "effect/Schema",
            "effect/ui/html/BrowserHost",
            "effect/ui/html/Html",
            "effect/ui/kit",
            "effect/ui/Component",
            "effect/ui/Mount",
            "effect/ui/UiSchema",
            "effect/ui/Validation",
            "effect/ui/View",
            "@internationalized/string",
            "clsx",
            "tailwind-merge",
            "tailwind-variants/lite",
          ],
        },
        test: {
          name: "browser",
          include: ["test/**/*.browser.test.ts"],
          browser: {
            enabled: true,
            headless: true,
            viewport: VIEWPORT,
            provider: playwright({ contextOptions: { viewport: VIEWPORT } }),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
