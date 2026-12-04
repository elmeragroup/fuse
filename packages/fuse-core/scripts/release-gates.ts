import { runCommand } from "./run-command.ts";

/**
 * The scripts every published renderer defines and its release-pack adapter reruns against the
 * exact tarball before publication: the package's own pack checks, then its packed consumers. The
 * release CLI (`scripts/release.ts`) refuses to select a public package that lacks one. Every gate
 * also runs in the merge `ci:checks` graph, which `test/merge-task-graph.test.mjs` checks.
 */
export const PUBLISH_GATES = ["package:check", "test:packed-consumer"] as const;

/** Runs each publish gate in `packageRoot`, in order. The first failing gate throws. */
export function runPublishGates(packageRoot: string): void {
  for (const script of PUBLISH_GATES) {
    runCommand("pnpm", ["run", script], packageRoot);
  }
}
