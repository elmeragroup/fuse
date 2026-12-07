import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

import { keyCommands } from "../fuse/test/key-commands.ts";
import { pointerCommands } from "../fuse/test/pointer-commands.ts";

/** The test iframe's size, as in Fuse's browser projects. */
const VIEWPORT = { width: 414, height: 896 } as const;

/** A hang guard, not a budget, as in `packages/fuse/vitest.config.ts`. */
const HANG_GUARD = 30_000;

/** The modules the browser project loads, prebundled so a first import does not reload the page. */
const BROWSER_DEPS = {
  include: [
    "axe-core",
    "effect",
    "effect/Cause",
    "effect/Deferred",
    "effect/Effect",
    "effect/Exit",
    "effect/Fiber",
    "effect/Function",
    "effect/Layer",
    "effect/Option",
    "effect/Predicate",
    "effect/Schema",
    "effect/Stream",
    "effect/ui/html/BrowserHost",
    "effect/ui/html/Html",
    "effect/ui/kit",
    "effect/ui/kit/ListNavigation",
    "effect/ui/kit/Positioning",
    "effect/ui/Command",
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
};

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
        optimizeDeps: BROWSER_DEPS,
        test: {
          name: "browser",
          include: ["test/**/*.browser.test.ts"],
          browser: {
            enabled: true,
            headless: true,
            viewport: VIEWPORT,
            provider: playwright({ contextOptions: { viewport: VIEWPORT } }),
            instances: [{ browser: "chromium" }],
            // Holds a key across calls, for the held-Enter guard, and turns the wheel where the pointer
            // rests, for Select's scroll arrows, as in Fuse's browser projects.
            commands: { ...keyCommands, ...pointerCommands },
          },
        },
      },
    ],
  },
});
