import { readFileSync } from "node:fs";

import { withoutReleaseCredentials } from "@elmeragroup/fuse-core/scripts/release-credentials";
import { runPublishGates } from "@elmeragroup/fuse-core/scripts/release-gates";
import { packTarball } from "@elmeragroup/fuse-core/scripts/tarball";
import type { ReleaseIntent } from "@elmeragroup/internal/release";

import { buildPackage } from "./build";
import { packageRootFromScript } from "./paths";

const packageRoot = packageRootFromScript(import.meta.url);

/**
 * Builds the package with the release intent written into its publish manifest, packs it, and
 * runs the publish gates (`release-gates.ts` in core) against the packed tarball, then returns its
 * bytes. The merge suite supplies the theme contract; Fuse's `test:packed-consumer` includes the
 * packed Next App Router and Vite consumer fixtures. `dist/` is
 * rebuildable output, so no restoration is needed. The build and gates install and run
 * dependency code, so they run without the publish credentials; the engine captured its GitHub
 * token before calling this, and npm requests its OIDC token only after it returns.
 */
export function pack(intent: ReleaseIntent): Uint8Array {
  return withoutReleaseCredentials(() => {
    buildPackage(packageRoot, intent);
    const tarball = packTarball(packageRoot);
    runPublishGates(packageRoot);
    return readFileSync(tarball);
  });
}
