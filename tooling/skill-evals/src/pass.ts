/**
 * What a pass prepares once, before any cell: a snapshot of the server's inputs that both arms
 * read, and each fixture resolved once into a frozen lockfile, with the checks on its untouched
 * install.
 */

import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import { createHash } from "node:crypto";

import type { FrozenFixture, PassInputs } from "./cell.ts";
import { TEMPORARY_PREFIX } from "./cell.ts";
import { checkApp } from "./check-app.ts";
import type { CheckResult } from "./checks.ts";
import { outputTail, runCommand, succeeded } from "./command.ts";
import { hashTree } from "./freeze.ts";
import type { Environment } from "./isolation.ts";
import type { InputDigest } from "./report.ts";
import type { FixtureName, Task } from "./task.ts";

/** A pass input could not be read, copied or resolved. */
export class PassUnprepared extends Schema.TaggedError<PassUnprepared>()("PassUnprepared", {
  message: Schema.String,
}) {}

/** Where the checkout keeps what the server reads. */
export type CheckoutInputs = {
  readonly serverBundle: string;
  readonly catalogFile: string;
  readonly skillsDirectory: string;
  /** The rubrics of the trap tasks, which may not exist before they are written. */
  readonly rubricsDirectory: string;
  readonly taskFile: string;
};

const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

/**
 * Copies the server bundle, the catalog, the skill folders and the task file into the run's
 * `inputs` folder, and hashes each file.
 *
 * @param from - The files in the checkout.
 * @param runDirectory - The run's folder.
 * @returns The snapshot both arms read, its task file and the digests.
 */
export const snapshotInputs = Effect.fn("pass.snapshotInputs")(function* (
  from: CheckoutInputs,
  runDirectory: string
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const failed = (cause: { readonly message: string }) =>
    new PassUnprepared({ message: `Snapshotting the inputs failed: ${cause.message}` });
  const directory = path.join(runDirectory, "inputs");
  const snapshot = {
    serverBundle: path.join(directory, "server/main.mjs"),
    catalogFile: path.join(directory, "catalog.json"),
    skillsDirectory: path.join(directory, "skills"),
    rubricsDirectory: path.join(directory, "rubrics"),
    taskFile: path.join(directory, "tasks.json"),
  };
  yield* fs.makeDirectory(path.join(directory, "server"), { recursive: true }).pipe(Effect.mapError(failed));
  yield* fs.copyFile(from.serverBundle, snapshot.serverBundle).pipe(Effect.mapError(failed));
  yield* fs.copyFile(from.catalogFile, snapshot.catalogFile).pipe(Effect.mapError(failed));
  yield* fs.copyFile(from.taskFile, snapshot.taskFile).pipe(Effect.mapError(failed));
  yield* fs.copy(from.skillsDirectory, snapshot.skillsDirectory).pipe(Effect.mapError(failed));
  yield* fs.makeDirectory(snapshot.rubricsDirectory, { recursive: true }).pipe(Effect.mapError(failed));
  const rubricFiles = (yield* fs.readDirectory(from.rubricsDirectory).pipe(Effect.orElseSucceed(() => [])))
    .filter((name) => name.endsWith(".md"))
    .sort();
  for (const name of rubricFiles) {
    yield* fs
      .copyFile(path.join(from.rubricsDirectory, name), path.join(snapshot.rubricsDirectory, name))
      .pipe(Effect.mapError(failed));
  }

  const digest = (name: string, file: string) =>
    fs.readFile(file).pipe(
      Effect.mapBoth({
        onSuccess: (bytes): InputDigest => ({ name, sha256: sha256(bytes) }),
        onFailure: failed,
      })
    );
  const skills = new Map<string, string>();
  const skillDigests: InputDigest[] = [];
  const folders = (yield* fs.readDirectory(snapshot.skillsDirectory).pipe(Effect.mapError(failed))).sort();
  for (const folder of folders) {
    const file = path.join(snapshot.skillsDirectory, folder, "SKILL.md");
    if (!(yield* fs.exists(file).pipe(Effect.orElseSucceed(() => false)))) continue;
    skills.set(`skill://${folder}/SKILL.md`, yield* fs.readFileString(file).pipe(Effect.mapError(failed)));
    skillDigests.push(yield* digest(`skills/${folder}/SKILL.md`, file));
  }
  const rubricDigests: InputDigest[] = [];
  for (const name of rubricFiles)
    rubricDigests.push(yield* digest(`rubrics/${name}`, path.join(snapshot.rubricsDirectory, name)));
  const inputs: PassInputs = { ...snapshot, skills };
  return {
    inputs,
    taskFile: snapshot.taskFile,
    digests: [
      yield* digest("apps/mcp/dist/main.mjs", snapshot.serverBundle),
      yield* digest("catalog.json", snapshot.catalogFile),
      ...skillDigests,
      ...rubricDigests,
      yield* digest("tasks.json", snapshot.taskFile),
    ],
  };
});

