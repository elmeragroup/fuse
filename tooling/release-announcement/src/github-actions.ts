/**
 * The GitHub Actions side of a step: its annotations and its exit code.
 *
 * Annotations are workflow commands on standard output, escaped as the runner expects, so a
 * message cannot end its command early or start another.
 */

import { NodeRuntime } from "@effect/platform-node";
import * as Cause from "effect/Cause";
import * as Config from "effect/Config";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";

/** An annotation's level. */
type AnnotationLevel = "notice" | "warning" | "error";

/**
 * Writes an annotation that the run's summary shows.
 *
 * @param level - The annotation's level.
 * @param message - Its text, which may span lines.
 * @returns An effect that writes it.
 */
export function annotate(level: AnnotationLevel, message: string): Effect.Effect<void> {
  // The runner's escaping for a command's data (actions/toolkit, `escapeData`).
  const data = message.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
  return Console.log(`::${level}::${data}`);
}

/**
 * Runs a step's program as the process's main program. A typed failure becomes an error
 * annotation with its message and exit code 1; a defect is logged in full with exit code 1.
 *
 * @param program - The step, with every service it needs provided.
 */
export function runStep<E extends { readonly message: string }>(program: Effect.Effect<void, E>): void {
  program.pipe(
    Effect.tapError((error) =>
      annotate(
        "error",
        error instanceof Config.ConfigError
          ? `A setting is missing or invalid: ${error.cause.message}`
          : error.message
      )
    ),
    Effect.tapCause((cause) =>
      Cause.hasDies(cause) ? Effect.logFatal("The step failed unexpectedly", cause) : Effect.void
    ),
    NodeRuntime.runMain({ disableErrorReporting: true })
  );
}
