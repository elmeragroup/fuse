import { cpSync, mkdtempDisposableSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { packedFlagsFailure } from "./flags.ts";

const vendored = join(dirname(fileURLToPath(import.meta.url)), "../src/flags");

// Unit under test: the packed flag check both renderers' pack gates run. Oracle: core's vendored
// `src/flags` folder, the inventory a tarball must carry whole, copied with one file removed.
describe("packedFlagsFailure", () => {
  it.each([
    ["the whole inventory", undefined, undefined],
    ["a tarball without one flag", "SE.svg", /Expected 249 two-letter flag SVGs, found 248/u],
    ["a tarball without the license", "LICENSE", /missing LICENSE/u],
    ["a tarball without the provenance", "PROVENANCE.md", /missing PROVENANCE\.md/u],
  ])("checks %s", (_name, removed, failure) => {
    using scratch = mkdtempDisposableSync(join(tmpdir(), "fuse-core-flags-"));
    cpSync(vendored, join(scratch.path, "core/flags"), { recursive: true });
    if (removed !== undefined) rmSync(join(scratch.path, "core/flags", removed));
    const result = packedFlagsFailure(scratch.path);
    if (failure === undefined) {
      expect(result).toBeUndefined();
    } else {
      expect(result).toMatch(failure);
    }
  });
});
