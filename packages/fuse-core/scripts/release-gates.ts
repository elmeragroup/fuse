import { runCommand } from "./run-command.ts";

/**
 * The scripts every published renderer defines and its release-pack adapter reruns against the
 * exact tarball before publication: the package's own pack checks, then its packed consumers. A
 * public package that lacks one fails its own publish attempt (`scripts/release-attempt.ts`) before
 * the engine call, and the other packages are still attempted. Every gate also runs in the merge
 * `ci:checks` graph, which `test/merge-task-graph.test.mjs` checks.
 */
export const PUBLISH_GATES = ["package:check", "test:packed-consumer"] as const;

/**
 * The script every published renderer defines to install, with their system dependencies, the
 * Playwright browsers its `test:packed-consumer` gate launches and no others. The publish workflow
 * runs it for each releasing package, so a browser one package does not test cannot stop another's
 * release.
 */
export const PACKED_BROWSER_INSTALL = "install:packed-browsers";

/** Runs each publish gate in `packageRoot`, in order. The first failing gate throws. */
export function runPublishGates(packageRoot: string): void {
  for (const script of PUBLISH_GATES) {
    runCommand("pnpm", ["run", script], packageRoot);
  }
}
