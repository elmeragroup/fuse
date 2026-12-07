import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { assertDeclarationsBesideModules } from "@elmeragroup/fuse-core/scripts/declarations";
import { copyCoreFlags } from "@elmeragroup/fuse-core/scripts/flags";
import type { ReleaseStamp } from "@elmeragroup/fuse-core/scripts/release-stamp";
import { runCommand } from "@elmeragroup/fuse-core/scripts/run-command";

import { buildCss } from "./build-css";
import { writePublishManifest } from "./generate-exports";
import { packageRootFromScript } from "./paths";

/**
 * Writes the declarations of each `src/components/<component>/*-namespace.ts` module from its source,
 * which holds only JSDoc and `export * as` lines. The declaration bundler drops the namespaces'
 * JSDoc, which carries the preview label and the growth rule, so the source text becomes the
 * declaration, with each parts specifier pointing at its emitted sibling.
 */
function writeNamespaceDeclarations(packageRoot: string): void {
  const source = join(packageRoot, "src/components");
  const modules = readdirSync(source, { recursive: true, encoding: "utf8" });
  for (const name of modules.filter((file) => /^[a-z-]+[\\/][a-z-]+-namespace\.ts$/u.test(file))) {
    const text = readFileSync(join(source, name), "utf8").replaceAll(
      /(from "\.\/[a-z-]+-parts)";$/gmu,
      '$1.js";'
    );
    writeFileSync(join(packageRoot, "dist/components", name.replace(/\.ts$/u, ".d.ts")), text);
  }
}

export function buildPackage(packageRoot: string, release?: ReleaseStamp): void {
  runCommand("pnpm", ["exec", "tsdown"], packageRoot);
  assertDeclarationsBesideModules(join(packageRoot, "dist"));
  writeNamespaceDeclarations(packageRoot);

  buildCss(packageRoot);

  copyCoreFlags(packageRoot, join(packageRoot, "dist"));

  writePublishManifest(packageRoot, release);
}

if (import.meta.main) {
  buildPackage(packageRootFromScript(import.meta.url));
}
