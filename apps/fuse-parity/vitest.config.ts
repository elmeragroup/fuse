import { playwright } from "@vitest/browser-playwright";
import { join } from "node:path";
import { defineConfig, mergeConfig } from "vitest/config";

import { effectSpecifiers, packageSpecifiers } from "../../packages/fuse-effect/test/effect-specifiers.ts";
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
 * The frame and pointer commands for both projects, the parity record's writer, and the app's
 * `index.html` served through its own config.
 */
const browserCommands = {
  parkPointer: pointerCommands.parkPointer,
  ...pageSizeCommands,
  ...artifactCommands,
  ...firstPaintCommands,
};

/**
 * The browser project's commands, the screenshot and pixel-difference commands of the captures, and
 * the pointer's press, release and move, which hold a drag for a shot.
 */
const looksCommands = {
  ...browserCommands,
  ...captureCommands,
  pointerDown: pointerCommands.pointerDown,
  pointerUp: pointerCommands.pointerUp,
  movePointerTo: pointerCommands.movePointerTo,
};

// Match the renderer build inputs. Parity imports the helpers alongside the renderers'
// browser cases, but only this app's own browser cases run here.
const rendererSources = (path: string) => ({
  directory: join(import.meta.dirname, "../../packages", path),
  exclude: ["**/*.browser.test.*"],
});

const optimizeDeps = {
  include: [
    "react",
    "react-dom",
    "react-dom/client",
    "react/jsx-runtime",
    // Every Base UI module React Fuse imports, read when the config loads, so a React fixture that
    // reaches a new one cannot make Vite optimize again mid-run and reload the running file.
    ...packageSpecifiers([rendererSources("fuse/src")], "@base-ui/react").map(
      (specifier) => `@elmeragroup/fuse > ${specifier}`
    ),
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
    // The DataTable engines: TanStack's React adapter for the oracles, its core for Fuse for Effect UI.
    "@tanstack/react-table",
    "@elmeragroup/fuse-effect > @tanstack/table-core",
    "@elmeragroup/fuse-effect > @tanstack/table-core/store-reactivity-bindings",
    // Every `effect` module the two renderers' Effect sources, this app and its tests import, read
    // when the config loads, so a component's new import needs no edit here.
    ...effectSpecifiers([
      join(import.meta.dirname, "../../packages/fuse-effect/src"),
      rendererSources("fuse-effect/test"),
      join(import.meta.dirname, "src"),
      join(import.meta.dirname, "test"),
    ]),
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
            setupFiles: [
              "../../packages/fuse/test/page-frame-setup.ts",
              "../../packages/fuse/test/pointer-setup.ts",
              "./test/teardown-setup.ts",
            ],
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
            setupFiles: ["./test/teardown-setup.ts"],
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
