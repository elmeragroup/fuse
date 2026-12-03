import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { extractTarball, findTarball } from "@elmeragroup/fuse-core/scripts/tarball";

export function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function extractPackedPackage(tarball: string, destination: string, packageRoot: string): string {
  const extracted = extractTarball(tarball, destination);
  const extractedModules = join(extracted, "node_modules");
  if (!existsSync(extractedModules)) {
    // Peer/regular deps resolve from the packed package realpath, not the consumer symlink.
    symlinkSync(join(packageRoot, "node_modules"), extractedModules);
  }
  return extracted;
}

function packageDependencies(packageRoot: string): string[] {
  return readdirSync(join(packageRoot, "node_modules")).filter(
    (entry) => entry !== ".bin" && entry !== "@elmeragroup"
  );
}

/**
 * Give a scratch consumer a `node_modules` that resolves `@elmeragroup/fuse` to the extracted
 * tarball and the named dependencies (every installed one by default) to this package's install.
 */
export function linkConsumerModules(
  consumerRoot: string,
  extracted: string,
  packageRoot: string,
  dependencies: readonly string[] = packageDependencies(packageRoot)
): string {
  const modules = join(consumerRoot, "node_modules");
  mkdirSync(join(modules, "@elmeragroup"), { recursive: true });
  for (const dependency of dependencies) {
    symlinkSync(join(packageRoot, "node_modules", dependency), join(modules, dependency));
  }
  symlinkSync(extracted, join(modules, "@elmeragroup", "fuse"));
  return modules;
}

export type ExtractedTarball = {
  /** The extracted `package/` directory, with its dependencies linked. */
  extracted: string;
  tarball: string;
  /** The temporary directory that owns `extracted`; removed after the callback settles. */
  scratch: string;
};

/**
 * Extracts the packed tarball into a fresh temporary directory, links its dependencies, and
 * removes the directory once `fn` settles, whether it resolves or throws.
 */
export async function withExtractedTarballAsync<T>(
  packageRoot: string,
  prefix: string,
  fn: (extracted: ExtractedTarball) => Promise<T>
): Promise<T> {
  const tarball = findTarball(packageRoot);
  const scratch = mkdtempSync(join(tmpdir(), prefix));
  try {
    return await fn({ extracted: extractPackedPackage(tarball, scratch, packageRoot), tarball, scratch });
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
