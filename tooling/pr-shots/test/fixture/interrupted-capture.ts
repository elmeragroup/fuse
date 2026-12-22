/**
 * Takes a shot of the origin in `argv` as `pnpm shots` does, under the same runtime, and prints
 * "cleaned up" once a finalizer of the run has finished. The finalizer stands in for the docs
 * server's stop, which takes longer than closing the browser does.
 */

import { NodeRuntime, NodeServices } from "@effect/platform-node";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { tmpdir } from "node:os";

import { Capture } from "../../src/capture.ts";
import { planShots } from "../../src/shot-plan.ts";
import { shotOptions } from "../parse-argv.ts";

const origin = new URL(process.argv[2] ?? "");
const options = shotOptions(["interrupted", "--route", "/"]);

Effect.gen(function* () {
  yield* Effect.addFinalizer(() =>
    // oxlint-disable-next-line tests/no-fixed-delay -- it stands in for a slow stop, and the test waits for the line after it
    Effect.sleep("500 millis").pipe(Effect.andThen(Console.log("cleaned up")))
  );
  const capture = yield* Capture;
  const shots = planShots(options, "viewport").map((row) => row.after);
  yield* capture.capture({ origin, sourceLabel: "fixture", options, shots, outDir: tmpdir() });
}).pipe(
  Effect.scoped,
  Effect.provide(Capture.layer.pipe(Layer.provide(NodeServices.layer))),
  NodeRuntime.runMain
);
