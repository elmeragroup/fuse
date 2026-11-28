import { assert, describe, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { ServerConfig } from "../src/config.ts";

// Unit under test: the settings layer, read from an environment. Oracle: the token bucket's
// definition in token-bucket.ts. A call takes one whole token, so a burst that is not a positive
// whole number would refuse every call or admit fewer than it says, and startup must name the
// setting that is wrong. For the usage log, config.ts's list of the values that turn it on and off.

/** The settings read from `env`, or the message startup fails with. */
const settingsFrom = (env: Record<string, string>) =>
  Effect.service(ServerConfig).pipe(
    Effect.provide(
      ServerConfig.layer.pipe(Layer.provide(ConfigProvider.layer(ConfigProvider.fromEnvRecord(env))))
    ),
    Effect.mapError((error) => error.message),
    Effect.result
  );

describe("ServerConfig", () => {
  it.effect("fails startup on a tool-call burst that is not a positive whole number, naming it", () =>
    Effect.gen(function* () {
      for (const burst of ["0.5", "2.5", "0", "-3", "many"]) {
        const result = yield* settingsFrom({ FUSE_TOOL_CALL_BURST: burst });
        assert.strictEqual(result._tag, "Failure", burst);
        if (result._tag === "Failure") assert.include(result.failure, "FUSE_TOOL_CALL_BURST", burst);
      }
    })
  );

  it.effect("reads a whole burst and a fractional refill rate", () =>
    Effect.gen(function* () {
      const result = yield* settingsFrom({ FUSE_TOOL_CALL_BURST: "3", FUSE_TOOL_CALLS_PER_SECOND: "0.5" });
      assert.strictEqual(result._tag, "Success");
      if (result._tag === "Success") {
        assert.deepStrictEqual(result.success.toolCalls, { refillPerSecond: 0.5, burst: 3 });
      }
    })
  );

  it.effect(
    "turns the usage log on and off with Effect's boolean spellings, and fails startup on any other",
    () =>
      Effect.gen(function* () {
        const usageLog = (env: Record<string, string>) =>
          settingsFrom(env).pipe(
            Effect.map((result) => (result._tag === "Success" ? result.success.usageLog : result.failure))
          );
        assert.strictEqual(yield* usageLog({}), false);
        for (const on of ["true", "yes", "on", "1", "y"]) {
          assert.strictEqual(yield* usageLog({ FUSE_USAGE_LOG: on }), true, on);
        }
        for (const off of ["", "false", "no", "off", "0", "n"]) {
          assert.strictEqual(yield* usageLog({ FUSE_USAGE_LOG: off }), false, off);
        }
        for (const other of ["maybe", "TRUE", "On", " true", "true "]) {
          assert.include(yield* usageLog({ FUSE_USAGE_LOG: other }), "FUSE_USAGE_LOG", other);
        }
      })
  );
});
