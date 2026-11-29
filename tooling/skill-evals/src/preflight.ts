/**
 * The free check a plan runs before any agent, and `--preflight` runs alone. It proves three
 * things against the exact Fuse version the run pins:
 *
 * - a fresh `pnpm add @elmeragroup/fuse@canary`, as a setup agent runs it, installs the pinned
 *   version, and a frozen install of that lockfile does too. A machine whose minimum release age
 *   holds the version back fails here, before anything is spent;
 * - every planted app installs and builds, so `--package` can put it in the reading;
 * - every correct planted app passes every script check of its task, so a script check cannot fail
 *   an app a person would call correct.
 */

import * as Console from "effect/Console";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { installFixture, TEMPORARY_PREFIX } from "./cell.ts";
import type { FrozenFixture } from "./cell.ts";
import { checkApp } from "./check-app.ts";
import type { CheckResult } from "./checks.ts";
import { outputTail, runCommand, succeeded } from "./command.ts";
import type { Environment } from "./isolation.ts";
import { loadPlanted } from "./planted.ts";
import type { PlantedApp } from "./planted.ts";
import type { FixtureName, Task } from "./task.ts";

/** The pin does not hold, or a planted app fails against the pinned Fuse. */
export class PreflightFailed extends Schema.TaggedError<PreflightFailed>()("PreflightFailed", {
  message: Schema.String,
}) {}

const INSTALL_TIMEOUT = Duration.minutes(5);
/** pnpm's codes for a version its minimum release age holds back: in a resolution, and in a lockfile. */
const AGE_REFUSALS = ["ERR_PNPM_NO_MATURE_MATCHING_VERSION", "ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION"];
const ageMessage = (version: string) =>
  `This machine's pnpm minimum release age holds back @elmeragroup/fuse@${version}, so the run cannot install it. Wait until it is old enough, or rerun with --fuse-release-age allow-pinned to let this one version through.`;
const refusedByAge = (run: { readonly stdout: string; readonly stderr: string }) =>
  AGE_REFUSALS.some((code) => `${run.stdout}\n${run.stderr}`.includes(code));

const installedVersion = Effect.fn("preflight.installedVersion")(function* (app: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const text = yield* fs
    .readFileString(path.join(app, "node_modules/@elmeragroup/fuse/package.json"))
    .pipe(Effect.option);
  if (text._tag === "None") return "none";
  const decoded = Schema.decodeOption(Schema.fromJsonString(Schema.Struct({ version: Schema.String })))(
    text.value
  );
  return decoded._tag === "Some" ? decoded.value.version : "unreadable";
});

/**
 * Checks that a fresh add of `@elmeragroup/fuse@canary` installs the pinned version, as a setup
 * agent runs it, and that a fixture that depends on Fuse installs it twice as a pass does: resolved
 * once, then from that lockfile with `--frozen-lockfile`, which is where pnpm checks the lockfile
 * against the minimum release age.
 *
 * @param version - The pinned version.
 * @param env - The environment with the pin.
 * @param fixture - A fixture folder that depends on `@elmeragroup/fuse`.
 * @returns Nothing, or `PreflightFailed` saying what was installed instead, or that the machine's
 *   minimum release age refused the version.
 */
