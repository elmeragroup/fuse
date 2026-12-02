import { defineConfig } from "vitest/config";

/**
 * The Vitest config of the host fixtures: static-theme and the Next Pages, React Router and
 * TanStack Start apps. Each fixture's `vitest.config.ts` re-exports it. The `unit` project runs the
 * Node files; the `browser` project runs the first-paint suites against the server the fixture's own
 * `test/global-setup.ts` starts. Docs-agnostic on purpose, like `suite-browser.ts`.
 */
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "unit",
          include: ["test/**/*.test.ts"],
          exclude: ["**/*.browser.test.*"],
          testTimeout: 30_000,
          hookTimeout: 60_000,
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "browser",
          include: ["test/**/*.browser.test.ts"],
          globalSetup: ["test/global-setup.ts"],
          testTimeout: 30_000,
          hookTimeout: 60_000,
          fileParallelism: false,
        },
      },
    ],
  },
});
