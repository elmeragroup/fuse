import { readFileSync } from "node:fs";

import { withoutReleaseCredentials } from "@elmeragroup/fuse-core/scripts/release-credentials";
import { runPublishGates } from "@elmeragroup/fuse-core/scripts/release-gates";
import type { ReleaseStamp } from "@elmeragroup/fuse-core/scripts/release-stamp";
import { packTarball } from "@elmeragroup/fuse-core/scripts/tarball";

import { buildPackage } from "./build.ts";
import { packageRoot } from "./manifest.ts";

/**
 * Builds the package with the release intent written into its published manifest, packs it, and
 * runs the publish gates (`release-gates.ts` in core) against the packed tarball, then returns its
 * bytes. `package:check` checks the tarball and its manifest; `test:packed-consumer` installs it
 * from the registry into a consumer and drives its page in Chromium and WebKit. `dist/` is
 * rebuildable output, so nothing is restored. The build and gates install and run dependency code,
 * so they run without the publish credentials; the engine captured its GitHub token before calling
 * this, and npm requests its OIDC token only after it returns.
 *
 * @param intent - The release the engine records. The engine's `ReleaseIntent` satisfies
 * `ReleaseStamp`; the package does not depend on the engine, whose own `effect` would sit beside
 * the kit's in its tree.
 * @returns The tarball's bytes.
 */
export function pack(intent: ReleaseStamp): Uint8Array {
  return withoutReleaseCredentials(() => {
    buildPackage(intent);
    const tarball = packTarball(packageRoot);
    runPublishGates(packageRoot);
    return readFileSync(tarball);
  });
}
