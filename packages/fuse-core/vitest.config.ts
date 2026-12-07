import { defineConfig } from "vitest/config";

/**
 * A hang guard, not a budget, as fuse's projects have: the phone editor's property suites ran past
 * Vitest's 5 s test default on a loaded machine in fuse. An awaited hang still fails here.
 */
const HANG_GUARD = 30_000;

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    environment: "node",
    testTimeout: HANG_GUARD,
    hookTimeout: HANG_GUARD,
  },
});
