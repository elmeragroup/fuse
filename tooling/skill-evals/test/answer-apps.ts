/**
 * Builds the apps the behavior-check tests judge: a task's untouched fixture, or that fixture with
 * an answer from `fixtures/answers/<task>/<answer>` laid over it. Each app is built with Vite against
 * the workspace's packed Fuse build, which an app that lists `@elmeragroup/fuse` gets as
 * `node_modules/@elmeragroup/fuse`; everything else resolves from this package's own dependencies.
 */

import { NodeServices } from "@effect/platform-node";
import * as Effect from "effect/Effect";
import { cp, mkdir, readFile, rm, symlink } from "node:fs/promises";
import path from "node:path";
import { build } from "vite";

import { checkBehavior } from "../src/check-app.ts";
import type { CheckResult } from "../src/checks.ts";
import { scrubEnvironment } from "../src/isolation.ts";
import { loadTasks } from "../src/task.ts";
import type { Task } from "../src/task.ts";

const packageRoot = path.resolve(import.meta.dirname, "..");
const fuseBuild = path.resolve(packageRoot, "../../packages/fuse/dist");
/** Inside the package, so the apps resolve Vite, React and the plugins from its `node_modules`. */
const appsRoot = path.join(packageRoot, ".test-apps");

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
 * Builds a task's fixture, untouched or with an answer laid over it, in a new folder.
 *
 * @param task - The task.
 * @param answer - The answer's folder name under `fixtures/answers/<task>`, or `undefined` for the
 *   untouched fixture.
 * @returns The built app's folder.
 */
export async function buildApp(task: Task, answer: string | undefined): Promise<string> {
  const app = path.join(appsRoot, task.id, answer ?? "untouched");
  await rm(app, { recursive: true, force: true });
  await mkdir(path.dirname(app), { recursive: true });
  await cp(path.join(packageRoot, "fixtures", task.fixture), app, { recursive: true });
  if (answer !== undefined) {
    await cp(path.join(packageRoot, "fixtures/answers", task.id, answer), app, {
      recursive: true,
      force: true,
    });
  }
  const manifest = await readFile(path.join(app, "package.json"), "utf8");
  if (manifest.includes('"@elmeragroup/fuse"')) {
    await mkdir(path.join(app, "node_modules/@elmeragroup"), { recursive: true });
    await symlink(fuseBuild, path.join(app, "node_modules/@elmeragroup/fuse"), "dir");
  }
  await build({ root: app, configLoader: "native", logLevel: "silent" });
  return app;
}

/**
 * Runs a task's behavior checks on a built app, as a pass does after the agent.
 *
 * @param app - The built app's folder.
 * @param task - The task.
 * @param finalMessage - What the agent said last, for a check that reads it.
 * @returns The checks by name.
 */
export async function behavior(
  app: string,
  task: Task,
  finalMessage: string | undefined
): Promise<ReadonlyMap<string, CheckResult>> {
  const results = await Effect.runPromise(
    checkBehavior(app, task, scrubEnvironment(process.env, []), finalMessage).pipe(
      Effect.provide(NodeServices.layer)
    )
  );
  return new Map(results.map((result) => [result.name, result]));
}

/**
 * The names of the checks that failed, in the task's order.
 *
 * @param results - The checks by name.
 * @returns The failing names.
 */
export function failing(results: ReadonlyMap<string, CheckResult>): readonly string[] {
  return [...results.values()].filter((result) => !result.passed).map((result) => result.name);
}
