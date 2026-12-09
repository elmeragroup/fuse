import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { onTestFinished } from "vitest";

// Throwaway checkouts for the release CLI's tests: a pnpm workspace holding fuse and fuse-effect.

/** The React renderer's package name. */
export const FUSE = "@elmeragroup/fuse";
/** The Effect UI renderer's package name. */
export const FUSE_EFFECT = "@elmeragroup/fuse-effect";
/** A full commit SHA of elmeragroup/fuse, the checked commit of every case. */
export const SHA = "699f103fc1dabe48cd1bdc48c85e446e68016395";

/**
 * How a throwaway checkout writes one package: its name, its manifest version (none for `null`),
 * its `scripts` field (the gates and a browser install of `exit 0` unless given), whether it ships
 * a pack adapter, and whether its manifest sets `"private": true` (for fuse only, false unless
 * given).
 * @typedef {{ name?: string, version?: string | null, scripts?: unknown, adapter?: boolean, private?: boolean }} PackageSpec
 */

/** The scripts of a package that can publish, with `browsers` as its browser install. */
export const readyScripts = (browsers = "exit 0") => ({
  build: "",
  "package:check": "",
  "test:packed-consumer": "",
  "install:packed-browsers": browsers,
});

/**
 * A throwaway checkout holding fuse, public unless its spec says otherwise, and fuse-effect, each
 * publishable unless the options say otherwise. It is removed when the test finishes.
 * @param {"public" | "private"} fuseEffect
 * @param {{ fuse?: PackageSpec, fuseEffect?: PackageSpec }} [options]
 */
export function checkout(fuseEffect, options = {}) {
  const root = mkdtempSync(join(tmpdir(), "release-package-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - packages/*\n");
  /** @type {Array<[string, "public" | "private", { name: string, version: string }, PackageSpec]>} */
  const packages = [
    [
      "fuse",
      options.fuse?.private === true ? "private" : "public",
      { name: FUSE, version: "0.2.0" },
      options.fuse ?? {},
    ],
    ["fuse-effect", fuseEffect, { name: FUSE_EFFECT, version: "0.1.0" }, options.fuseEffect ?? {}],
  ];
  for (const [directoryName, visibility, defaults, spec] of packages) {
    const directory = join(root, "packages", directoryName);
    mkdirSync(join(directory, "scripts"), { recursive: true });
    /** @type {Record<string, unknown>} */
    const manifest = { name: spec.name ?? defaults.name };
    const version = spec.version === undefined ? defaults.version : spec.version;
    if (version !== null) manifest.version = version;
    manifest.scripts = spec.scripts === undefined ? readyScripts() : spec.scripts;
    if (spec.adapter ?? true) {
      writeFileSync(join(directory, "scripts/release-pack.ts"), "export const pack = () => {};\n");
    }
    if (visibility === "private") manifest.private = true;
    writeFileSync(join(directory, "package.json"), JSON.stringify(manifest));
  }
  return root;
}
