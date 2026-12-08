import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ReleaseError } from "@elmeragroup/internal/release";

import type { AttemptCommand, FinishedAttempt } from "./release-attempt.ts";
import { readAttemptReport } from "./release-attempt.ts";
import type { WorkspacePackage } from "./release-package.ts";
import { releaseError } from "./release-package.ts";

/**
 * How long one package's attempt may run: about 15 minutes of packing and gates, and the engine's
 * two npm confirmations, each of which waits up to 10 minutes (canary.30's `confirmationWindow`).
 * The attempt runs in a child process, so the bound holds while the engine blocks on git, tar or
 * npm. Past it `publish` ends the attempt's process group and fails that package, so the next
 * package still gets its turn within the publish job's `timeout-minutes`, which
 * merge-task-graph.test.mjs holds to this bound and `ATTEMPT_GRACE_SECONDS` for every releasable
 * package.
 */
export const ATTEMPT_TIMEOUT_MINUTES = 35;

/**
 * How long an attempt past its bound has to exit after SIGTERM before its process group is sent
 * SIGKILL. Effect's spawner then waits up to one more second for the group to be gone.
 */
export const ATTEMPT_GRACE_SECONDS = 30;

/**
 * One package's publish attempt as `publish` makes it: the report of a finished attempt, or the
 * attempt's failure.
 */
export type PublishAttempt = (
  pkg: WorkspacePackage,
  commit: string
) => Effect.Effect<FinishedAttempt, ReleaseError, ChildProcessSpawner.ChildProcessSpawner>;

/** How `supervisedAttempt` runs each attempt. */
export type Supervision = {
  /** The command that runs the attempt. */
  readonly command: AttemptCommand;
  /** How long the attempt may run. */
  readonly deadline: Duration.Duration;
  /** How long an attempt past its deadline has after SIGTERM before SIGKILL. */
  readonly grace: Duration.Duration;
};

/**
 * Runs each attempt as a child process in its own process group, and reads its outcome from a
 * report file whose path it passes, so the child's own output stays the job's log. When the
 * deadline passes, the group is sent SIGTERM, then SIGKILL after the grace period, and the next
 * attempt starts only once the child has exited. The group is ended the same way when the parent
 * is interrupted, as the CLI is on SIGINT or SIGTERM, so a cancelled job leaves no attempt running.
 * A finished attempt's report counts even when the deadline then passed, since its release may
 * already be on npm. Any other attempt past its deadline fails as timed out. The SIGTERM also ends
 * the git, tar, npm or pnpm command the attempt was waiting on, and the attempt then reports that
 * command's failure, so the timeout keeps such a report's failure as its cause.
 *
 * @param supervision - The command, the deadline and the grace period.
 * @returns The attempt.
 */
export function supervisedAttempt(supervision: Supervision): PublishAttempt {
  return (pkg, commit) =>
    Effect.gen(function* () {
      const directory = yield* Effect.acquireRelease(
        Effect.try({
          try: () => mkdtempSync(join(tmpdir(), "release-attempt-")),
          catch: releaseError("Could not make a directory for its report"),
        }),
        (made) => Effect.sync(() => rmSync(made, { recursive: true, force: true }))
      );
      const reportFile = join(directory, "report.json");
      const [program, ...args] = supervision.command(pkg, commit, reportFile);
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      // The inner scope ends the process group: at once for an attempt that exited, after the
      // deadline for one that did not.
      const exited = yield* spawner
        .spawn(
          ChildProcess.make(program, args, {
            detached: true,
            stdin: "ignore",
            stdout: "inherit",
            stderr: "inherit",
            killSignal: "SIGTERM",
            forceKillAfter: supervision.grace,
          })
        )
        .pipe(
          Effect.flatMap((handle) => handle.exitStatus),
          Effect.timeoutOption(supervision.deadline),
          Effect.scoped,
          Effect.mapError(
            (cause) => new ReleaseError({ message: `Could not run its attempt: ${cause.message}`, cause })
          )
        );
      const report = Option.getOrUndefined(yield* readAttemptReport(reportFile));
      if (report?._tag === "Success") return report.success;
      const reported = report?.failure;
      if (Option.isNone(exited)) {
        const message = `The attempt did not finish within ${Duration.format(supervision.deadline)}, so its processes were ended`;
        return yield* new ReleaseError(reported === undefined ? { message } : { message, cause: reported });
      }
      if (reported !== undefined) return yield* reported;
      const status = exited.value;
      return yield* new ReleaseError({
        message: `The attempt ${status._tag === "Exited" ? `exited with code ${String(status.code)}` : `was ended by ${status.signal}`} without a report`,
      });
    }).pipe(Effect.scoped);
}