const INSTALL_TIMEOUT = Duration.minutes(5);

/**
 * Copies each fixture the tasks use into the run's folder once, resolves it once, keeps its
 * lockfile there for every cell to install from, and checks each task against its untouched
 * install.
 *
 * @param tasks - The pass's tasks.
 * @param fixtureSource - The folder each fixture is copied from: `tooling/skill-evals/fixtures/<name>`,
 *   or an earlier pass's copy.
 * @param runDirectory - The run's folder.
 * @param env - The environment the installs and checks start with.
 * @param lockfiles - Each fixture's lockfile from an earlier pass, which the install keeps instead
 *   of resolving the fixture again, or an empty map to resolve every fixture.
 * @returns The frozen fixtures, each task's untouched checks, each lockfile's digest and the Fuse
 *   version each fixture installs, `none` when it installs none.
 */
export const freezeFixtures = Effect.fn("pass.freezeFixtures")(function* (
  tasks: readonly Task[],
  fixtureSource: (name: FixtureName) => string,
  runDirectory: string,
  env: Environment,
  lockfiles: ReadonlyMap<FixtureName, string>
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const fixtures = new Map<FixtureName, FrozenFixture>();
  const untouched: Record<string, readonly CheckResult[]> = {};
  const digests: InputDigest[] = [];
  const fuseVersions: Record<string, string> = {};
  for (const name of [...new Set(tasks.map((task) => task.fixture))]) {
    const failed = (cause: { readonly message: string }) =>
      new PassUnprepared({ message: `Resolving the ${name} fixture failed: ${cause.message}` });
    yield* Effect.scoped(
      Effect.gen(function* () {
        const root = yield* fs
          .makeTempDirectoryScoped({ prefix: `${TEMPORARY_PREFIX}fixture-` })
          .pipe(Effect.mapError(failed));
        const app = path.join(root, "app");
        // The pass copies the fixture once and hashes the copy, and every cell starts from it, so
        // an edit to the checkout during the pass reaches no cell.
        const directory = path.join(runDirectory, "inputs/fixtures", name, "source");
        yield* fs.copy(fixtureSource(name), directory).pipe(Effect.mapError(failed));
        digests.push({
          name: `fixtures/${name}`,
          sha256: yield* hashTree(directory).pipe(Effect.mapError(failed)),
        });
        yield* fs.copy(directory, app).pipe(Effect.mapError(failed));
        const earlier = lockfiles.get(name);
        if (earlier !== undefined) {
          yield* fs.copyFile(earlier, path.join(app, "pnpm-lock.yaml")).pipe(Effect.mapError(failed));
        }
        const install = yield* runCommand({
          executable: "pnpm",
          args: earlier === undefined ? ["install"] : ["install", "--frozen-lockfile"],
          cwd: app,
          env,
          timeout: INSTALL_TIMEOUT,
        }).pipe(Effect.mapError(failed));
        if (!succeeded(install))
          return yield* failed({ message: `pnpm install failed:\n${outputTail(install, 20)}` });
        const lockfile = path.join(runDirectory, "inputs/fixtures", name, "pnpm-lock.yaml");
        yield* fs.makeDirectory(path.dirname(lockfile), { recursive: true }).pipe(Effect.mapError(failed));
        yield* fs.copyFile(path.join(app, "pnpm-lock.yaml"), lockfile).pipe(Effect.mapError(failed));
        const bytes = yield* fs.readFile(lockfile).pipe(Effect.mapError(failed));
        digests.push({ name: `fixtures/${name}/pnpm-lock.yaml`, sha256: sha256(bytes) });
        fixtures.set(name, { directory, lockfile });
        for (const task of tasks.filter((entry) => entry.fixture === name)) {
          const checked = yield* checkApp(app, task, env).pipe(Effect.mapError(failed));
          untouched[task.id] = checked.checks;
          fuseVersions[name] = checked.fuseVersion ?? "none";
        }
      })
    );
  }
  return { fixtures, untouched, digests, fuseVersions };
});
