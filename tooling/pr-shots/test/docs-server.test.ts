import { NodeFileSystem, NodeServices } from "@effect/platform-node";
import { afterAll, assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as PlatformError from "effect/PlatformError";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Schema from "effect/Schema";
import * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { DocsServer } from "../src/docs-server.ts";
import type { DocsServerConfig } from "../src/docs-server.ts";

const decodeJson = Schema.decodeEffect(Schema.fromJsonString(Schema.Unknown));

const ORIGINAL = '/// <reference types="next" />\n// the checked-in original\n';
const REWRITTEN = "// rewritten by the fake server\n";
const ROUTE = "/components/button";
/** Where every start in this file sends its output. The tests run one at a time. */
const SERVER_LOG = path.join(tmpdir(), `pr-shots-docs-server-${String(process.pid)}.log`);

afterAll(() => rm(SERVER_LOG, { force: true }));

/** A docs server whose process is the fake in `fixture/fake-docs-server.mjs`, run in `cwd`. */
function fakeServer(
  cwd: string,
  overrides: Partial<DocsServerConfig> & {
    readonly mode?: "serve" | "cooperative" | "hang" | "exit-code" | "exit-signal";
  } = {}
) {
  const { mode = "serve", ...config } = overrides;
  return DocsServer.layerWith({
    name: "fake server",
    prepare: { name: "fake prepare", cwd, executable: process.execPath, args: ["-e", ""], env: {} },
    cwd,
    command: (port) => ({
      executable: process.execPath,
      args: [path.join(import.meta.dirname, "fixture/fake-docs-server.mjs"), "launcher", String(port), mode],
      env: {},
    }),
    restoredFile: path.join(cwd, "next-env.d.ts"),
    readyTimeout: Duration.seconds(20),
    // The fake launcher ignores SIGTERM, so every stop waits this long before its SIGKILL.
    forceKillAfter: Duration.millis(100),
    lockFile: path.join(cwd, "cache/pr-shots.lock"),
    ...config,
  }).pipe(Layer.provide(NodeServices.layer));
}

/** A temp directory holding the original `next-env.d.ts`, removed with the scope. */
const checkout = Effect.acquireRelease(
  Effect.promise(async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "pr-shots-docs-"));
    await writeFile(path.join(dir, "next-env.d.ts"), ORIGINAL);
    return dir;
  }),
  (dir) => Effect.promise(() => rm(dir, { recursive: true, force: true }))
);

const readText = (file: string) => Effect.promise(() => readFile(file, "utf8"));

