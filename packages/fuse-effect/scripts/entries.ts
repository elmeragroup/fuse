import { walkImportedSourceFiles } from "@elmeragroup/fuse-core/scripts/source-closure";
import type { SourceClosure } from "@elmeragroup/fuse-core/scripts/source-closure";

import { JS_ENTRY_SOURCES, packageRoot } from "./manifest.ts";

/**
 * The files the JS entries load: the package's own and the core modules the build emits under
 * `dist/core`.
 *
 * @returns The closure.
 */
export function sourceClosure(): SourceClosure {
  return walkImportedSourceFiles(packageRoot, JS_ENTRY_SOURCES);
}

/**
 * The build's entries: each package source file by its path, which the build emits relative to
 * `src`, and each core module by its stem under `dist/core`, such as `core/styles/cn`.
 *
 * @returns The tsdown entries.
 */
export function buildEntries(): Array<string | Record<string, string>> {
  const { sourceFiles, coreSourceFiles } = sourceClosure();
  return [...sourceFiles, Object.fromEntries(coreSourceFiles.map(({ stem, path }) => [stem, path]))];
}
