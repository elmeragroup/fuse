import * as Schema from "effect/Schema";
// The pack gate. It reads the packed tarball alone: its manifest, the files that manifest exports,
// core inlined under `core/`, core's flag inventory, the notices, and what publint and attw report. The packed gate,
// `packed-consumer.ts`, installs the same tarball into a consumer and drives its page, so it checks
// what a consumer sees at runtime and leaves the tarball's layout to this one.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempDisposableSync, readdirSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { packedFlagsFailure } from "@elmeragroup/fuse-core/scripts/flags";
import { runCommand } from "@elmeragroup/fuse-core/scripts/run-command";
import { coreInliningFailure } from "@elmeragroup/fuse-core/scripts/source-closure";
import { extractTarball, findTarball } from "@elmeragroup/fuse-core/scripts/tarball";

import { sourceClosure } from "./entries.ts";
import { manifest, packageRoot } from "./manifest.ts";
import { noticeFailure } from "./notices.ts";

/** The packed manifest's fields this gate reads. */
const PackedManifest = Schema.Struct({
  name: Schema.String,
  publishConfig: Schema.Struct({ access: Schema.Literal("public") }),
  // npm's provenance check refuses a package whose repository is not the one that publishes it.
  repository: Schema.Struct({
    url: Schema.Literal("git+https://github.com/elmeragroup/fuse.git"),
    directory: Schema.Literal("packages/fuse-effect"),
  }),
  exports: Schema.Record(
    Schema.String,
    Schema.Union([Schema.String, Schema.Struct({ types: Schema.String, import: Schema.String })])
  ),
});

/** The export keys that name stylesheets and SVG files, which attw cannot resolve as JS entries. */
const ASSET_EXPORTS = Object.entries(manifest.exports)
  .filter(([, target]) => Schema.is(Schema.String)(target))
  .map(([key]) => key.replace(/^\.\//u, ""));

/**
 * Where a workspace export's target lands in the tarball, written out from the layout rather than
 * read from the build: a `src/<name>.ts` entry builds to `<name>.js` and `<name>.d.ts` at the
 * package root, a `dist/` file is published from the root, and a `src/` stylesheet keeps its path.
 */
function expectedTargets(
  source: (typeof manifest.exports)[string]
): string | { readonly types: string; readonly import: string } {
  if (!Schema.is(Schema.String)(source)) {
    const name = /^\.\/src\/([a-z-]+)\.ts$/u.exec(source.import)?.[1];
    if (name === undefined) throw new Error(`Workspace export ${source.import} is no src/<name>.ts entry`);
    return { types: `./${name}.d.ts`, import: `./${name}.js` };
  }
  if (source.startsWith("./dist/")) return `./${source.slice("./dist/".length)}`;
  if (source.startsWith("./src/") && source.endsWith(".css")) return `./${source.slice("./src/".length)}`;
  throw new Error(`Workspace export ${source} has no published place`);
}

/** Fails unless the packed manifest names this package, resolves every pin, and points each export at a packed file. */
function checkManifest(extracted: string): void {
  const text = readFileSync(join(extracted, "package.json"), "utf8");
  const packed = Schema.decodeUnknownSync(PackedManifest)(JSON.parse(text));
  assert.equal(packed.name, manifest.name, "packed name");
  for (const protocol of ["catalog:", "workspace:"]) {
    assert.ok(!text.includes(protocol), `the packed package.json leaks a ${protocol} pin`);
  }
  // The workspace manifest is the oracle: a key the build drops would leave its own targets unchecked.
  assert.deepEqual(
    Object.keys(packed.exports).toSorted(),
    Object.keys(manifest.exports).toSorted(),
    "packed export keys"
  );
  for (const [key, source] of Object.entries(manifest.exports)) {
    const expected = expectedTargets(source);
    assert.deepEqual(
      packed.exports[key],
      expected,
      `export ${key} points where its workspace entry builds to`
    );
    for (const file of Schema.is(Schema.String)(expected) ? [expected] : [expected.types, expected.import]) {
      const path = join(extracted, file);
      // A pattern export names a folder of files: at least one regular file must match it.
      const star = path.indexOf("*");
      const present =
        star === -1
          ? existsSync(path) && statSync(path).isFile()
          : readdirSync(dirname(path)).some(
              (name) => name.endsWith(path.slice(star + 1)) && statSync(join(dirname(path), name)).isFile()
            );
      assert.ok(present, `export ${key} names ${file}, no file in the tarball`);
    }
  }
}

/**
 * Fails unless the tarball inlines the core modules its entries import, ships core's flag
 * inventory as React Fuse's tarball does, and carries the notices.
 */
function checkContents(packed: string, extracted: string): void {
  const failure = coreInliningFailure(
    packed,
    extracted,
    sourceClosure().coreSourceFiles.map(({ stem }) => stem)
  );
  assert.equal(failure, undefined, failure);
  const flags = packedFlagsFailure(extracted);
  assert.equal(flags, undefined, flags);
  const notices = noticeFailure(extracted);
  assert.equal(notices, undefined, `Packed notices: ${String(notices)}`);
}

{
  using scratch = mkdtempDisposableSync(join(tmpdir(), "fuse-effect-pack-"));
  const packed = findTarball(packageRoot);
  mkdirSync(join(scratch.path, "extracted"));
  const extracted = extractTarball(packed, join(scratch.path, "extracted"));
  checkManifest(extracted);
  checkContents(packed, extracted);
  runCommand("pnpm", ["exec", "publint", packed], packageRoot);
  runCommand(
    "pnpm",
    ["exec", "attw", packed, "--profile", "esm-only", "--exclude-entrypoints", ...ASSET_EXPORTS],
    packageRoot
  );
  console.log("package:check passed");
}
