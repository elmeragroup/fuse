/**
 * The package a release belongs to, as the release CLI reports it with each release the engine
 * finished (`scripts/release-output.ts`): its name and its directory, which no record names. The CLI
 * writes one `{ tag, package, intent }` entry per release to the publish job's `published`
 * output (`release-record.ts` reads one as `FinishedRelease`), and the notify job runs one matrix
 * job per entry with the entry as `RELEASE`. The announcement names the package, and git reads its
 * changelog from its directory.
 */

import * as Schema from "effect/Schema";

/**
 * A package name the engine releases, such as `@elmeragroup/fuse`: the engine's record package
 * names, npm names, optionally `@scope/`-prefixed, of lowercase `[a-z0-9._-]` segments that never
 * start with `.` or `_`.
 */
export const PackageName = Schema.String.pipe(
  Schema.check(
    Schema.isPattern(/^(?:@[a-z0-9-][a-z0-9._-]*\/)?[a-z0-9-][a-z0-9._-]*$/u, {
      message: "a lowercase npm package name such as @elmeragroup/fuse",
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

/**
 * The changelog `changeset version` writes for a package.
 *
 * @param pkg - The package.
 * @returns Its `CHANGELOG.md`, relative to the checkout root.
 */
export function changelogPath(pkg: ReleasedPackage): string {
  return `${pkg.directory}/CHANGELOG.md`;
}
