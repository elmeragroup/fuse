import * as Schema from "effect/Schema";
/**
 * `package.json` as the one source of what the package publishes: its JS entries, its CSS entries,
 * the packages its JS may import, and the published manifest with each export pointed into `dist`.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  publishedDependencies,
  readWorkspaceCatalog,
} from "@elmeragroup/fuse-core/scripts/published-dependencies";
import { stampedFields } from "@elmeragroup/fuse-core/scripts/release-stamp";
import type { ReleaseStamp } from "@elmeragroup/fuse-core/scripts/release-stamp";

/** The package directory. */
export const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

const JsExport = Schema.Struct({ types: Schema.String, import: Schema.String });

/** The workspace manifest's fields the scripts read. */
const WorkspaceManifest = Schema.Struct({
  name: Schema.String,
  version: Schema.String,
  // `true` keeps the package off npm.
  private: Schema.optionalKey(Schema.Boolean),
  description: Schema.String,
  // npm's provenance check matches `repository.url` against the repository that publishes.
  keywords: Schema.Array(Schema.String),
  homepage: Schema.String,
  bugs: Schema.Struct({ url: Schema.String }),
  repository: Schema.Struct({ type: Schema.String, url: Schema.String, directory: Schema.String }),
  license: Schema.String,
  type: Schema.Literal("module"),
  sideEffects: Schema.Array(Schema.String),
  exports: Schema.Record(Schema.String, Schema.Union([Schema.String, JsExport])),
  peerDependencies: Schema.Record(Schema.String, Schema.String),
  peerDependenciesMeta: Schema.Record(Schema.String, Schema.Struct({ optional: Schema.Boolean })),
  dependencies: Schema.Record(Schema.String, Schema.String),
});

/** A workspace manifest the scripts read. */
export type WorkspaceManifest = typeof WorkspaceManifest.Type;

/**
 * Parses a workspace manifest.
 *
 * @param text - The `package.json` text.
 * @returns The manifest.
 * @throws When a field the scripts read is missing or malformed: the checkout is broken.
 */
export function parseWorkspaceManifest(text: string): WorkspaceManifest {
  return Schema.decodeSync(Schema.fromJsonString(WorkspaceManifest))(text);
}

/** The workspace manifest, parsed. */
export const manifest = parseWorkspaceManifest(readFileSync(join(packageRoot, "package.json"), "utf8"));

/** Every JS entry's source file, such as `src/switch.ts`, read from `exports`: a `{ types, import }` pair that names one `src` file. */
export const JS_ENTRY_SOURCES: ReadonlyArray<string> = Object.entries(manifest.exports).flatMap(
  ([key, target]) => {
    if (Schema.is(Schema.String)(target)) return [];
    if (target.types !== target.import || !/^\.\/src\/[a-z-]+\.ts$/u.test(target.import)) {
      throw new Error(`Export ${key} must name one src/<name>.ts file for types and import`);
    }
    return [target.import.slice(2)];
  }
);

/** The packages the published JS may import: every dependency and peer. */
export const RUNTIME_IMPORTS: ReadonlyArray<string> = [
  ...Object.keys(manifest.dependencies),
  ...Object.keys(manifest.peerDependencies),
];

/** Where an in-repo export target lands in `dist`. */
function publishedTarget(target: string): string {
  if (target.startsWith("./dist/")) return `./${target.slice("./dist/".length)}`;
  if (target.startsWith("./src/")) return `./${target.slice("./src/".length).replace(/\.ts$/u, ".js")}`;
  throw new Error(`Export target ${target} is neither in src nor in dist`);
}

/**
 * The published manifest: each export pointed into `dist`, the peers as written, every `catalog:`
 * dependency at its published range or exact pin, and the release's version and identity when the build is a
 * release. It keeps the workspace's `private` field, so npm refuses to publish it while that is
 * `true`.
 *
 * @param workspace - The workspace manifest.
 * @param release - The release being built, or nothing for a local build.
 * @returns The manifest `dist/package.json` holds.
 */
export function publishedManifest(workspace: WorkspaceManifest, release?: ReleaseStamp) {
  const published = {
    name: workspace.name,
    ...stampedFields(workspace.version, release),
    description: workspace.description,
    keywords: workspace.keywords,
    homepage: workspace.homepage,
    bugs: workspace.bugs,
    repository: workspace.repository,
    license: workspace.license,
    type: workspace.type,
    sideEffects: workspace.sideEffects.map((path) =>
      path.startsWith("./src/") ? publishedTarget(path) : path
    ),
    exports: Object.fromEntries(
      Object.entries(workspace.exports).map(([key, target]) => [
        key,
        Schema.is(Schema.String)(target)
          ? publishedTarget(target)
          : {
              types: publishedTarget(target.types).replace(/\.js$/u, ".d.ts"),
              import: publishedTarget(target.import),
            },
      ])
    ),
    peerDependencies: workspace.peerDependencies,
    peerDependenciesMeta: workspace.peerDependenciesMeta,
    dependencies: publishedDependencies(workspace.dependencies, readWorkspaceCatalog()),
    publishConfig: { access: "public" },
  };
  return workspace.private === undefined ? published : { ...published, private: workspace.private };
}
