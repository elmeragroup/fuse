import { NodeServices } from "@effect/platform-node";
import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import { tmpdir } from "node:os";
import path from "node:path";

import { Gh } from "../src/gh.ts";

const fakeGhNeedingSpawner = Gh.layerWith({
  repoRoot: tmpdir(),
  executable: process.execPath,
  baseArgs: [path.join(import.meta.dirname, "fixture/fake-gh.mjs")],
});

const fakeGh = fakeGhNeedingSpawner.pipe(Layer.provide(NodeServices.layer));

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

describe("Gh", () => {
  it.live("returns gh's output", () =>
    Effect.gen(function* () {
      const gh = yield* Gh;
      assert.strictEqual(yield* gh.edit(["pr", "edit", "182"], tmpdir()), "pr edit 182");
    }).pipe(Effect.provide(fakeGh))
  );

  it.live("fails with gh's stderr", () =>
    Effect.gen(function* () {
      const gh = yield* Gh;
      const failure = yield* Effect.flip(gh.edit(["fail"], tmpdir()));
      assert.strictEqual(failure.message, "gh could not edit the PR: fake gh refused");
    }).pipe(Effect.provide(fakeGh))
  );

  it.live("kills gh and waits for it to exit when the upload is interrupted", () =>
    Effect.gen(function* () {
      const spawned = yield* Deferred.make<ChildProcessSpawner.ChildProcessHandle>();
      // The spawner registers gh's cleanup in Gh.edit's scope before `spawn` returns the handle,
      // so the test can interrupt as soon as it has it.
      const reportSpawn = Layer.updateService(ChildProcessSpawner.ChildProcessSpawner, (node) =>
        ChildProcessSpawner.make((command) =>
          node.spawn(command).pipe(Effect.tap((handle) => Deferred.succeed(spawned, handle)))
        )
      );

      yield* Effect.gen(function* () {
        const gh = yield* Gh;
        const upload = yield* Effect.forkChild(gh.edit(["hang"], tmpdir()));
        const handle = yield* Effect.raceFirst(
          Deferred.await(spawned),
          Fiber.join(upload).pipe(
            Effect.flatMap((output) =>
              Effect.die(`gh exited with "${output}" before the test could interrupt it`)
            )
          )
        );
        // If Gh leaves gh running, kill it here so a failing run leaves no process behind.
        yield* Effect.addFinalizer(() =>
          handle.isRunning.pipe(
            Effect.flatMap((running) => (running ? handle.kill({ killSignal: "SIGKILL" }) : Effect.void)),
            Effect.ignore
          )
        );
        assert.isTrue(isAlive(handle.pid));

        yield* Fiber.interrupt(upload);

        // Fiber.interrupt returns once the finalizers ran, so gh is already gone.
        assert.isFalse(isAlive(handle.pid));
      }).pipe(
        Effect.scoped,
        Effect.provide(fakeGhNeedingSpawner.pipe(reportSpawn, Layer.provide(NodeServices.layer)))
      );
    })
  );
});
