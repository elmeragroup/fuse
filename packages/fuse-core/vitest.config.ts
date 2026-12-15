import { defineConfig } from "vitest/config";

/**
 * A hang guard, not a budget, as fuse's projects have: the phone editor's property suites ran past
 * Vitest's 5 s test default on a loaded machine in fuse. An awaited hang still fails here.
 */
const HANG_GUARD = 30_000;

export default defineConfig({
  test: {
    // The name `--project unit` selects, so AGENTS.md's `vitest related <files> --run --project unit`
    // runs in every package.
    name: "unit",
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    environment: "node",
    // Oslo has an offset and summer time, as fuse's unit project runs, so no chart result depends on
    // the machine's zone. The d3 fixtures replay their dates in Los Angeles themselves. TZ is read
    // per process, so the files run in forks, never in threads that would share the runner's zone.
    env: { TZ: "Europe/Oslo" },
    pool: "forks",
    testTimeout: HANG_GUARD,
    hookTimeout: HANG_GUARD,
  },
});
