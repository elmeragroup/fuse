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
import { tmpdir } from "node:os";

import { outputTail, runCommand, succeeded } from "./command.ts";
import type { Environment } from "./isolation.ts";
import { encodeJsonText } from "./json-text.ts";

/** The Fuse version could not be resolved, or the pin could not be written. */
export class FusePinFailed extends Schema.TaggedError<FusePinFailed>()("FusePinFailed", {
  message: Schema.String,
}) {}

const VERSION = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/u;

/**
 * The version the `canary` tag names now.
 *
 * @param env - The environment `pnpm view` starts with.
 * @returns The exact version, or `FusePinFailed`.
 */
export const resolveCanary = Effect.fn("fusePin.resolveCanary")(function* (env: Environment) {
  const run = yield* runCommand({
    executable: "pnpm",
    args: ["view", "@elmeragroup/fuse@canary", "version"],
    cwd: tmpdir(),
    env,
    timeout: Duration.seconds(60),
  }).pipe(Effect.mapError((cause) => new FusePinFailed({ message: cause.message })));
  const version = run.stdout.trim();
  return succeeded(run) && VERSION.test(version)
    ? version
    : yield* new FusePinFailed({ message: `pnpm view printed no version:\n${outputTail(run, 8)}` });
});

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
