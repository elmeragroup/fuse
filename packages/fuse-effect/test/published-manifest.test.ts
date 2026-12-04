import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

import { parseWorkspaceManifest, publishedManifest } from "../scripts/manifest.ts";

// Unit under test: the published manifest the build writes (scripts/manifest.ts). Oracle: the
// fields the release engine reads back from a packed archive before it publishes, the name,
// version and `elmeraRelease { commit, channel }`, written out as literals, and npm's rule that a
// manifest with `"private": true` never publishes.

const COMMIT = "0123456789abcdef0123456789abcdef01234567";

const WORKSPACE = readFileSync(new URL("../package.json", import.meta.url), "utf8");
const PRIVATE_LINE = /^ {2}"private": true,\n/mu;

it("stamps a release build with the engine's identity and drops private once the workspace does", () => {
  // The fixture drops a line that must be there, or it would test the private manifest twice.
  expect(WORKSPACE).toMatch(PRIVATE_LINE);
  const published = publishedManifest(parseWorkspaceManifest(WORKSPACE.replace(PRIVATE_LINE, "")), {
    version: "0.1.0-canary.3",
    commit: COMMIT,
    channel: "canary",
  });
  expect(published).toMatchObject({
    name: "@elmeragroup/fuse-effect",
    version: "0.1.0-canary.3",
    elmeraRelease: { commit: COMMIT, channel: "canary" },
    publishConfig: { access: "public" },
  });
  expect(published).not.toHaveProperty("private");
});

it("keeps a local build unstamped and private while the workspace manifest is", () => {
  const published = publishedManifest(parseWorkspaceManifest(WORKSPACE));
  expect(published).toMatchObject({ version: "0.0.0", private: true });
  expect(published).not.toHaveProperty("elmeraRelease");
});
