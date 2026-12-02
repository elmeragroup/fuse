/**
 * Serves the docs app from this checkout with `next dev` on a free port, as a scoped resource.
 *
 * Before it starts `next dev`, it runs `dev:prepare`, the one task the docs `dev` task depends on
 * in `apps/docs/turbo.json`, so it gets the same dependency builds and generation as `pnpm dev`. A
 * fresh checkout has no `apps/docs/src/generated`, which the docs app imports, so without the step
 * a page such as `/components/checkbox` answers 500. Turbo's cache makes the step quick when
 * nothing changed.
 *
 * The server writes to its own output directory, named through `DOCS_DIST_DIR` in
 * `apps/docs/next.config.ts`, so it leaves both builds the docs suites serve untouched:
 * `apps/docs/.next`, the production build the `server` suite serves, and `apps/docs/.cache/next-e2e`,
 * the build `docs#test:e2e` serves. It lives under `apps/docs/node_modules/.cache`, which git and
 * the dev watcher ignore, and persists between runs so Turbopack's cache keeps later starts fast.
 *
 * One residual write into `apps/docs/.next` remains. The `next dev` launcher learns the output
 * directory from its worker only when the worker reports the server ready. A SIGTERM before that
 * runs the launcher's shutdown handler with its fallback, `.next`, and the handler records a
 * session-stopped telemetry event and writes it to `.next/cache/_events_<pid>_<hex>.json`. The
 * deferred record skips the `NEXT_TELEMETRY_DISABLED` check, and no environment variable or config
 * sets the launcher's fallback (Next 16.4.0, `dist/cli/next-dev.js` and `dist/telemetry/storage.js`).
 * So an interrupt in the first seconds of a start can leave that one small file in `.next`. It
 * is not a build output, and neither suite reads it.
 */

