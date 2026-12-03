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

/** The package directory. */
export const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

const JsExport = Schema.Struct({ types: Schema.String, import: Schema.String });

/** The workspace manifest's fields the scripts read. */
const WorkspaceManifest = Schema.Struct({
  name: Schema.String,
  version: Schema.String,
  private: Schema.Boolean,
  description: Schema.String,
  license: Schema.String,
  type: Schema.Literal("module"),
  sideEffects: Schema.Array(Schema.String),
  exports: Schema.Record(Schema.String, Schema.Union([Schema.String, JsExport])),
  peerDependencies: Schema.Record(Schema.String, Schema.String),
  peerDependenciesMeta: Schema.Record(Schema.String, Schema.Struct({ optional: Schema.Boolean })),
  dependencies: Schema.Record(Schema.String, Schema.String),
});

/** The workspace manifest, parsed. */
export const manifest = Schema.decodeUnknownSync(WorkspaceManifest)(
  JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8"))
);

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
 * The published manifest: each export pointed into `dist`, the peers as written, and every
 * `catalog:` dependency at its caret range.
 *
 * @returns The manifest `dist/package.json` holds.
 */
export function publishedManifest() {
  return {
    name: manifest.name,
    version: manifest.version,
    private: manifest.private,
    description: manifest.description,
    license: manifest.license,
    type: manifest.type,
    sideEffects: manifest.sideEffects,
    exports: Object.fromEntries(
      Object.entries(manifest.exports).map(([key, target]) => [
        key,
        Schema.is(Schema.String)(target)
          ? publishedTarget(target)
          : {
              types: publishedTarget(target.types).replace(/\.js$/u, ".d.ts"),
              import: publishedTarget(target.import),
            },
      ])
    ),
    peerDependencies: manifest.peerDependencies,
    peerDependenciesMeta: manifest.peerDependenciesMeta,
    dependencies: publishedDependencies(manifest.dependencies, readWorkspaceCatalog()),
  };
}
