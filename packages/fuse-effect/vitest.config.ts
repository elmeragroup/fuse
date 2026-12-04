import { playwright } from "@vitest/browser-playwright";
import { join } from "node:path";
import { defineConfig } from "vitest/config";

import { keyCommands } from "../fuse/test/key-commands.ts";
import { mediaCommands } from "../fuse/test/media-commands.ts";
import { pointerCommands } from "../fuse/test/pointer-commands.ts";
import { effectSpecifiers } from "./test/effect-specifiers.ts";

/** The test iframe's size, as in Fuse's browser projects. */
const VIEWPORT = { width: 414, height: 896 } as const;

/** A hang guard, not a budget, as in `packages/fuse/vitest.config.ts`. */
const HANG_GUARD = 30_000;

/**
 * The modules the browser project loads, prebundled so a first import does not reload the page.
 * The `effect` modules are the ones the sources and tests import, read when the config loads, so a
 * component's new import needs no edit here.
 */
const BROWSER_DEPS = {
  include: [
    "axe-core",
    "effect",
    ...effectSpecifiers([join(import.meta.dirname, "src"), join(import.meta.dirname, "test")]),
    "@internationalized/string",
    "clsx",
    "tailwind-merge",
    "tailwindcss",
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
            // Holds a key across calls, for the held-Enter guard, turns the wheel where the pointer
            // rests, for Select's scroll arrows, and emulates forced colors, as in Fuse's browser
            // projects.
            commands: { ...keyCommands, ...pointerCommands, ...mediaCommands },
          },
        },
      },
    ],
  },
});
