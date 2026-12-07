import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

import { parseWorkspaceManifest, publishedManifest } from "../scripts/manifest.ts";
import type { WorkspaceManifest } from "../scripts/manifest.ts";

// Unit under test: the published manifest the build writes (scripts/manifest.ts). Oracle: the
// fields the release engine reads back from a packed archive before it publishes, the name,
// version and `elmeraRelease { commit, channel }`, written out as literals, and npm's rule that a
// manifest with `"private": true` never publishes.

const COMMIT = "0123456789abcdef0123456789abcdef01234567";

// The workspace manifest in each of its two states, with a version of its own, so neither test
// depends on whether the live manifest is still private.
const { private: _private, ...live } = parseWorkspaceManifest(
  readFileSync(new URL("../package.json", import.meta.url), "utf8")
);
const PUBLIC: WorkspaceManifest = { ...live, version: "0.4.0" };
const PRIVATE: WorkspaceManifest = { ...PUBLIC, private: true };

it("stamps a release build with the engine's identity and leaves private out of a public workspace's", () => {
  const published = publishedManifest(PUBLIC, {
    version: "0.4.1-canary.3",
    commit: COMMIT,
    channel: "canary",
  });
  expect(published).toMatchObject({
    name: "@elmeragroup/fuse-effect",
    version: "0.4.1-canary.3",
    elmeraRelease: { commit: COMMIT, channel: "canary" },
    publishConfig: { access: "public" },
  });
  expect(published).not.toHaveProperty("private");
});

it("keeps a local build unstamped at the workspace version, and private while the workspace is", () => {
  const published = publishedManifest(PRIVATE);
  expect(published).toMatchObject({ version: "0.4.0", private: true });
  expect(published).not.toHaveProperty("elmeraRelease");
});
