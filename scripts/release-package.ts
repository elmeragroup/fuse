import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import { existsSync, globSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "yaml";

import { parseRecordTag, ReleaseError, resolveReleasePackage } from "@elmeragroup/internal/release";
import type { PackAndVerify, ReleasePackage } from "@elmeragroup/internal/release";

import { PACKED_BROWSER_INSTALL, PUBLISH_GATES } from "../packages/fuse-core/scripts/release-gates.ts";

/** Where a releasable package keeps its pack adapter, relative to its directory. */
export const RELEASE_ADAPTER = "scripts/release-pack.ts";

/**
 * A workspace package as the release selection reads it: its identity and visibility, and nothing
 * else of its manifest, so a field only one package's release reads cannot stop the others.
 */
export type WorkspacePackage = {
  /** The manifest's `name`. */
  readonly name: string;
  /** The package directory, relative to the checkout root, with forward slashes. */
  readonly directory: string;
  /** `private` when the manifest sets `"private": true`, which keeps it off npm. */
  readonly visibility: "public" | "private";
};

/** The manifest fields the selection reads. */
const PackageIdentity = Schema.Struct({ name: Schema.String, private: Schema.optionalKey(Schema.Boolean) });

/** The manifest field publish readiness reads, inside the package's own attempt. */
const PackageScripts = Schema.Struct({
  scripts: Schema.optionalKey(Schema.Record(Schema.String, Schema.String)),
});

const WorkspaceConfig = Schema.Struct({ packages: Schema.Array(Schema.String) });

/** A `ReleaseError` with `message` around the cause it is given, for `catch` and `mapError`. */
export function releaseError(message: string) {
  return (cause: unknown) => new ReleaseError({ message, cause });
}

/** Parses one YAML document; `label` names its source in the failure. */
function parseYaml(text: string, label: string): Effect.Effect<unknown, ReleaseError> {
  return Effect.try({
    try: () => {
      // The YAML document is the I/O boundary; each caller's schema parses it.
      const parsed: unknown = parse(text);
      return parsed;
    },
    catch: releaseError(`${label} is not YAML`),
  });
}

/**
 * Reads the workspace package in `directory` (relative to `checkoutRoot`, with forward slashes):
 * its name and visibility.
 */
export function readWorkspacePackage(
  checkoutRoot: string,
  directory: string
): Effect.Effect<WorkspacePackage, ReleaseError> {
  return Effect.gen(function* () {
    const manifestPath = `${directory}/package.json`;
    const text = yield* Effect.try({
      try: () => readFileSync(join(checkoutRoot, manifestPath), "utf8"),
      catch: releaseError(`Could not read ${manifestPath}`),
    });
    const manifest = yield* Schema.decodeEffect(Schema.fromJsonString(PackageIdentity))(text).pipe(
      Effect.mapError(
        releaseError(`${manifestPath} names no package, or sets private to neither true nor false`)
      )
    );
    return {
      name: manifest.name,
      directory,
      visibility: manifest.private === true ? "private" : "public",
    } satisfies WorkspacePackage;
  });
}

/**
 * Reads every package the `pnpm-workspace.yaml` globs under `checkoutRoot` match, sorted by
 * manifest path. The checkout root's own manifest is not a workspace package.
 */
export function readWorkspacePackages(
  checkoutRoot: string
): Effect.Effect<readonly WorkspacePackage[], ReleaseError> {
  return Effect.gen(function* () {
    const text = yield* Effect.try({
      try: () => readFileSync(join(checkoutRoot, "pnpm-workspace.yaml"), "utf8"),
      catch: releaseError("Could not read pnpm-workspace.yaml"),
    });
    const document = yield* parseYaml(text, "pnpm-workspace.yaml");
    const config = yield* Schema.decodeUnknownEffect(WorkspaceConfig)(document).pipe(
      Effect.mapError(releaseError("pnpm-workspace.yaml has no packages list"))
    );
    const directories = config.packages
      .flatMap((pattern) => globSync(`${pattern}/package.json`, { cwd: checkoutRoot }))
      .map((path) => path.replaceAll("\\", "/"))
      .sort()
      .map((path) => dirname(path));
    return yield* Effect.forEach(directories, (directory) => readWorkspacePackage(checkoutRoot, directory), {
      concurrency: 1,
    });
  });
}

/**
 * The packages a release acts on: every public workspace package, in workspace order. Private
 * packages never publish, so they are skipped. Each public package is attempted on every publish,
 * and the engine decides per package whether that is a stable release, a canary or nothing. Fails
 * when no package is public. Whether a package can publish is `publishReadiness`'s question, which
 * only that package's own publish attempt asks: `check-pr` and `retry` need nothing of a package
 * but its name and visibility.
 */
function publicPackages(
  packages: readonly WorkspacePackage[]
): Effect.Effect<readonly WorkspacePackage[], ReleaseError> {
  const publics = packages.filter((each) => each.visibility === "public");
  if (publics.length === 0) {
    return Effect.fail(new ReleaseError({ message: "No public workspace package to release" }));
  }
  return Effect.succeed(publics);
}

/**
 * Whether a package can be packed and gated: its manifest defines each publish gate script and the
 * browser install script, and it ships its pack adapter. It reads the package's own manifest, so it
 * runs inside that package's attempt, and a sibling's malformed `scripts` fails only the sibling.
 * Fails naming everything the package lacks.
 */
export function publishReadiness(
  checkoutRoot: string,
  pkg: WorkspacePackage
): Effect.Effect<void, ReleaseError> {
  return Effect.gen(function* () {
    const manifestPath = join(checkoutRoot, pkg.directory, "package.json");
    const text = yield* Effect.try({
      try: () => readFileSync(manifestPath, "utf8"),
      catch: releaseError("Could not read its manifest"),
    });
    const manifest = yield* Schema.decodeEffect(Schema.fromJsonString(PackageScripts))(text).pipe(
      Effect.mapError(releaseError("Its manifest's scripts are not a map of names to commands"))
    );
    const scripts = Object.keys(manifest.scripts ?? {});
    const missing = [
      ...[...PUBLISH_GATES, PACKED_BROWSER_INSTALL]
        .filter((script) => !scripts.includes(script))
        .map((script) => `the ${script} script`),
      ...(existsSync(join(checkoutRoot, pkg.directory, RELEASE_ADAPTER)) ? [] : [RELEASE_ADAPTER]),
    ];
    if (missing.length > 0) {
      return yield* new ReleaseError({ message: `It cannot release: it lacks ${missing.join(" and ")}` });
    }
  });
}

/** The public workspace packages of `checkoutRoot`, in workspace order. */
export function readPublicPackages(
  checkoutRoot: string
): Effect.Effect<readonly WorkspacePackage[], ReleaseError> {
  return readWorkspacePackages(checkoutRoot).pipe(Effect.flatMap(publicPackages));
}

/** A workspace package as the shared release engine resolves it. */
export function resolvePackage(
  checkoutRoot: string,
  pkg: WorkspacePackage
): Effect.Effect<ReleasePackage, ReleaseError> {
  return Effect.try({
    try: () => resolveReleasePackage(checkoutRoot, join(checkoutRoot, pkg.directory), pkg.name),
    catch: releaseError(`Could not resolve ${pkg.name}`),
  });
}

/** The public packages of this checkout, resolved by the shared release engine, in workspace order. */
export function releasePackages(
  checkoutRoot: string
): Effect.Effect<readonly ReleasePackage[], ReleaseError> {
  return readPublicPackages(checkoutRoot).pipe(
    Effect.flatMap((publics) =>
      Effect.forEach(publics, (each) => resolvePackage(checkoutRoot, each), { concurrency: 1 })
    )
  );
}

/**
 * The only package that wrote release records before records named their package, so the owner
 * of every legacy `v<version>` and `canary-<commit>` tag.
 */
const LEGACY_RECORD_PACKAGE = "@elmeragroup/fuse";

/**
 * The package a recorded release belongs to, read from its record tag before any network call. A
 * scoped tag (`<package>@v<version>`, `<package>@canary-<commit>`) names its package, which must be
 * one of `packages`. A legacy tag (`v<version>`, `canary-<commit>`) names none; only
 * `@elmeragroup/fuse` wrote records before the engine scoped them, so a legacy tag is its. Only
 * that package is resolved afterwards: a retry reads nothing of the others.
 *
 * @param packages - The public workspace packages.
 * @param tag - The record tag to retry.
 * @returns The package, or a `ReleaseError` for a malformed tag or a package that does not release.
 */
function retryPackage(
  packages: readonly WorkspacePackage[],
  tag: string
): Effect.Effect<WorkspacePackage, ReleaseError> {
  const parsed = parseRecordTag(tag);
  if (parsed === undefined) {
    return Effect.fail(
      new ReleaseError({
        message:
          `${tag} is not a release record tag: expected <package>@v<version>, ` +
          "<package>@canary-<full commit SHA>, v<version> or canary-<full commit SHA>",
      })
    );
  }
  const name = parsed.generation === "scoped" ? parsed.packageName : LEGACY_RECORD_PACKAGE;
  const pkg = packages.find((each) => each.name === name);
  if (pkg === undefined) {
    const releasing = packages.map((each) => each.name).join(", ");
    return Effect.fail(
      new ReleaseError({
        message: `${tag} belongs to ${name}, which is not a public workspace package; this checkout releases ${releasing}`,
      })
    );
  }
  return Effect.succeed(pkg);
}

/**
 * The package a retry of `tag` finishes, resolved by the shared release engine: the public package
 * the tag names, read from the manifests alone. No other package is resolved, so a sibling whose
 * manifest the engine could not read does not stop the retry.
 *
 * @param checkoutRoot - The checkout.
 * @param tag - The record tag to retry.
 * @returns The package.
 */
export function resolveRetryPackage(
  checkoutRoot: string,
  tag: string
): Effect.Effect<ReleasePackage, ReleaseError> {
  return readPublicPackages(checkoutRoot).pipe(
    Effect.flatMap((packages) => retryPackage(packages, tag)),
    Effect.flatMap((pkg) => resolvePackage(checkoutRoot, pkg))
  );
}

/**
 * A releasing package's pack adapter, loaded only by `publish`: `check-pr` and `retry` must not
 * load the build and theme toolchain, and `retry` never packs.
 */
export function loadPackAdapter(pkg: ReleasePackage): Effect.Effect<PackAndVerify, ReleaseError> {
  const adapter = join(pkg.packageDirectory, RELEASE_ADAPTER);
  return Effect.tryPromise({
    try: () => import(pathToFileURL(adapter).href),
    catch: releaseError(`Could not load ${adapter}`),
  }).pipe(
    Effect.flatMap((module: { readonly pack?: unknown }) => {
      const { pack } = module;
      if (!Predicate.isFunction(pack)) {
        return Effect.fail(new ReleaseError({ message: `${adapter} does not export a pack function` }));
      }
      // SAFETY: `pack` is a function, and each adapter declares it to take the release and return
      // the tarball's bytes. Fuse's takes the engine's `ReleaseIntent`; fuse-effect's takes core's
      // `ReleaseStamp`, a shape every `ReleaseIntent` satisfies, so it needs no engine dependency.
      return Effect.succeed({ pack: pack as PackAndVerify["pack"] });
    })
  );
}
