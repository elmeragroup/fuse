import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    projects: [
      {
        extends: true,
        test: {
          // The CLI run in process against an in-memory Azure on the test clock: no network, no sleeps.
          name: "unit",
          include: ["test/**/*.test.ts"],
        },
      },
    ],
  },
});