import * as Cause from "effect/Cause";
import * as Console from "effect/Console";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Schema from "effect/Schema";
import * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import { readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import path from "node:path";

import { holdLock } from "./file-lock.ts";

/** The local docs server did not come up. */
export class DocsServerFailed extends Schema.TaggedError<DocsServerFailed>()("DocsServerFailed", {
  message: Schema.String,
}) {}

/** The process a docs server runs, for a given port. */
export type ServerCommand = {
  /** The executable. */
  readonly executable: string;
  /** Its arguments. */
  readonly args: readonly string[];
  /** Variables added to the inherited environment. */
  readonly env: Readonly<Record<string, string>>;
};

/** A command that runs to completion before the server starts. */
export type PrepareCommand = ServerCommand & {
  /** How messages name the step, such as `turbo run generate`. */
  readonly name: string;
  /** The directory it runs in. */
  readonly cwd: string;
};

/** How a `DocsServer` starts its process and which file the process rewrites. */
export type DocsServerConfig = {
  /** How messages name the server, such as `next dev`. */
  readonly name: string;
  /** Writes what the server reads, such as generated sources, before the server starts. */
  readonly prepare: PrepareCommand;
  /** The directory the process runs in. */
  readonly cwd: string;
  /** The command that serves on the given port. */
  readonly command: (port: number) => ServerCommand;
  /** A file the process rewrites while it runs, restored when the server stops. */
  readonly restoredFile: string;
  /** How long the first answer for the route may take. */
  readonly readyTimeout: Duration.Duration;
  /** How long the process group may take to exit after SIGTERM before it gets SIGKILL. */
  readonly forceKillAfter: Duration.Duration;
  /** The lock file that keeps a second run off the same checkout while this server runs. */
  readonly lockFile: string;
};

/** Where a started server answers first and where its output goes. */
type ServerStart = {
  /** The route the server must serve without a server error before the start succeeds. */
  readonly route: string;
  /** The file the server's output goes to as it arrives, replaced on each start. */
  readonly log: string;
};

/** The checkout's local docs server, held by this run until its scope closes. */
export type ReservedDocsServer = {
  /**
   * Start the server and wait until it serves the route without a server error. Its output goes
   * to the log for as long as it runs, so a run that fails after the start still leaves it.
   * Closing the scope stops the server's whole process group, then restores the rewritten file,
   * whether the run succeeded, failed or was interrupted.
   */
  readonly start: (start: ServerStart) => Effect.Effect<URL, DocsServerFailed, Scope.Scope>;
};

/** A local docs server that lives as long as the scope that started it. */
export class DocsServer extends Context.Service<
  DocsServer,
  {
    /**
     * Take the checkout's lock, so no other run uses or touches the local docs server, and
     * return the only handle that starts it. A run reserves before it takes any shot; closing
     * the scope frees the lock after the server has stopped and the file is restored. Fails
     * with the holder's pid when another run has it, and with `ServerStillRunning` when a run
     * that crashed left its server running.
     */
    readonly reserve: Effect.Effect<ReservedDocsServer, DocsServerFailed | ServerStillRunning, Scope.Scope>;
  }
>()("@elmeragroup/pr-shots/DocsServer") {
  /**
   * A server for `config`'s command, run through the platform's process service.
   *
   * @param config - The process to run, the file it rewrites and the lock it holds.
   * @returns A layer whose `start` runs that process.
   */
  static readonly layerWith = (config: DocsServerConfig) =>
    Layer.effect(
      DocsServer,
      Effect.gen(function* () {
        return makeDocsServer(
          config,
          yield* ChildProcessSpawner.ChildProcessSpawner,
          yield* FileSystem.FileSystem
        );
      })
    );

  /** `next dev` for `apps/docs` in the checkout at `repoRoot`. */
  static readonly layerNextDev = (repoRoot: string) => DocsServer.layerWith(nextDevConfig(repoRoot));
}

/** The output directory, relative to `apps/docs`. */
const DIST_DIR = "node_modules/.cache/pr-shots-next";

/**
 * `next dev` for the checkout's docs app. `next dev` points `next-env.d.ts` at its own output
 * directory. The file is gitignored but the docs type-check reads it, so the server restores it.
 * The lock sits in the output directory, which every run on this checkout shares.
 */
function nextDevConfig(repoRoot: string): DocsServerConfig {
  const docsRoot = path.join(repoRoot, "apps/docs");
  return {
    name: "next dev",
    prepare: {
      name: "turbo run dev:prepare",
      cwd: repoRoot,
      executable: path.join(repoRoot, "node_modules/.bin/turbo"),
      args: ["run", "dev:prepare", "--filter=docs", "--output-logs=errors-only"],
      env: {},
    },
    cwd: docsRoot,
    command: (port) => ({
      executable: process.execPath,
      args: [
        path.join(docsRoot, "node_modules/next/dist/bin/next"),
        "dev",
        // Not `127.0.0.1`: see the loopback note in `apps/docs/src/proxy.ts`.
        "--hostname",
        "localhost",
        "--port",
        String(port),
      ],
      env: { DOCS_DIST_DIR: DIST_DIR, NEXT_TELEMETRY_DISABLED: "1" },
    }),
    restoredFile: path.join(docsRoot, "next-env.d.ts"),
    readyTimeout: Duration.minutes(3),
    forceKillAfter: Duration.seconds(5),
    lockFile: path.join(docsRoot, DIST_DIR, "pr-shots.lock"),
  };
}

function makeDocsServer(
  config: DocsServerConfig,
  spawner: ChildProcessSpawner.ChildProcessSpawner["Service"],
  fs: FileSystem.FileSystem
): DocsServer["Service"] {
  const recordFile = crashRecordFile(config);
  const start = Effect.fn("DocsServer.start")(function* ({ route, log }: ServerStart) {
    yield* prepare(config.prepare, spawner);
    // Finalizers run in reverse: the process group is gone before the file comes back. The
    // crash record goes only once the file is back; when it cannot come back, the record keeps
    // what it held, and the next run's `reserve` restores it from there.
    const before = yield* Effect.acquireRelease(snapshot(config.restoredFile), (taken) =>
      putBack(taken, recordFile).pipe(Effect.catch((failure) => Console.error(failure.message)))
    );
    // Opened before the spawn, so it closes after the drain below has stopped.
    const output = yield* Effect.acquireRelease(openServerLog(fs, log), (opened) => opened.close);
    const port = yield* freePort;
    const origin = new URL(`http://localhost:${String(port)}`);
    yield* Effect.annotateCurrentSpan({ port, route });

    const command = config.command(port);
    const handle = yield* spawner
      .spawn(
        ChildProcess.make(command.executable, [...command.args], {
          cwd: config.cwd,
          env: command.env,
          extendEnv: true,
          stdin: "ignore",
          forceKillAfter: config.forceKillAfter,
        })
      )
      .pipe(
        Effect.mapError(
          (cause) => new DocsServerFailed({ message: `${config.name} could not start: ${cause.message}` })
        )
      );

    // Draining the output also keeps a full pipe from blocking the server, so the drain goes on
    // after the log stops taking it.
    const drain = yield* handle.all.pipe(
      Stream.runForEach(output.write),
      Effect.catch((cause) => output.cutShort(`reading the server's output failed: ${cause.message}`)),
      Effect.forkScoped
    );
    // The kill signals the whole process group and waits while any of it lives, after the launcher
    // exited too, so a worker that holds the port is gone before the file is restored and the lock
    // freed. A kill fails when the group is already gone, so only a group that is still there is
    // reported. This finalizer is added after the drain's fork, so the group stops while the drain
    // still reads, and what it prints as it stops reaches the log before the scope interrupts the
    // drain.
    yield* Effect.addFinalizer(() =>
      handle.kill({ forceKillAfter: config.forceKillAfter }).pipe(
        Effect.exit,
        Effect.andThen(
          Effect.suspend(() =>
            groupAlive(handle.pid)
              ? Console.error(
                  `${config.name}'s process group ${String(handle.pid)} survived SIGKILL; stop it by hand.`
                )
              : Effect.void
          )
        ),
        Effect.andThen(Fiber.join(drain).pipe(Effect.timeoutOption(DRAIN_WAIT))),
        Effect.flatMap((drained) =>
          Option.isSome(drained)
            ? Effect.void
            : output.cutShort(`its output did not end within ${Duration.format(DRAIN_WAIT)} of the stop`)
        )
      )
    );
    yield* writeCrashRecord(recordFile, { group: handle.pid, snapshot: before });

    const progress = { last: "no response" };
    const exited = handle.exitCode.pipe(
      Effect.flatMap((code) =>
        Effect.fail(output.failed(`${config.name} exited with code ${String(code)} before serving ${route}`))
      ),
      Effect.catchTag("PlatformError", (cause) => Effect.fail(output.failed(cause.message)))
    );
    // The timeout covers the whole wait, so it also aborts a request that never completes.
    yield* Effect.raceFirst(pollRoute(new URL(route, origin), progress), exited).pipe(
      Effect.timeoutOrElse({
        duration: config.readyTimeout,
        orElse: () =>
          Effect.fail(
            output.failed(
              `${config.name} did not serve ${route} within ${Duration.format(config.readyTimeout)} (${progress.last})`
            )
          ),
      })
    );
    return origin;
  });

  // The lock is taken in the reserving scope, before the start's scope opens, so it is freed
  // after the start's finalizers: the process group is gone and the file is back before another
  // run can snapshot it.
  //
  // A run killed with SIGKILL skips its finalizers, so its detached server lives on and
  // next-env.d.ts stays rewritten. The crash record it left says which process group to look
  // for and what the file held. `recover` runs before a stale lock is reclaimed, and again once
  // the lock is held, for a record whose lock was deleted by hand.
  const reserve = holdLock(config.lockFile, "the local docs server of this checkout", {
    beforeReclaim: recover(recordFile),
  }).pipe(
    Effect.catchTags({
      LockHeld: (cause) => Effect.fail(new DocsServerFailed({ message: cause.message })),
      LockNeedsRecovery: (cause) => Effect.fail(new DocsServerFailed({ message: cause.message })),
      LockFailed: (cause) => Effect.fail(new DocsServerFailed({ message: cause.message })),
    }),
    Effect.andThen(recover(recordFile)),
    Effect.as<ReservedDocsServer>({ start })
  );
  return { reserve };
}

/** How long a stop waits for the drain to read what the stopped group printed last. */
const DRAIN_WAIT = Duration.seconds(1);

/** How many of the server's last output lines a failed start shows. */
const TAIL_LINES = 30;

/** The most characters of output kept for those lines, so one long line cannot keep it all. */
const TAIL_CHARS = 16_384;

/** The server's output on its way to its log file. */
type ServerLog = {
  /** Writes a chunk to the file and keeps the end of the output. Never fails. */
  readonly write: (chunk: Uint8Array) => Effect.Effect<void>;
  /** Stops writing to the file for the reason given, unless an earlier reason stopped it. */
  readonly cutShort: (reason: string) => Effect.Effect<void>;
  /** A failed start, with the last lines of the output and where the rest of it is. */
  readonly failed: (reason: string) => DocsServerFailed;
  /** Closes the file and reports, with its path, why it may not hold all of the output. */
  readonly close: Effect.Effect<void>;
};

/** The end of the server's output, and why the log file stopped, once it has. */
type ServerLogState = { tail: string; broken: string | null };

/**
 * Opens, or replaces, the file the server's output goes to. Once a write fails or the reading is
 * cut short, it writes nothing more, so the file never holds output with a gap in it, and closing
 * it reports why the file may be incomplete. Only the end of the output stays in memory.
 */
const openServerLog = Effect.fnUntraced(function* (fs: FileSystem.FileSystem, file: string) {
  const scope = yield* Scope.make();
  const handle = yield* fs.open(file, { flag: "w" }).pipe(
    Scope.provide(scope),
    Effect.mapError((cause) => new DocsServerFailed({ message: `Could not open ${file}: ${cause.message}` }))
  );
  const decoder = new TextDecoder();
  const state: ServerLogState = { tail: "", broken: null };
  const cutShort = (reason: string) => {
    state.broken ??= reason;
  };
  return {
    write: (chunk) =>
      Effect.suspend(() => {
        state.tail = keepTail(state.tail + decoder.decode(chunk, { stream: true }));
        return state.broken === null
          ? handle
              .writeAll(chunk)
              .pipe(
                Effect.catch((cause) => Effect.sync(() => cutShort(`writing to it failed: ${cause.message}`)))
              )
          : Effect.void;
      }),
    cutShort: (reason) => Effect.sync(() => cutShort(reason)),
    failed: (reason) => {
      const tail = state.tail.trimEnd().split("\n").slice(-TAIL_LINES).join("\n");
      const where =
        state.broken === null
          ? `Its output goes to ${file}.`
          : `${file} may not hold all of its output: ${state.broken}.`;
      return new DocsServerFailed({
        message: [reason, tail, where].filter((part) => part !== "").join("\n"),
      });
    },
    close: Scope.close(scope, Exit.void).pipe(
      Effect.exit,
      Effect.flatMap((closed) => {
        if (Exit.isFailure(closed)) {
          cutShort(`closing it failed: ${messageOf(Cause.squash(closed.cause))}`);
        }
        return state.broken === null
          ? Effect.void
          : Console.error(`${file} may not hold all of the docs server's output: ${state.broken}.`);
      })
    ),
  } satisfies ServerLog;
});

/** The text's last {@link TAIL_LINES} lines, at most {@link TAIL_CHARS} characters of them. */
function keepTail(text: string): string {
  const lines = text.split("\n");
  const kept = lines.length > TAIL_LINES + 1 ? lines.slice(-(TAIL_LINES + 1)).join("\n") : text;
  return kept.slice(-TAIL_CHARS);
}

/**
 * Runs the step to completion and fails, with the end of its output, when it exits with anything
 * but 0 or by a signal. Its scope stops the step's process group on an interrupt.
 */
const prepare = Effect.fn("DocsServer.prepare")(function* (
  step: PrepareCommand,
  spawner: ChildProcessSpawner.ChildProcessSpawner["Service"]
) {
  yield* Console.log(`Running ${step.name} for the docs app…`);
  const output: string[] = [];
  const exit = yield* Effect.scoped(
    Effect.gen(function* () {
      const handle = yield* spawner
        .spawn(
          ChildProcess.make(step.executable, [...step.args], {
            cwd: step.cwd,
            env: step.env,
            extendEnv: true,
            stdin: "ignore",
            forceKillAfter: Duration.seconds(5),
          })
        )
        .pipe(
          Effect.mapError(
            (cause) => new DocsServerFailed({ message: `${step.name} could not run: ${cause.message}` })
          )
        );
      const drained = yield* handle.all.pipe(
        Stream.decodeText(),
        Stream.runForEach((chunk) => Effect.sync(() => output.push(chunk))),
        Effect.ignore,
        Effect.forkScoped
      );
      // A signal exit fails `exitCode`. The result keeps it until the drain below has run, so the
      // failure still shows what the step printed before the signal.
      const result = yield* Effect.result(handle.exitCode);
      // The output may still hold the step's last lines. A process the step leaves running, such
      // as turbo's daemon, can keep the pipe open, so the wait for the rest is short.
      yield* Fiber.join(drained).pipe(Effect.timeout(Duration.seconds(1)), Effect.ignore);
      return result;
    })
  );
  if (exit._tag === "Success" && exit.success === 0) {
    return;
  }
  // The platform error's own message names only the command; its cause names the signal.
  const reason =
    exit._tag === "Failure"
      ? `${step.name} stopped before it finished: ${messageOf(exit.failure.cause ?? exit.failure)}`
      : `${step.name} exited with code ${String(exit.success)}`;
  const tail = output.join("").trimEnd().split("\n").slice(-30).join("\n");
  const message = `${reason}, so the docs app has nothing to serve`;
  return yield* new DocsServerFailed({ message: tail === "" ? message : `${message}\n${tail}` });
});

/** Polls the route until the server answers it with anything but a server error. */
const pollRoute = Effect.fn("DocsServer.pollRoute")(function* (url: URL, progress: { last: string }) {
  for (;;) {
    const status = yield* Effect.tryPromise({
      try: async (signal) => {
        // @effect-diagnostics-next-line globalFetchInEffect:off -- pr-shots wires no HttpClient, and this readiness poll needs only a status
        const response = await fetch(url, { redirect: "manual", signal });
        await response.arrayBuffer();
        return response.status;
      },
      catch: () => "connection refused",
    }).pipe(Effect.result);
    // The first request after a start can fail while Turbopack is still compiling the route.
    if (status._tag === "Success" && status.success < 500) {
      return;
    }
    progress.last = status._tag === "Success" ? `status ${String(status.success)}` : status.failure;
    yield* Effect.sleep(Duration.millis(500));
  }
});

/** A crashed run left its local docs server running. */
export class ServerStillRunning extends Schema.TaggedError<ServerStillRunning>()("ServerStillRunning", {
  message: Schema.String,
  /** The server's process group. */
  group: Schema.Int,
}) {}

/**
 * What a running server leaves on disk for the next run, in case this one is killed: the
 * server's process group and what the rewritten file held before it started.
 */
const CrashRecord = Schema.Struct({
  group: Schema.Int,
  file: Schema.String,
  snapshot: Schema.Union([
    Schema.TaggedStruct("content", { content: Schema.String }),
    Schema.TaggedStruct("absent", {}),
  ]),
});

/** What a running server leaves on disk for the next run. */
type CrashRecord = typeof CrashRecord.Type;

const decodeCrashRecord = Schema.decodeUnknownOption(Schema.fromJsonString(CrashRecord));
const encodeCrashRecord = Schema.encodeEffect(Schema.fromJsonString(CrashRecord));

/** The crash record sits beside the checkout lock. */
function crashRecordFile(config: DocsServerConfig): string {
  return `${config.lockFile}.server.json`;
}

function writeCrashRecord(
  recordFile: string,
  { group, snapshot: { file, content } }: { readonly group: number; readonly snapshot: Snapshot }
): Effect.Effect<void, DocsServerFailed> {
  const record: CrashRecord = {
    group,
    file,
    snapshot: content === null ? { _tag: "absent" } : { _tag: "content", content },
  };
  const failed = (cause: unknown) =>
    new DocsServerFailed({ message: `Could not write ${recordFile}: ${messageOf(cause)}` });
  return encodeCrashRecord(record).pipe(
    Effect.mapError(failed),
    Effect.flatMap((text) => Effect.tryPromise({ try: () => writeFile(recordFile, text), catch: failed }))
  );
}

/**
 * Puts a rewritten file back as the snapshot holds it, and only then removes the crash record.
 * The normal release and crash recovery both use it, so the record never goes while the file is
 * still rewritten. A failure keeps the record and names the file.
 */
function putBack({ file, content }: Snapshot, recordFile: string): Effect.Effect<void, DocsServerFailed> {
  return Effect.gen(function* () {
    yield* Effect.tryPromise({
      try: () => (content === null ? rm(file, { force: true }) : writeFile(file, content)),
      catch: (cause) =>
        new DocsServerFailed({
          message: `Could not restore ${file}: ${messageOf(cause)}. ${recordFile} keeps what it held, and the next local run restores it from there once it can write the file.`,
        }),
    });
    yield* Effect.tryPromise({
      try: () => rm(recordFile, { force: true }),
      catch: (cause) =>
        new DocsServerFailed({
          message: `Restored ${file}, but could not remove ${recordFile}: ${messageOf(cause)}. Delete it by hand.`,
        }),
    });
  });
}

/**
 * Cleans up after a run that crashed while its server ran. Without a crash record there is
 * nothing to do. While the recorded group lives, it refuses and names the command that stops
 * it. Once the group is gone, it puts the rewritten file back as the record holds it and deletes
 * the record.
 */
function recover(recordFile: string): Effect.Effect<void, DocsServerFailed | ServerStillRunning> {
  return Effect.gen(function* () {
    const text = yield* Effect.tryPromise({
      try: () =>
        readFile(recordFile, "utf8").then(Option.some, (cause: unknown) =>
          absentOn(cause, Option.none<string>())
        ),
      catch: (cause) =>
        new DocsServerFailed({ message: `Could not read ${recordFile}: ${messageOf(cause)}` }),
    });
    if (Option.isNone(text)) {
      return;
    }
    const record = decodeCrashRecord(text.value);
    if (Option.isNone(record)) {
      return yield* new DocsServerFailed({
        message: `${recordFile} is not a crash record pr-shots can read. Check that no local docs server from an earlier run is still running, delete the file, and run again.`,
      });
    }
    const { group, file, snapshot } = record.value;
    if (groupAlive(group)) {
      return yield* new ServerStillRunning({
        message: `A pr-shots run that crashed left its local docs server running as process group ${String(group)}. Stop it with \`kill -TERM -${String(group)}\`, then run again.`,
        group,
      });
    }
    yield* putBack({ file, content: snapshot._tag === "absent" ? null : snapshot.content }, recordFile);
  });
}

/**
 * The value a read takes when its file does not exist. Any other failure rejects again, so the
 * read's `catch` reports it.
 */
function absentOn<A>(cause: unknown, absent: A): A {
  if (errorCode(cause) === "ENOENT") return absent;
  throw cause;
}

/** A file's content before the server touched it, or `null` when it did not exist. */
type Snapshot = { readonly file: string; readonly content: string | null };

/** Reads the file. Only `ENOENT` means absent; any other error stops the start. */
function snapshot(file: string): Effect.Effect<Snapshot, DocsServerFailed> {
  return Effect.tryPromise({
    try: () =>
      readFile(file, "utf8").then(
        (content): Snapshot => ({ file, content }),
        (cause: unknown) => absentOn(cause, { file, content: null })
      ),
    catch: (cause) => new DocsServerFailed({ message: `Could not read ${file}: ${messageOf(cause)}` }),
  });
}

/** Asks the OS for a free loopback port. */
const freePort = Effect.callback<number, DocsServerFailed>((resume) => {
  const server = createServer();
  server.once("error", (cause) => {
    resume(
      Effect.fail(
        new DocsServerFailed({ message: `Could not find a free port on 127.0.0.1: ${cause.message}` })
      )
    );
  });
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    server.close(() => {
      resume(
        address instanceof Object
          ? Effect.succeed(address.port)
          : Effect.fail(new DocsServerFailed({ message: "A TCP server on 127.0.0.1 reported no port" }))
      );
    });
  });
  return Effect.sync(() => {
    server.close();
  });
});

/** Whether any process of the group exists; `EPERM` means one exists under another user. */
function groupAlive(group: number): boolean {
  try {
    process.kill(-group, 0);
    return true;
  } catch (cause) {
    return errorCode(cause) === "EPERM";
  }
}

/** A Node system error's `code`, such as `ENOENT`, or `undefined` for anything else. */
function errorCode(cause: unknown): string | undefined {
  return cause instanceof Error && "code" in cause ? String(cause.code) : undefined;
}

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}
