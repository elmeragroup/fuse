import { NodeRuntime, NodeServices } from "@effect/platform-node";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import type * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import { resolve } from "node:path";

import { checkReleasePr, ReleaseError, retryRelease } from "@elmeragroup/internal/release";

import type { FinishedAttempt } from "./release-attempt.ts";
import { attemptCommand } from "./release-attempt.ts";
import type { FinishedRelease } from "./release-output.ts";
import { finishedRelease, outcomeLine, writePublished } from "./release-output.ts";
import type { WorkspacePackage } from "./release-package.ts";
import { readPublicPackages, releasePackages, resolveRetryPackage } from "./release-package.ts";
import { ATTEMPT_GRACE_SECONDS, ATTEMPT_TIMEOUT_MINUTES, supervisedAttempt } from "./release-supervise.ts";

/** A command line of the release CLI, parsed. */
type ReleaseCommand =
  | { mode: "check-pr" }
  | { mode: "publish"; commit: string }
  | { mode: "retry"; tag: string };

/** The CLI's usage line. */
const USAGE = "Usage: pnpm release check-pr | publish <commit> | retry <record-tag>";

/** Parses the CLI's arguments, failing with the usage line. */
function parseReleaseCommand(argv: readonly string[]): Effect.Effect<ReleaseCommand, ReleaseError> {
  const [mode, target] = argv;
  if (mode === "check-pr" && argv.length === 1) return Effect.succeed({ mode });
  if (argv.length === 2 && target !== undefined && target.length > 0) {
    if (mode === "publish") return Effect.succeed({ mode, commit: target });
    if (mode === "retry") return Effect.succeed({ mode, tag: target });
  }
  return Effect.fail(new ReleaseError({ message: USAGE }));
}

/** A package that did not release, with the error that stopped it. */
type PackageFailure = { readonly name: string; readonly error: ReleaseError };

/**
 * Releases every public package from the checked commit, one attempt each, in workspace order. A
 * failed or timed-out attempt fails its package alone. After every attempt the `published` output
 * is written again with every release finished so far, so the step's output holds them even when
 * the job is stopped mid-batch. When any package did not release, or the output could not be
 * written, the command then fails naming each, with each error as a cause. A failed write is named
 * by the package whose attempt came before it.
 *
 * @param packages - The public workspace packages.
 * @param commit - The checked commit.
 * @param attempt - Each package's attempt, which the CLI runs as a supervised child process.
 * @returns An effect that fails, after every attempt, when any package did not release.
 */
export function publish<R>(
  packages: readonly WorkspacePackage[],
  commit: string,
  attempt: (pkg: WorkspacePackage, commit: string) => Effect.Effect<FinishedAttempt, ReleaseError, R>
): Effect.Effect<void, ReleaseError, R> {
  return Effect.gen(function* () {
    const released: FinishedRelease[] = [];
    const failures: PackageFailure[] = [];
    const unwritten: ReleaseError[] = [];
    for (const each of packages) {
      const result = yield* Effect.result(attempt(each, commit));
      if (result._tag === "Success") {
        if (result.success.released !== undefined) released.push(result.success.released);
        yield* Effect.logInfo(result.success.line);
      } else {
        failures.push({ name: each.name, error: result.failure });
        yield* Effect.logError(`${each.name} did not release: ${result.failure.message}`);
      }
      const written = yield* Effect.result(writePublished(released));
      if (written._tag === "Failure") {
        unwritten.push(
          new ReleaseError({
            message: `The published output was not written after ${each.name}'s attempt: ${written.failure.message}`,
            cause: written.failure,
          })
        );
      }
    }
    const reasons = [
      ...(failures.length === 0
        ? []
        : [
            `${String(failures.length)} of ${String(packages.length)} packages did not release: ` +
              failures.map(({ name, error }) => `${name}: ${error.message}`).join("; "),
          ]),
      ...unwritten.map((error) => error.message),
    ];
    if (reasons.length > 0) {
      const message = reasons.join(". ");
      return yield* new ReleaseError({
        message,
        cause: new AggregateError([...failures.map(({ error }) => error), ...unwritten], message),
      });
    }
  });
}

function run(
  command: ReleaseCommand,
  checkoutRoot: string
): Effect.Effect<void, ReleaseError, ChildProcessSpawner.ChildProcessSpawner> {
  switch (command.mode) {
    case "check-pr":
      return Effect.flatMap(releasePackages(checkoutRoot), checkReleasePr);
    case "publish":
      return Effect.flatMap(readPublicPackages(checkoutRoot), (packages) =>
        publish(
          packages,
          command.commit,
          supervisedAttempt({
            command: attemptCommand(checkoutRoot),
            deadline: Duration.minutes(ATTEMPT_TIMEOUT_MINUTES),
            grace: Duration.seconds(ATTEMPT_GRACE_SECONDS),
          })
        )
      );
    case "retry":
      return Effect.gen(function* () {
        const pkg = yield* resolveRetryPackage(checkoutRoot, command.tag);
        const outcome = yield* retryRelease(pkg, command.tag);
        yield* Effect.logInfo(outcomeLine({ pkg, outcome }));
        const released = finishedRelease({ pkg, outcome });
        yield* writePublished(released === undefined ? [] : [released]);
      });
  }
}

if (import.meta.main) {
  parseReleaseCommand(process.argv.slice(2)).pipe(
    Effect.flatMap((command) => run(command, resolve(import.meta.dirname, ".."))),
    Effect.provide(NodeServices.layer),
    NodeRuntime.runMain
  );
}
