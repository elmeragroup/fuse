/**
 * The one `@elmeragroup/fuse` version a pass installs. A setup task's agent runs `pnpm add
 * @elmeragroup/fuse@canary` itself, which would resolve whatever canary is newest at that moment,
 * so a release during a pass would split its arms. A pnpmfile outside the app rewrites every
 * dependency on Fuse to the pinned version, and every install of the pass, the fixtures', the
 * cells' and the agent's, reads it through `pnpm_config_global_pnpmfile`.
 */

import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { outputTail, runCommand, succeeded } from "./command.ts";
import type { Environment } from "./isolation.ts";
import { encodeJsonText } from "./json-text.ts";

/** The Fuse version could not be resolved, or the pin could not be written. */
export class FusePinFailed extends Schema.TaggedError<FusePinFailed>()("FusePinFailed", {
  message: Schema.String,
}) {}

const VERSION = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/u;

/**
 * The version an install of `@elmeragroup/fuse@canary` resolves now, under the machine's pnpm
 * policies, such as a minimum release age that holds back a canary published minutes ago. It
 * installs a one-dependency app in a folder the scope removes and reads the installed version, so
 * the pin is a version every later install of the pass accepts.
 *
 * @param env - The environment the install starts with.
 * @returns The exact version, or `FusePinFailed`.
 */
export const resolveCanary = Effect.fn("fusePin.resolveCanary")(function* (env: Environment) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const failed = (cause: { readonly message: string }) =>
    new FusePinFailed({ message: `Resolving @elmeragroup/fuse@canary failed: ${cause.message}` });
  const directory = yield* fs
    .makeTempDirectoryScoped({ prefix: "fuse-pin-resolve-" })
    .pipe(Effect.mapError(failed));
  yield* fs
    .writeFileString(
      path.join(directory, "package.json"),
      '{ "name": "resolve-fuse", "private": true, "dependencies": { "@elmeragroup/fuse": "canary" } }\n'
    )
    .pipe(Effect.mapError(failed));
  const run = yield* runCommand({
    executable: "pnpm",
    args: ["install", "--ignore-scripts"],
    cwd: directory,
    env,
    timeout: Duration.minutes(5),
  }).pipe(Effect.mapError(failed));
  if (!succeeded(run)) return yield* failed({ message: outputTail(run, 8) });
  const manifest = yield* fs
    .readFileString(path.join(directory, "node_modules/@elmeragroup/fuse/package.json"))
    .pipe(Effect.mapError(failed));
  const version = yield* Schema.decodeEffect(
    Schema.fromJsonString(Schema.Struct({ version: Schema.String }))
  )(manifest).pipe(Effect.mapError(failed));
  return VERSION.test(version.version)
    ? version.version
    : yield* failed({ message: `${version.version} is no exact version` });
}, Effect.scoped);

/**
 * Writes the pnpmfile that pins Fuse into a folder outside the app and the run's folder, which the
 * scope removes, and returns the environment every install of the pass reads it through.
 *
 * @param version - The exact version to install.
 * @param env - The pass's environment.
 * @returns The environment with `pnpm_config_global_pnpmfile` set, and the pnpmfile's text.
 */
export const pinFuse = Effect.fn("fusePin.pinFuse")(function* (version: string, env: Environment) {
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
  return { env: { ...env, pnpm_config_global_pnpmfile: file }, text };
});
