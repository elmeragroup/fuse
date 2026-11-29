/**
 * Starts the Fuse MCP server. It reads its settings from the environment (`config.ts`), and a
 * catalog or skill that does not load stops it with a nonzero exit before it listens. Every log
 * entry, the usage lines of `usage-log.ts` among them, goes to stdout as one JSON object per line.
 * A server that cannot start, or stops on an error, writes one entry at level `ERROR` whose
 * `message` is `The server stopped on an error.` and whose `cause` holds the error and its stack
 * as one JSON string, then exits with code 1 once stdout has taken the whole entry.
 *
 * Usage: node dist/main.mjs, beside catalog.json and skills/, or set FUSE_CATALOG_FILE and
 * FUSE_SKILLS_DIR.
 */

import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Runtime from "effect/Runtime";

import { JsonLogger } from "./json-logger.ts";
import { ServerLive } from "./server.ts";

const program = Layer.launch(ServerLive).pipe(
  Effect.tapCause((cause) =>
    Cause.hasInterruptsOnly(cause) ? Effect.void : Effect.logError("The server stopped on an error.", cause)
  ),
  Effect.provide(JsonLogger)
);

/**
 * The default teardown, which after an error exits only once stdout has written what is queued.
 * Stdout to a pipe, as in a container, writes asynchronously, and an exit before then cuts the fatal
 * entry at the pipe's buffer, 64 KiB, which leaves a line that does not parse. A write's callback
 * runs after every write queued before it.
 *
 * A signal exits at once, as the default does: waiting there would hold the process for as long as
 * nothing reads its stdout.
 */
const teardown: Runtime.Teardown = (exit, onExit) =>
  Runtime.defaultTeardown(exit, (code) => {
    if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
      process.stdout.write("", () => onExit(code));
    } else {
      onExit(code);
    }
  });

// runMain would report the error itself, outside the JSON logger, as text over many lines.
NodeRuntime.runMain(program, { disableErrorReporting: true, teardown });
