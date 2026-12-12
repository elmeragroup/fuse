import { mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";

import { extractTarball, findTarball, packTarball } from "./tarball.ts";

it("restores the first version over the second without leaving two candidate packs", () => {
  using directory = mkdtempDisposableSync(join(tmpdir(), "fuse-pack-"));
  const root = directory.path;
  mkdirSync(join(root, "dist"));
  function pack(version: string) {
    const manifest = JSON.stringify({ name: "fixture", version });
    writeFileSync(join(root, "dist/package.json"), manifest);
    return packTarball(root);
  }

  const report = join(root, ".artifacts/api-extractor/chart.api.md");
  mkdirSync(dirname(report), { recursive: true });
  writeFileSync(report, "in progress");
  const first = pack("1.0.0");
  expect(readFileSync(report, "utf8")).toBe("in progress");
  const cached = readFileSync(first);
  pack("2.0.0");
  // Turbo overlays cached files without removing files written by another version.
  writeFileSync(first, cached);
  const restored = findTarball(root);
  const extracted = extractTarball(restored, root);
  expect(JSON.parse(readFileSync(join(extracted, "package.json"), "utf8"))).toMatchObject({
    version: "1.0.0",
  });
  writeFileSync(join(dirname(restored), "other.tgz"), cached);
  expect(() => findTarball(root)).toThrow("Expected exactly one tarball");
});

it("can read a pack from an archived revision with the original versioned layout", () => {
  using directory = mkdtempDisposableSync(join(tmpdir(), "fuse-archive-"));
  const artifacts = join(directory.path, ".artifacts");
  mkdirSync(artifacts);
  const old = join(artifacts, "elmeragroup-fuse-0.0.0.tgz");
  writeFileSync(old, "");
  expect(findTarball(directory.path)).toBe(old);
});
