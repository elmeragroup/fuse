import { parseChangesetFile } from "@changesets/parse";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import { existsSync, globSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "yaml";

import { ReleaseError, resolveReleasePackage } from "@elmeragroup/internal/release";
import type { PackAndVerify, ReleasePackage } from "@elmeragroup/internal/release";

import { PACKED_BROWSER_INSTALL, PUBLISH_GATES } from "../packages/fuse-core/scripts/release-gates.ts";

/** Where a releasable package keeps its pack adapter, relative to its directory. */
export const RELEASE_ADAPTER = "scripts/release-pack.ts";

/** A workspace package as the release selection reads it. */
export type WorkspacePackage = {
  /** The manifest's `name`. */
  readonly name: string;
  /** The package directory, relative to the checkout root, with forward slashes. */
  readonly directory: string;
  /** `private` when the manifest sets `"private": true`, which keeps it off npm. */
  readonly visibility: "public" | "private";
  /** The names of the manifest's scripts. */
  readonly scripts: ReadonlySet<string>;
  /** Whether the package ships the pack adapter at `RELEASE_ADAPTER`. */
  readonly hasReleaseAdapter: boolean;
};

const PackageManifest = Schema.Struct({
  name: Schema.String,
  private: Schema.optionalKey(Schema.Boolean),
  scripts: Schema.optionalKey(Schema.Record(Schema.String, Schema.String)),
});

const WorkspaceConfig = Schema.Struct({ packages: Schema.Array(Schema.String) });

function releaseError(message: string) {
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
 * Reads every package the `pnpm-workspace.yaml` globs under `checkoutRoot` match, sorted by
 * directory. The checkout root's own manifest is not a workspace package.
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
    const manifests = config.packages
      .flatMap((pattern) => globSync(`${pattern}/package.json`, { cwd: checkoutRoot }))
      .map((path) => path.replaceAll("\\", "/"))
      .sort();
    return yield* Effect.forEach(
      manifests,
      (manifestPath) =>
        Effect.gen(function* () {
          const directory = dirname(manifestPath);
          const text = yield* Effect.try({
            try: () => readFileSync(join(checkoutRoot, manifestPath), "utf8"),
            catch: releaseError(`Could not read ${manifestPath}`),
          });
          const manifest = yield* Schema.decodeEffect(Schema.fromJsonString(PackageManifest))(text).pipe(
            Effect.mapError(releaseError(`${manifestPath} is not a package manifest`))
          );
          return {
            name: manifest.name,
            directory,
            visibility: manifest.private === true ? "private" : "public",
            scripts: new Set(Object.keys(manifest.scripts ?? {})),
            hasReleaseAdapter: existsSync(join(checkoutRoot, directory, RELEASE_ADAPTER)),
          } satisfies WorkspacePackage;
        }),
      { concurrency: 1 }
    );
  });
}

/**
 * The names of the packages the pending changesets in `.changeset/` bump, read through the
 * Changesets parser the CLI itself runs. An empty changeset names none.
 */
export function readChangesetPackages(
  checkoutRoot: string
): Effect.Effect<ReadonlySet<string>, ReleaseError> {
  const notes = globSync(".changeset/*.md", { cwd: checkoutRoot })
    .map((path) => path.replaceAll("\\", "/"))
    .filter((path) => !path.endsWith("README.md"))
    .sort();
  return Effect.forEach(
    notes,
    (note) =>
      Effect.gen(function* () {
        const text = yield* Effect.try({
          try: () => readFileSync(join(checkoutRoot, note), "utf8"),
          catch: releaseError(`Could not read ${note}`),
        });
        const changeset = yield* Effect.try({
          try: () => parseChangesetFile(text),
          catch: releaseError(`${note} is not a changeset`),
        });
        return changeset.releases.map((release) => release.name);
      }),
    { concurrency: 1 }
  ).pipe(Effect.map((names) => new Set(names.flat())));
}

/**
 * Chooses the package a release publishes. Private packages never publish, so they are skipped.
 * When one package is public it releases, with or without pending changesets, and
 * `pendingBumps` never runs: a canary publishes on every push to `main`, and a stable version
 * commit has consumed its changesets by the time it publishes. When more than one is public, the
 * public packages `pendingBumps` names would release. Fails unless that leaves exactly one, since
 * the release engine's tags, canary numbers and records cannot tell two packages apart (#1385),
 * and when the chosen package lacks a publish gate script, its browser install script or its pack
 * adapter.
 */
export function selectReleasePackage(
  packages: readonly WorkspacePackage[],
  pendingBumps: Effect.Effect<ReadonlySet<string>, ReleaseError>
): Effect.Effect<WorkspacePackage, ReleaseError> {
  return Effect.gen(function* () {
    const publics = packages.filter((each) => each.visibility === "public");
    if (publics.length === 0) {
      return yield* new ReleaseError({ message: "No public workspace package to release" });
    }
    const bumped = publics.length === 1 ? undefined : yield* pendingBumps;
    const releasing = bumped === undefined ? publics : publics.filter((each) => bumped.has(each.name));
    const [selected, ...others] = releasing;
    if (selected === undefined || others.length > 0) {
      const names = (selected === undefined ? publics : releasing).map((each) => each.name).join(", ");
      return yield* new ReleaseError({
        message:
          `More than one public workspace package would release (${names}). The release engine ` +
          "releases one package per repository until #1385 " +
          "(https://github.com/elmeragroup/fuse/issues/1385) lands; keep all but one private.",
      });
    }
    const missing = [
      ...[...PUBLISH_GATES, PACKED_BROWSER_INSTALL]
        .filter((script) => !selected.scripts.has(script))
        .map((script) => `the ${script} script`),
      ...(selected.hasReleaseAdapter ? [] : [RELEASE_ADAPTER]),
    ];
    if (missing.length > 0) {
      return yield* new ReleaseError({
        message: `${selected.name} cannot release: it lacks ${missing.join(" and ")}`,
      });
    }
    return selected;
  });
}

/**
 * Whether selection may read the pending changesets. `retry` restores a recorded archive, so it
 * reads none, and refuses a workspace with more than one public package until #1385 lands.
 */
export type ChangesetAccess = "pending-notes" | "no-notes";

/** The package this checkout releases, resolved by the shared release engine. */
export function releasePackage(
  checkoutRoot: string,
  notes: ChangesetAccess
): Effect.Effect<ReleasePackage, ReleaseError> {
  const pendingBumps =
    notes === "pending-notes" ? readChangesetPackages(checkoutRoot) : Effect.succeed(new Set<string>());
  return readWorkspacePackages(checkoutRoot).pipe(
    Effect.flatMap((packages) => selectReleasePackage(packages, pendingBumps)),
    Effect.flatMap((selected) =>
      Effect.try({
        try: () => resolveReleasePackage(checkoutRoot, join(checkoutRoot, selected.directory), selected.name),
        catch: releaseError(`Could not resolve ${selected.name}`),
      })
    )
  );
}

/**
 * The selected package's pack adapter, loaded only by `publish`: `check-pr` and `retry` must not
 * load the build and theme toolchain, and `retry` never packs.
 */
export function loadPackAdapter(pkg: ReleasePackage): Effect.Effect<PackAndVerify, ReleaseError> {
  const adapter = join(pkg.packageDirectory, RELEASE_ADAPTER);
  return Effect.tryPromise({
    try: () => import(pathToFileURL(adapter).href),
    catch: (cause) => new ReleaseError({ message: `Could not load ${adapter}`, cause }),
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
