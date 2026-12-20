import { playwright } from "@vitest/browser-playwright";
import { join } from "node:path";
import { defineConfig } from "vitest/config";

import { failureTraceCommands } from "../fuse/test/failure-trace-commands.ts";
import { keyCommands } from "../fuse/test/key-commands.ts";
import { mediaCommands } from "../fuse/test/media-commands.ts";
import { pointerCommands } from "../fuse/test/pointer-commands.ts";
import { effectSpecifiers } from "./test/effect-specifiers.ts";

/** The test iframe's size, as in Fuse's browser projects. */
const VIEWPORT = { width: 414, height: 896 } as const;

/**
 * Browser files whose output Chromium and WebKit must write alike: formatted text and hydration,
 * named by convention, as in Fuse's `browser-engines` project.
 */
const ENGINES_TESTS = "test/**/*.engines.browser.test.ts";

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
    "@tanstack/table-core",
    "@tanstack/table-core/store-reactivity-bindings",
    "clsx",
    "tailwind-merge",
    "tailwindcss",
    "tailwind-variants/lite",
  ],
};

/**
 * A browser project over `files`, in each of `engines`.
 *
 * @param name - The project's name.
 * @param files - Its `include` or `exclude` over the browser files.
 * @param engines - The engines it runs in.
 * @returns The project.
 */
function browserProject(
  name: string,
  files: { readonly include?: ReadonlyArray<string>; readonly exclude?: ReadonlyArray<string> },
  engines: ReadonlyArray<"chromium" | "webkit">
) {
  return {
    optimizeDeps: BROWSER_DEPS,
    test: {
      name,
      include: [...(files.include ?? ["test/**/*.browser.test.ts"])],
      exclude: [...(files.exclude ?? [])],
      setupFiles: ["../fuse/test/pointer-setup.ts", "../fuse/test/failure-capture-setup.ts"],
      browser: {
        enabled: true,
        headless: true,
        viewport: VIEWPORT,
        provider: playwright({ contextOptions: { viewport: VIEWPORT } }),
        instances: engines.map((browser) => ({ browser })),
        // Holds a key across calls, for the held-Enter guard, turns the wheel where the pointer
        // rests, for Select's scroll arrows, and emulates forced colors, as in Fuse's browser
        // projects.
        commands: { ...failureTraceCommands, ...keyCommands, ...pointerCommands, ...mediaCommands },
      },
    },
  };
}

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
      browserProject("browser", { exclude: [ENGINES_TESTS] }, ["chromium"]),
      // The server and each engine carry their own Intl data, and one differing space fails
      // hydration.
      browserProject("browser-engines", { include: [ENGINES_TESTS] }, ["chromium", "webkit"]),
    ],
  },
});
