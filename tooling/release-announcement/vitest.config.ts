import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // The name `--project unit` selects, so AGENTS.md's `vitest related <files> --run --project unit`
    // runs in every package.
    name: "unit",
    include: ["test/**/*.test.ts"],
    environment: "node",
    // The CLI suites start Node processes and git, which take seconds under a loaded `pnpm check`.
    testTimeout: 60_000,
  },
});