/** The pids the fake server's processes logged, by role. */
function loggedPids(cwd: string) {
  return Effect.promise(() =>
    readFile(path.join(cwd, "fake-server.log"), "utf8").then(
      (log) =>
        log
          .trim()
          .split("\n")
          .map((line) => line.split(" "))
          .map(([role, pid]) => ({ role, pid: Number(pid) })),
      () => []
    )
  );
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Waits up to three seconds for every pid to be gone, then reports which are left. */
const survivors = Effect.fnUntraced(function* (pids: readonly number[]) {
  for (let attempt = 0; attempt < 30 && pids.some(isAlive); attempt += 1) {
    yield* Effect.sleep(Duration.millis(100));
  }
  return pids.filter(isAlive);
});

/** Whether a file exists. */
function exists(file: string) {
  return Effect.promise(() =>
    readFile(file).then(
      () => true,
      () => false
    )
  );
}

/** Whether anything still answers on the origin. */
function answers(origin: URL) {
  return Effect.promise(() =>
    // @effect-diagnostics-next-line globalFetchInEffect:off -- pr-shots wires no HttpClient, and this check needs only whether a request lands
    fetch(origin).then(
      () => true,
      () => false
    )
  );
}

/** Starts the server in a fiber that keeps it until interrupted, like a run taking shots. */
const startAndHold = Effect.fnUntraced(function* (layer: ReturnType<typeof fakeServer>) {
  const serving = yield* Deferred.make<URL>();
  const fiber = yield* Effect.forkChild(
    Effect.scoped(
      Effect.gen(function* () {
        const docs = yield* DocsServer;
        yield* Deferred.succeed(
          serving,
          yield* (yield* docs.reserve).start({ route: ROUTE, log: SERVER_LOG })
        );
        return yield* Effect.never;
      })
    ).pipe(Effect.provide(layer))
  );
  return { fiber, origin: yield* Deferred.await(serving) };
});

/** Runs one start to completion inside its own scope. */
function startOnce(layer: ReturnType<typeof fakeServer>) {
  return Effect.scoped(
    Effect.gen(function* () {
      const docs = yield* DocsServer;
      return yield* (yield* docs.reserve).start({ route: ROUTE, log: SERVER_LOG });
    })
  ).pipe(Effect.provide(layer));
}

describe("DocsServer", () => {
  it.live(
    "records the process group and the snapshot while it runs, then stops the whole group, restores next-env.d.ts and removes the record when the run is interrupted",
    () =>
      Effect.gen(function* () {
        const cwd = yield* checkout;
        const recordFile = path.join(cwd, "cache/pr-shots.lock.server.json");
        const { fiber, origin } = yield* startAndHold(fakeServer(cwd));
        assert.isTrue(yield* answers(origin));
        assert.strictEqual(yield* readText(path.join(cwd, "next-env.d.ts")), REWRITTEN);
        const pids = yield* loggedPids(cwd);
        assert.deepStrictEqual(
          pids.map(({ role }) => role),
          ["launcher", "worker"]
        );
        assert.deepStrictEqual(yield* decodeJson(yield* readText(recordFile)), {
          group: pids[0]?.pid,
          file: path.join(cwd, "next-env.d.ts"),
          snapshot: { _tag: "content", content: ORIGINAL },
        });

        yield* Fiber.interrupt(fiber);

        assert.deepStrictEqual(yield* survivors(pids.map(({ pid }) => pid)), []);
        assert.isFalse(yield* answers(origin));
        assert.strictEqual(yield* readText(path.join(cwd, "next-env.d.ts")), ORIGINAL);
        assert.isFalse(yield* exists(recordFile));
      }).pipe(Effect.scoped)
  );

  it.live("writes the server's output to the log, including what it prints as it stops", () =>
    Effect.gen(function* () {
      const cwd = yield* checkout;
      // The launcher exits on SIGTERM, so the stop never reaches its SIGKILL.
      const { fiber, origin } = yield* startAndHold(
        fakeServer(cwd, { mode: "cooperative", forceKillAfter: Duration.minutes(1) })
      );

      yield* Fiber.interrupt(fiber);

      const log = yield* readText(SERVER_LOG);
      assert.include(log, `worker listening on ${origin.port}\n`);
      assert.include(log, "launcher stopping on SIGTERM\n");
    }).pipe(Effect.scoped)
  );

  for (const mode of ["exit-code", "exit-signal"] as const) {
    it.live(`kills a worker that outlives its launcher (${mode}) before it restores and unlocks`, () =>
      Effect.gen(function* () {
        const cwd = yield* checkout;
        // Whether the start fails on the launcher's exit or serves first depends on timing;
        // either way the scope closes here.
        yield* Effect.exit(startOnce(fakeServer(cwd, { mode })));

        const pids = yield* loggedPids(cwd);
        assert.deepStrictEqual(
          pids.map(({ role }) => role),
          ["launcher", "worker"]
        );
        // No waiting: the scope closed only once the whole group was gone.
        assert.deepStrictEqual(pids.map(({ pid }) => pid).filter(isAlive), []);
        // The worker rewrote next-env.d.ts every 20 ms while it lived, and every pid is gone, so
        // the original is there only if the restore ran after it died.
        assert.strictEqual(yield* readText(path.join(cwd, "next-env.d.ts")), ORIGINAL);
        const lock = yield* Effect.promise(() =>
          readFile(path.join(cwd, "cache/pr-shots.lock")).then(
            () => "present",
            () => "gone"
          )
        );
        assert.strictEqual(lock, "gone");
      }).pipe(Effect.scoped)
    );
  }

  it.live("fails with DocsServerFailed when the command cannot start", () =>
    Effect.gen(function* () {
      const cwd = yield* checkout;
      const failure = yield* Effect.flip(
        startOnce(
          fakeServer(cwd, {
            command: () => ({ executable: path.join(cwd, "no-such-node"), args: [], env: {} }),
          })
        )
      );
      assert.strictEqual(failure._tag, "DocsServerFailed");
      assert.include(failure.message, "fake server could not start");
      assert.strictEqual(yield* readText(path.join(cwd, "next-env.d.ts")), ORIGINAL);
    }).pipe(Effect.scoped)
  );

  it.live("gives up at the ready timeout on a server that accepts a request and never answers", () =>
    Effect.gen(function* () {
      const cwd = yield* checkout;
      const failure = yield* Effect.flip(
        startOnce(fakeServer(cwd, { mode: "hang", readyTimeout: Duration.seconds(2) }))
      );
      assert.strictEqual(failure._tag, "DocsServerFailed");
      assert.include(failure.message, `fake server did not serve ${ROUTE} within 2s`);
      const pids = yield* loggedPids(cwd);
      assert.strictEqual(pids.length, 2);
      assert.deepStrictEqual(yield* survivors(pids.map(({ pid }) => pid)), []);
      assert.strictEqual(yield* readText(path.join(cwd, "next-env.d.ts")), ORIGINAL);
    }).pipe(Effect.scoped, Effect.timeout(Duration.seconds(20)))
  );

  it.live("fails before starting anything when next-env.d.ts exists but cannot be read", () =>
    Effect.gen(function* () {
      const cwd = yield* checkout;
      const nextEnv = path.join(cwd, "next-env.d.ts");
      yield* Effect.promise(() => chmod(nextEnv, 0o000));
      const failure = yield* Effect.flip(startOnce(fakeServer(cwd)));
      yield* Effect.promise(() => chmod(nextEnv, 0o644));

      assert.strictEqual(failure._tag, "DocsServerFailed");
      assert.include(failure.message, `Could not read ${nextEnv}`);
      assert.include(failure.message, "EACCES");
      assert.deepStrictEqual(yield* loggedPids(cwd), []);
      assert.strictEqual(yield* readText(nextEnv), ORIGINAL);
    }).pipe(Effect.scoped)
  );

  it.live("refuses a second run on the same checkout and names the run that holds it", () =>
    Effect.gen(function* () {
      const cwd = yield* checkout;
      const { fiber } = yield* startAndHold(fakeServer(cwd));

      const second = yield* Effect.flip(startOnce(fakeServer(cwd)));
      assert.strictEqual(second._tag, "DocsServerFailed");
      assert.include(second.message, `pid ${String(process.pid)}`);
      // The second run started no process and left the first run's rewrite alone.
      assert.strictEqual((yield* loggedPids(cwd)).length, 2);
      assert.strictEqual(yield* readText(path.join(cwd, "next-env.d.ts")), REWRITTEN);

      yield* Fiber.interrupt(fiber);
      assert.strictEqual(yield* readText(path.join(cwd, "next-env.d.ts")), ORIGINAL);
    }).pipe(Effect.scoped)
  );

  // Oracle: the step's own stderr. Its last 30 lines show what failed; the line before them is cut.
  for (const exit of [
    { how: "a non-zero exit", script: "process.exit(1)", details: ["fake prepare", "code 1"] },
    // The script names no signal, so the signal in the message can only come from the exit's cause.
    { how: "a signal", script: "process.kill(process.pid)", details: ["fake prepare", "SIGTERM"] },
  ] as const) {
    it.live(
      `does not start the server when the prepare step ends with ${exit.how}, and shows its last 30 lines`,
      () =>
        Effect.gen(function* () {
          const cwd = yield* checkout;
          // `writeSync` puts every line in the pipe before the step exits.
          const script = `const { writeSync } = require("node:fs"); for (let line = 1; line <= 40; line += 1) writeSync(2, "diagnostic " + line + "\\n"); ${exit.script};`;
          const failure = yield* Effect.flip(
            startOnce(
              fakeServer(cwd, {
                prepare: {
                  name: "fake prepare",
                  cwd,
                  executable: process.execPath,
                  args: ["-e", script],
                  env: {},
                },
              })
            )
          );

          assert.strictEqual(failure._tag, "DocsServerFailed");
          const lines = failure.message.split("\n");
          assert.include(lines, "diagnostic 40");
          assert.include(lines, "diagnostic 11");
          assert.notInclude(lines, "diagnostic 10");
          for (const detail of exit.details) {
            assert.include(failure.message, detail);
          }
          assert.deepStrictEqual(yield* loggedPids(cwd), []);
          assert.strictEqual(yield* readText(path.join(cwd, "next-env.d.ts")), ORIGINAL);
        }).pipe(Effect.scoped)
    );
  }

  it.live("keeps the crash record when the restore fails, and the next start recovers the file from it", () =>
    Effect.gen(function* () {
      const cwd = yield* checkout;
      const nextEnv = path.join(cwd, "next-env.d.ts");
      const recordFile = path.join(cwd, "cache/pr-shots.lock.server.json");
      const { fiber } = yield* startAndHold(fakeServer(cwd));
      assert.strictEqual(yield* readText(nextEnv), REWRITTEN);
      // The restore cannot write the file back.
      yield* Effect.promise(() => chmod(nextEnv, 0o444));

      yield* Fiber.interrupt(fiber);
      yield* Effect.promise(() => chmod(nextEnv, 0o644));
      assert.strictEqual(yield* readText(nextEnv), REWRITTEN);
      assert.isTrue(yield* exists(recordFile));
      const record: unknown = yield* decodeJson(yield* readText(recordFile));
      assert.deepInclude(record, { snapshot: { _tag: "content", content: ORIGINAL } });

      // The lock was freed. A start that still cannot write the file reports it and keeps the
      // record.
      yield* Effect.promise(() => chmod(nextEnv, 0o444));
      const blocked = yield* Effect.flip(startOnce(fakeServer(cwd)));
      yield* Effect.promise(() => chmod(nextEnv, 0o644));
      assert.strictEqual(blocked._tag, "DocsServerFailed");
      assert.include(blocked.message, `Could not restore ${nextEnv}: EACCES`);
      assert.include(blocked.message, `${recordFile} keeps what it held`);
      assert.isTrue(yield* exists(recordFile));

      // Once it can, the next start puts the original back before it snapshots.
      const { fiber: next } = yield* startAndHold(fakeServer(cwd));
      yield* Fiber.interrupt(next);
      assert.strictEqual(yield* readText(nextEnv), ORIGINAL);
      assert.isFalse(yield* exists(recordFile));
    }).pipe(Effect.scoped)
  );
});

/** What the stub process service saw, in order: each command it was asked to run, and turbo's exit. */
type Event =
  | { readonly _tag: "Spawned"; readonly words: readonly string[]; readonly cwd: string | undefined }
  | { readonly _tag: "TurboExited" };

/**
 * A process service that records every command. `turbo` runs as a stub whose `exitCode` records
 * the exit and reports 0. Every other command fails to spawn, so no server process exists and no
 * stop signals a real process group.
 */
function stubSpawner(events: Event[]) {
  return Layer.succeed(
    ChildProcessSpawner.ChildProcessSpawner,
    ChildProcessSpawner.make((command) =>
      Effect.gen(function* () {
        if (command._tag !== "StandardCommand") {
          return yield* Effect.die("the docs server runs no piped command");
        }
        events.push({
          _tag: "Spawned",
          words: [command.command, ...command.args.map(String)],
          cwd: command.options.cwd,
        });
        if (path.basename(command.command) !== "turbo") {
          return yield* PlatformError.systemError({
            _tag: "NotFound",
            module: "ChildProcess",
            method: "spawn",
            description: "the stub runs only turbo",
          });
        }
        let exited = false;
        const exitCode = Effect.sync(() => {
          exited = true;
          events.push({ _tag: "TurboExited" });
          return ChildProcessSpawner.ExitCode(0);
        });
        return ChildProcessSpawner.makeHandle({
          pid: ChildProcessSpawner.ProcessId(-1),
          exitCode,
          exitStatus: Effect.map(exitCode, (code) => ({ _tag: "Exited" as const, code })),
          isRunning: Effect.sync(() => !exited),
          kill: () => Effect.void,
          stdin: Sink.drain,
          stdout: Stream.empty,
          stderr: Stream.empty,
          all: Stream.empty,
          getInputFd: () => Sink.drain,
          getOutputFd: () => Stream.empty,
          unref: Effect.succeed(Effect.void),
        });
      })
    )
  );
}

/** A repo root whose `apps/docs` holds nothing, removed with the scope. */
const repoRoot = Effect.acquireRelease(
  Effect.promise(() => mkdtemp(path.join(tmpdir(), "pr-shots-repo-"))),
  (dir) => Effect.promise(() => rm(dir, { recursive: true, force: true }))
);

describe("DocsServer.layerNextDev", () => {
  // Oracle: test/docs-dev-graph.test.mjs holds that docs' `dev` task depends only on `dev:prepare`,
  // so the local server runs that task from the repo root and starts `next dev` after it exits.
  it.live(
    "runs turbo's dev:prepare for docs from the repo root, and starts next dev only after turbo exits",
    () =>
      Effect.gen(function* () {
        const root = yield* repoRoot;
        const events: Event[] = [];
        const failure = yield* Effect.flip(
          startOnce(
            DocsServer.layerNextDev(root).pipe(
              Layer.provide(Layer.merge(stubSpawner(events), NodeFileSystem.layer))
            )
          )
        );

        const [turbo, exited, server, ...rest] = events;
        assert.deepStrictEqual(rest, []);
        assert.strictEqual(turbo?._tag, "Spawned");
        if (turbo?._tag !== "Spawned") return;
        assert.strictEqual(path.basename(turbo.words[0] ?? ""), "turbo");
        assert.strictEqual(turbo.cwd, root);
        assert.deepStrictEqual(
          turbo.words.slice(1).filter((word) => !word.startsWith("--output-logs")),
          ["run", "dev:prepare", "--filter=docs"]
        );
        assert.deepStrictEqual(exited, { _tag: "TurboExited" });
        assert.strictEqual(server?._tag, "Spawned");
        if (server?._tag !== "Spawned") return;
        assert.include([...server.words], "dev");
        // The stub refuses the next dev spawn, so the start ends there.
        assert.include(failure.message, "next dev could not start");
      }).pipe(Effect.scoped)
  );
});
