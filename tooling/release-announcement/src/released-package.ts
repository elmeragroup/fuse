/**
 * The package a release published, as the release CLI selects it (`scripts/release-package.ts`).
 * The engine's record names no package (#1385), so the publish job hands the CLI's selection to
 * both steps: `pnpm release package` prints it as JSON, and each step reads it from
 * `RELEASE_PACKAGE`. The announcement names the package, and git reads its changelog and manifest
 * from its directory.
 */

import * as Schema from "effect/Schema";

/** An npm package name, scoped or not, as npm allows new packages to be named. */
export const PackageName = Schema.String.pipe(
  Schema.check(
    Schema.isPattern(/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/u, {
      message: "an npm package name such as @elmeragroup/fuse",
    })
  ),
  Schema.brand("PackageName")
);

/** A parsed package name. */
export type PackageName = typeof PackageName.Type;

/**
 * A package's directory relative to the checkout root, with forward slashes. No segment starts
 * with a dot, so it cannot be `.` or `..` and the path stays inside the checkout.
 */
export const PackageDirectory = Schema.String.pipe(
  Schema.check(
    Schema.isPattern(/^[\w-][\w.-]*(?:\/[\w-][\w.-]*)*$/u, {
      message: "a package directory such as packages/fuse",
    })
  ),
  Schema.brand("PackageDirectory")
);

/** A parsed package directory. */
export type PackageDirectory = typeof PackageDirectory.Type;

/** The released package: its name and its directory in the checkout. */
export const ReleasedPackage = Schema.Struct({ name: PackageName, directory: PackageDirectory });

/** A released package. */
export type ReleasedPackage = typeof ReleasedPackage.Type;

/** What `pnpm release package` prints and the steps read from `RELEASE_PACKAGE`. */
export const ReleasedPackageJson = Schema.fromJsonString(ReleasedPackage);

/**
 * The changelog `changeset version` writes for a package.
 *
 * @param pkg - The package.
 * @returns Its `CHANGELOG.md`, relative to the checkout root.
 */
export function changelogPath(pkg: ReleasedPackage): string {
  return `${pkg.directory}/CHANGELOG.md`;
}

/**
 * The manifest whose version a version commit publishes as a stable release.
 *
 * @param pkg - The package.
 * @returns Its `package.json`, relative to the checkout root.
 */
export function manifestPath(pkg: ReleasedPackage): string {
  return `${pkg.directory}/package.json`;
}
