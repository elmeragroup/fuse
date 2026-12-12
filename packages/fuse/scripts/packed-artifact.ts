import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { mkdirSync, mkdtempDisposableSync, readdirSync, readFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { extractTarball, findTarball } from "@elmeragroup/fuse-core/scripts/tarball";

/** A failed operation on a particular packed consumer. */
export class ArtifactError extends Schema.TaggedError<ArtifactError>()("ArtifactError", {
  operation: Schema.String,
  cause: Schema.Unknown,
}) {
  /** Identify the consumer and the operation that failed at the CLI boundary. */
  override get message() {
    return this.operation + ": " + String(this.cause);
  }
}

const ranges = Schema.Record(Schema.String, Schema.String);
const manifest = Schema.fromJsonString(
  Schema.Struct({
    name: Schema.String,
    exports: Schema.Record(
      Schema.String,
      Schema.Union([
        Schema.String,
        Schema.Struct({
          types: Schema.String,
          import: Schema.String,
        }),
      ])
    ),
    dependencies: Schema.optional(ranges),
    optionalDependencies: Schema.optional(ranges),
    peerDependencies: ranges,
    peerDependenciesMeta: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
  })
);

/** Unpack exactly one Turbo artifact, resolving imports against that revision's frozen install. */
export const unpack = Effect.fnUntraced(function* (root: string) {
  const scratch = yield* Effect.acquireRelease(
    Effect.try({
      try: () => mkdtempDisposableSync(join(tmpdir(), "fuse-artifact-")),
      catch: (cause) => new ArtifactError({ operation: root, cause }),
    }),
    (directory) => Effect.sync(() => directory.remove())
  );
  const packed = yield* Effect.try({
    try: () => {
      const directory = extractTarball(findTarball(root), scratch.path);
      // A nested node_modules would make Tailwind's explicit @source scan the toolchain.
      const modules = join(scratch.path, "node_modules");
      mkdirSync(modules);
      for (const name of readdirSync(join(root, "node_modules"))) {
        if (name.startsWith(".") || name === "@elmeragroup") continue;
        symlinkSync(join(root, "node_modules", name), join(modules, name));
      }
      return { directory, json: readFileSync(join(directory, "package.json"), "utf8") };
    },
    catch: (cause) => new ArtifactError({ operation: root, cause }),
  });
  const parsed = yield* Schema.decodeEffect(manifest)(packed.json);
  return { directory: packed.directory, scratch: scratch.path, manifest: parsed, json: packed.json };
});
