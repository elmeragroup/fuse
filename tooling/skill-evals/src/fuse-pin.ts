/**
 * The one `@elmeragroup/fuse` version a pass installs, which the person running it names: the
 * version the docs describe. A setup task's agent runs `pnpm add @elmeragroup/fuse@canary` itself,
 * which would resolve whatever canary is newest at that moment, so a release during a pass would
 * split its arms. A pnpmfile outside the app rewrites every dependency on Fuse to the pinned
 * version, and every install of the pass, the fixtures', the cells' and the agent's, reads it
 * through `pnpm_config_global_pnpmfile`. A machine whose pnpm holds back young releases refuses a
 * fresh canary; `allow-pinned` lets that one exact version through and no other.
 */

import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import type { Environment } from "./isolation.ts";
import { encodeJsonText } from "./json-text.ts";

/** The Fuse version could not be resolved, or the pin could not be written. */
export class FusePinFailed extends Schema.TaggedError<FusePinFailed>()("FusePinFailed", {
  message: Schema.String,
}) {}

const VERSION = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/u;

/**
 * Writes the pnpmfile that pins Fuse into a folder outside the app and the run's folder, which the
 * scope removes, and returns the environment every install of the pass reads it through.
 *
 * @param version - The exact version to install.
 * @param env - The pass's environment.
 * @param releaseAge - `enforce` keeps the machine's minimum release age as it is; `allow-pinned`
 *   exempts the pinned version alone from it.
 * @returns The environment with `pnpm_config_global_pnpmfile` set, and the pnpmfile's text.
 */
export const pinFuse = Effect.fn("fusePin.pinFuse")(function* (
  version: string,
  env: Environment,
  releaseAge: "enforce" | "allow-pinned"
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const failed = (cause: { readonly message: string }) =>
    new FusePinFailed({ message: `Writing the Fuse pin failed: ${cause.message}` });
  if (!VERSION.test(version)) return yield* failed({ message: `${version} is no exact version` });
  const directory = yield* fs.makeTempDirectoryScoped({ prefix: "fuse-pin-" }).pipe(Effect.mapError(failed));
  const quoted = yield* encodeJsonText(version).pipe(Effect.mapError(failed));
  const text = [
    "// Pins every dependency on @elmeragroup/fuse to the version the skill-evals pass froze.",
    `const VERSION = ${quoted};`,
    "function pin(dependencies) {",
    '  if (dependencies && "@elmeragroup/fuse" in dependencies) dependencies["@elmeragroup/fuse"] = VERSION;',
    "}",
    "module.exports = {",
    "  hooks: {",
    "    readPackage(manifest) {",
    "      pin(manifest.dependencies);",
    "      pin(manifest.devDependencies);",
    "      return manifest;",
    "    },",
    "  },",
    "};",
    "",
  ].join("\n");
  const file = path.join(directory, "pin-fuse.cjs");
  yield* fs.writeFileString(file, text).pipe(Effect.mapError(failed));
  const exempt =
    releaseAge === "allow-pinned"
      ? {
          pnpm_config_minimum_release_age_exclude: yield* encodeJsonText([
            `@elmeragroup/fuse@${version}`,
          ]).pipe(Effect.mapError(failed)),
        }
      : {};
  return { env: { ...env, ...exempt, pnpm_config_global_pnpmfile: file }, text };
});
