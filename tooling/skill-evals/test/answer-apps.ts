/**
 * Scores the apps the trap-check tests judge, through `checkApp`, the entry a pass scores with: a
 * task's untouched fixture, or that fixture with an answer from `fixtures/answers/<task>/<answer>`
 * laid over it. Each app installs nothing. Its `@elmeragroup/fuse` is a link to the workspace's
 * packed Fuse build, its `tsc` and `vite` are shims to this package's own, and everything else
 * resolves from this package's `node_modules`, which the apps sit under.
 */

import { NodeServices } from "@effect/platform-node";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as ManagedRuntime from "effect/ManagedRuntime";
import { chmod, cp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

import { Scorer } from "../src/browser.ts";
import { checkApp } from "../src/check-app.ts";
import type { CheckResult } from "../src/checks.ts";
import { scrubEnvironment } from "../src/isolation.ts";
import { loadTasks } from "../src/task.ts";
import type { Task } from "../src/task.ts";

const packageRoot = path.resolve(import.meta.dirname, "..");
const fuseBuild = path.resolve(packageRoot, "../../packages/fuse/dist");
/** Ignored by git and the linters, and inside the package, so the apps resolve its dependencies. */
const appsRoot = path.join(packageRoot, ".artifacts/test-apps");
const require = createRequire(path.join(packageRoot, "package.json"));
const BINARIES = {
  tsc: path.join(path.dirname(require.resolve("typescript/package.json")), "bin/tsc"),
  vite: path.join(path.dirname(require.resolve("vite/package.json")), "bin/vite.js"),
};
/** pnpm would otherwise install the app from the registry before `pnpm exec` and `pnpm run`. */
const ENVIRONMENT = { ...scrubEnvironment(process.env, []), pnpm_config_verify_deps_before_run: "false" };

/**
 * A runtime with Node's services and one Scorer, so a test file launches Chromium once. Dispose it
 * after the file's tests.
 *
 * @returns The runtime.
 */
export function scoringRuntime() {
  return ManagedRuntime.make(Layer.mergeAll(NodeServices.layer, Scorer.layer));
}

/** A runtime from `scoringRuntime`. */
export type ScoringRuntime = ReturnType<typeof scoringRuntime>;

/**
 * The task with this id from `tasks.json`.
 *
 * @param id - The task's id.
 * @returns The task.
 */
export async function taskById(id: string): Promise<Task> {
  const tasks = await Effect.runPromise(
    loadTasks(path.join(packageRoot, "tasks.json")).pipe(Effect.provide(NodeServices.layer))
  );
  const task = tasks.find((entry) => entry.id === id);
  if (task === undefined) throw new Error(`tasks.json has no task ${id}`);
  return task;
}

/**
 * Lays a task's fixture, untouched or with an answer over it, into a new folder, ready to build.
 *
 * @param task - The task.
 * @param key - The app's folder name, unique within the task.
 * @param answer - The answer's folder under `fixtures/answers/<task>`, or `undefined` for the
 *   untouched fixture.
 * @returns The app's folder.
 */
async function prepareApp(task: Task, key: string, answer: string | undefined): Promise<string> {
  const app = path.join(appsRoot, task.id, key);
  await rm(app, { recursive: true, force: true });
  await mkdir(path.dirname(app), { recursive: true });
  await cp(path.join(packageRoot, "fixtures", task.fixture), app, { recursive: true });
  if (answer !== undefined) {
    await cp(path.join(packageRoot, "fixtures/answers", task.id, answer), app, {
      recursive: true,
      force: true,
    });
  }
  const bin = path.join(app, "node_modules/.bin");
  await mkdir(bin, { recursive: true });
  for (const [name, file] of Object.entries(BINARIES)) {
    await writeFile(path.join(bin, name), `#!/bin/sh\nexec "${process.execPath}" "${file}" "$@"\n`);
    await chmod(path.join(bin, name), 0o755);
  }
  const manifest = await readFile(path.join(app, "package.json"), "utf8");
  if (manifest.includes('"@elmeragroup/fuse"')) {
    await mkdir(path.join(app, "node_modules/@elmeragroup"), { recursive: true });
    await symlink(fuseBuild, path.join(app, "node_modules/@elmeragroup/fuse"), "dir");
  }
  return app;
}

/** One app to score: its key, the answer, or `undefined` for the untouched fixture, and its agent's last message. */
export type AppToScore = {
  readonly key: string;
  readonly answer: string | undefined;
  readonly message: string | undefined;
};

/**
 * Lays out, type-checks, builds and checks each app through `checkApp`, four at a time.
 *
 * @param runtime - The file's scoring runtime.
 * @param task - The task.
 * @param apps - The apps.
 * @returns Each app's checks by check id, by the app's key.
 */
export async function scoreApps(
  runtime: ScoringRuntime,
  task: Task,
  apps: readonly AppToScore[]
): Promise<ReadonlyMap<string, ReadonlyMap<string, CheckResult>>> {
  const scored = await runtime.runPromise(
    Effect.forEach(
      apps,
      (app) =>
        Effect.promise(() => prepareApp(task, app.key, app.answer)).pipe(
          Effect.flatMap((directory) => checkApp(directory, task, ENVIRONMENT, app.message)),
          Effect.map((result) => [app.key, new Map(result.checks.map((check) => [check.id, check]))] as const)
        ),
      { concurrency: 4 }
    )
  );
  return new Map(scored);
}

/**
 * The ids of the checks that failed, in the order given.
 *
 * @param results - The checks by id.
 * @returns The failing ids.
 */
export function failing(results: ReadonlyMap<string, CheckResult> | undefined): readonly string[] {
  return [...(results?.values() ?? [])].filter((result) => !result.passed).map((result) => result.id);
}
