import { readFileSync } from "node:fs";

import { runCommand } from "@elmeragroup/fuse-core/scripts/run-command";
import { packTarball } from "@elmeragroup/fuse-core/scripts/tarball";
import type { ReleaseIntent } from "@elmeragroup/internal/release";

import { buildPackage } from "./build";
import { packageRootFromScript } from "./paths";
import { withoutReleaseCredentials } from "./release-credentials";

const packageRoot = packageRootFromScript(import.meta.url);

/**
 * Gates rerun against the exact tarball before publication. The merge suite supplies
 * the theme contract; `test:packed-consumer` includes the packed Next App Router and Vite
 * consumer fixtures. Every gate also runs in the merge `ci:checks` graph, which
 * `test/merge-task-graph.test.mjs` checks.
 */
export const PUBLISH_GATES = ["package:check", "test:packed-consumer"] as const;

/**
 * Builds the package with the release intent written into its publish manifest, packs it, and
 * runs the publish gates against the packed tarball, then returns its bytes. `dist/` is
 * rebuildable output, so no restoration is needed. The build and gates install and run
 * dependency code, so they run without the publish credentials; the engine captured its GitHub
 * token before calling this, and npm requests its OIDC token only after it returns.
 */
export function pack(intent: ReleaseIntent): Uint8Array {
  return withoutReleaseCredentials(() => {
    buildPackage(packageRoot, intent);
    const tarball = packTarball(packageRoot);
    for (const script of PUBLISH_GATES) {
      runCommand("pnpm", ["run", script], packageRoot);
    }
    return readFileSync(tarball);
  });
}