export const checkPin = Effect.fn("preflight.checkPin")(function* (
  version: string,
  env: Environment,
  fixture: string
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const failed = (message: string) => new PreflightFailed({ message });
  const root = yield* fs.makeTempDirectoryScoped({ prefix: `${TEMPORARY_PREFIX}pin-` });
  const fresh = path.join(root, "fresh");
  yield* fs.makeDirectory(fresh);
  yield* fs.writeFileString(path.join(fresh, "package.json"), '{ "name": "pin-check", "private": true }\n');
  const add = yield* runCommand({
    executable: "pnpm",
    args: ["add", "@elmeragroup/fuse@canary", "--ignore-scripts"],
    cwd: fresh,
    env,
    timeout: INSTALL_TIMEOUT,
  });
  if (!succeeded(add)) {
    return yield* failed(
      refusedByAge(add)
        ? ageMessage(version)
        : `pnpm add @elmeragroup/fuse@canary under the pin failed:\n${outputTail(add, 12)}`
    );
  }
  const added = yield* installedVersion(fresh);
  if (added !== version)
    return yield* failed(`pnpm add @elmeragroup/fuse@canary installed ${added}, and the run pins ${version}`);
  const resolved = path.join(root, "resolved");
  yield* fs.copy(fixture, resolved);
  const resolve = yield* runCommand({
    executable: "pnpm",
    args: ["install"],
    cwd: resolved,
    env,
    timeout: INSTALL_TIMEOUT,
  });
  if (!succeeded(resolve))
    return yield* failed(
      refusedByAge(resolve)
        ? ageMessage(version)
        : `Installing a fixture under the pin failed:\n${outputTail(resolve, 12)}`
    );
  const frozen = path.join(root, "frozen");
  yield* fs.copy(fixture, frozen);
  yield* fs.copyFile(path.join(resolved, "pnpm-lock.yaml"), path.join(frozen, "pnpm-lock.yaml"));
  const install = yield* runCommand({
    executable: "pnpm",
    args: ["install", "--frozen-lockfile"],
    cwd: frozen,
    env,
    timeout: INSTALL_TIMEOUT,
  });
  if (!succeeded(install))
    return yield* failed(
      refusedByAge(install)
        ? ageMessage(version)
        : `A frozen install of a fixture's lockfile failed:\n${outputTail(install, 12)}`
    );
  const reinstalled = yield* installedVersion(frozen);
  if (reinstalled !== version)
    return yield* failed(
      `A frozen install of a fixture's lockfile installed ${reinstalled}, and the run pins ${version}`
    );
}, Effect.scoped);

/** The command a setup agent runs, which the Fuse server's docs give it. */
const AGENT_ADD = ["add", "@elmeragroup/fuse@canary"] as const;

/**
 * Installs each frozen fixture as a cell does, through the cell's own install, and then adds Fuse
 * in that copy as a setup agent does, before the pass starts any cell. A fixture that installs no
 * Fuse still meets the machine's minimum release age when its agent adds it, so every fixture is
 * checked both ways.
 *
 * @param fixtures - The pass's frozen fixtures.
 * @param env - The environment every cell starts with, with the pin.
 * @param version - The pinned version, which the add must install.
 * @returns Nothing, or `PreflightFailed` naming the fixture and saying when the minimum release
 *   age refused the version.
 */
export const checkCellInstalls = Effect.fn("preflight.checkCellInstalls")(function* (
  fixtures: ReadonlyMap<FixtureName, FrozenFixture>,
  env: Environment,
  version: string
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const failed = (message: string) => new PreflightFailed({ message });
  for (const [name, fixture] of fixtures) {
    yield* Effect.scoped(
      Effect.gen(function* () {
        const root = yield* fs.makeTempDirectoryScoped({ prefix: `${TEMPORARY_PREFIX}install-` });
        const app = path.join(root, "app");
        const installed = yield* installFixture(fixture, app, env).pipe(Effect.result);
        if (installed._tag === "Failure")
          return yield* failed(
            AGE_REFUSALS.some((code) => installed.failure.message.includes(code))
              ? ageMessage(version)
              : `The ${name} fixture does not install as a cell installs it: ${installed.failure.message}`
          );
        const add = yield* runCommand({
          executable: "pnpm",
          args: AGENT_ADD,
          cwd: app,
          env,
          timeout: INSTALL_TIMEOUT,
        });
        if (!succeeded(add))
          return yield* failed(
            refusedByAge(add)
              ? ageMessage(version)
              : `pnpm ${AGENT_ADD.join(" ")} in the installed ${name} fixture failed:\n${outputTail(add, 12)}`
          );
        const added = yield* installedVersion(app);
        if (added !== version)
          return yield* failed(
            `pnpm ${AGENT_ADD.join(" ")} in the installed ${name} fixture installed ${added}, and the run pins ${version}`
          );
      })
    );
  }
});

/** What the preflight found for one planted app. */
export type PlantedCheck = {
  readonly app: PlantedApp;
  /** The script checks, or why the app could not be installed. */
  readonly result:
    | { readonly _tag: "checked"; readonly checks: readonly CheckResult[] }
    | { readonly _tag: "uninstallable"; readonly reason: string };
};

/**
 * Installs a planted app under the pin in a folder the scope removes, and runs its task's script
 * checks, which build it.
 *
 * @param app - The planted app.
 * @param task - Its task.
 * @param env - The environment with the pin.
 * @returns The installed app's folder, with its built `dist`, and the checks.
 */
