/**
 * The free check a plan runs before any agent: every correct answer in
 * `fixtures/answers/correct.json`, laid over its task's fixture, installed from the registry at the
 * exact Fuse version the plan pins, type-checked, built and scored. The browser suite builds the
 * same answers against the workspace's Fuse, so a published canary that breaks a correct answer, or
 * a check, would otherwise show only in the paid pass.
 */

import * as Console from "effect/Console";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { TEMPORARY_PREFIX } from "./cell.ts";
import { checkApp } from "./check-app.ts";
import { outputTail, runCommand, succeeded } from "./command.ts";
import type { Environment } from "./isolation.ts";
import type { Task } from "./task.ts";

/** The correct answers of each trap task, with the last message their agent would have sent. */
const CorrectAnswers = Schema.Record(
  Schema.String,
  Schema.Array(Schema.Struct({ answer: Schema.NonEmptyString, message: Schema.optional(Schema.String) }))
);

/** The correct answers of each trap task, as `fixtures/answers/correct.json` lists them. */
export type CorrectAnswers = typeof CorrectAnswers.Type;

/** A correct answer failed against the published Fuse, or the preflight could not run. */
export class PreflightFailed extends Schema.TaggedError<PreflightFailed>()("PreflightFailed", {
  message: Schema.String,
}) {}

/**
 * Reads the correct answers.
 *
 * @param file - `fixtures/answers/correct.json`.
 * @returns The answers by task id, or `PreflightFailed` when the file does not parse.
 */
export const loadCorrectAnswers = Effect.fn("preflight.loadCorrectAnswers")(function* (file: string) {
  const fs = yield* FileSystem.FileSystem;
  return yield* fs.readFileString(file).pipe(
    Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(CorrectAnswers))),
    Effect.mapError((cause) => new PreflightFailed({ message: `${file} is invalid: ${cause.message}` }))
  );
});

const INSTALL_TIMEOUT = Duration.minutes(5);

/**
 * Installs, builds and scores every correct answer of the given tasks, two at a time.
 *
 * @param packageRoot - `tooling/skill-evals`.
 * @param tasks - The plan's tasks; answers of other tasks are skipped.
 * @param env - The environment with the plan's Fuse pin, so the answers install what the cells will.
 * @returns The number of answers checked, or `PreflightFailed` naming each check a correct answer failed.
 */
export const preflight = Effect.fn("preflight")(function* (
  packageRoot: string,
  tasks: readonly Task[],
  env: Environment
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const answers = yield* loadCorrectAnswers(path.join(packageRoot, "fixtures/answers/correct.json"));
  const apps = tasks.flatMap((task) => (answers[task.id] ?? []).map((entry) => ({ task, ...entry })));
  yield* Console.log(`Preflight: building ${String(apps.length)} correct answer(s) against the pinned Fuse`);
  const failures = yield* Effect.forEach(
    apps,
    (app) =>
      Effect.scoped(
        Effect.gen(function* () {
          const label = `${app.task.id}/${app.answer}`;
          const root = yield* fs.makeTempDirectoryScoped({ prefix: `${TEMPORARY_PREFIX}preflight-` });
          const directory = path.join(root, "app");
          yield* fs.copy(path.join(packageRoot, "fixtures", app.task.fixture), directory);
          yield* fs.copy(path.join(packageRoot, "fixtures/answers", app.task.id, app.answer), directory, {
            overwrite: true,
          });
          const install = yield* runCommand({
            executable: "pnpm",
            args: ["install"],
            cwd: directory,
            env,
            timeout: INSTALL_TIMEOUT,
          });
          if (!succeeded(install)) return [`${label}: pnpm install failed:\n${outputTail(install, 8)}`];
          const result = yield* checkApp(directory, app.task, env, app.message);
          return result.checks
            .filter((check) => !check.passed)
            .map((check) => `${label} fails ${check.id}: ${check.detail.split("\n")[0] ?? ""}`);
        })
      ).pipe(
        Effect.catchTags({
          PlatformError: (cause) => Effect.succeed([`${app.task.id}/${app.answer}: ${cause.message}`]),
          CommandUnstartable: (cause) => Effect.succeed([`${app.task.id}/${app.answer}: ${cause.message}`]),
          ScorerUnavailable: (cause) => Effect.fail(new PreflightFailed({ message: cause.message })),
        })
      ),
    { concurrency: 2 }
  );
  const failed = failures.flat();
  if (failed.length > 0) {
    return yield* new PreflightFailed({
      message: `A correct answer fails against the pinned Fuse, so no pass starts:\n- ${failed.join("\n- ")}`,
    });
  }
  yield* Console.log(`Preflight: all ${String(apps.length)} correct answer(s) pass`);
  return apps.length;
});