export const buildPlanted = Effect.fn("preflight.buildPlanted")(function* (
  app: PlantedApp,
  task: Task,
  env: Environment
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: `${TEMPORARY_PREFIX}planted-` });
  const directory = path.join(root, "app");
  yield* fs.copy(app.directory, directory);
  const install = yield* runCommand({
    executable: "pnpm",
    args: ["install"],
    cwd: directory,
    env,
    timeout: INSTALL_TIMEOUT,
  });
  if (!succeeded(install))
    return { directory, result: { _tag: "uninstallable", reason: outputTail(install, 8) } } as const;
  const checked = yield* checkApp(directory, task, env);
  return { directory, result: { _tag: "checked", checks: checked.checks } } as const;
});

/** Why a planted app fails the preflight, or `undefined` when it holds. */
function plantedProblem(check: PlantedCheck): string | undefined {
  const { app, result } = check;
  if (result._tag === "uninstallable") return `${app.name}: pnpm install failed:\n${result.reason}`;
  const failed = result.checks.filter((entry) => !entry.passed);
  const build = result.checks.find((entry) => entry.id === "build");
  if (build?.passed !== true)
    return `${app.name} does not build: ${build?.detail.split("\n")[0] ?? "no build check"}`;
  if (app.expect === "pass" && failed.length > 0)
    return `${app.name} is correct and fails ${failed.map((entry) => `${entry.id} (${entry.detail.split("\n")[0] ?? ""})`).join(", ")}`;
  return undefined;
}

/**
 * Runs the preflight.
 *
 * @param packageRoot - `tooling/skill-evals`.
 * @param tasks - The plan's trap tasks; planted apps of other tasks are skipped.
 * @param version - The pinned version.
 * @param env - The environment with the pin.
 * @returns Each planted app's checks, or `PreflightFailed` naming what does not hold.
 */
export const preflight = Effect.fn("preflight")(function* (
  packageRoot: string,
  tasks: readonly Task[],
  version: string,
  env: Environment
) {
  const path = yield* Path.Path;
  const failed = (cause: { readonly message: string }) => new PreflightFailed({ message: cause.message });
  yield* Console.log(`Preflight: a fresh add and a frozen install of @elmeragroup/fuse@${version}`);
  yield* checkPin(version, env, path.join(packageRoot, "fixtures/vite-plain-fuse")).pipe(
    Effect.catchTags({
      PlatformError: (cause) => Effect.fail(failed(cause)),
      CommandUnstartable: (cause) => Effect.fail(failed(cause)),
    })
  );
  const planted = (yield* loadPlanted(path.join(packageRoot, "fixtures/planted")).pipe(
    Effect.mapError(failed)
  )).flatMap((app) => {
    const task = tasks.find((entry) => entry.id === app.task);
    return task === undefined ? [] : [{ app, task }];
  });
  yield* Console.log(`Preflight: installing, building and checking ${String(planted.length)} planted app(s)`);
  const checks = yield* Effect.forEach(
    planted,
    ({ app, task }) =>
      Effect.scoped(buildPlanted(app, task, env)).pipe(
        Effect.map(({ result }): PlantedCheck => ({ app, result })),
        Effect.catchTags({
          PlatformError: (cause) =>
            Effect.succeed<PlantedCheck>({ app, result: { _tag: "uninstallable", reason: cause.message } }),
          CommandUnstartable: (cause) =>
            Effect.succeed<PlantedCheck>({ app, result: { _tag: "uninstallable", reason: cause.message } }),
        })
      ),
    { concurrency: 2 }
  );
  for (const check of checks) {
    const scripts =
      check.result._tag === "checked"
        ? check.result.checks.map((entry) => `${entry.id} ${entry.passed ? "pass" : "fail"}`).join(", ")
        : "uninstallable";
    yield* Console.log(`  ${check.app.name} (${check.app.task}, expects ${check.app.expect}): ${scripts}`);
  }
  const problems = checks.flatMap((check) => {
    const problem = plantedProblem(check);
    return problem === undefined ? [] : [problem];
  });
  if (problems.length > 0) {
    return yield* new PreflightFailed({
      message: `The preflight fails against Fuse ${version}, so no pass starts:\n- ${problems.join("\n- ")}`,
    });
  }
  yield* Console.log(
    `Preflight: the pin holds, every planted app builds, and every correct one passes its script checks`
  );
  return checks;
});
