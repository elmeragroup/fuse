import { assert, describe, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Result from "effect/Result";

import { Protocols, ServerConfig } from "../src/config.ts";

// Unit under test: the settings layer, read from an environment. Oracle: the token bucket's
// definition in token-bucket.ts. A call takes one whole token, so a burst that is not a positive
// whole number would refuse every call or admit fewer than it says, and startup must name the
// setting that is wrong. A 429 names the wait for the next token in whole seconds, so a refill
// rate at which that wait is not a safe integer would name `Infinity`. For the usage log, config.ts's list of the values that turn it on and off.

/** The settings read from `env`, or the message startup fails with. */
const settingsFrom = (env: Record<string, string>) =>
  Effect.service(ServerConfig).pipe(
    Effect.provide(
      ServerConfig.layer.pipe(Layer.provide(ConfigProvider.layer(ConfigProvider.fromEnvRecord(env))))
    ),
    Effect.mapError((error) => error.message),
    Effect.result
  );

/** The protocol setting read from `env`, or the message startup fails with. */
const protocolsFrom = (env: Record<string, string>) =>
  Effect.service(Protocols).pipe(
    Effect.provide(
      Protocols.layer.pipe(Layer.provide(ConfigProvider.layer(ConfigProvider.fromEnvRecord(env))))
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

  it.effect("fails startup on a refill rate too small for Retry-After to name its wait, naming it", () =>
    Effect.gen(function* () {
      for (const rate of ["5e-324", "1e-17"]) {
        const result = yield* settingsFrom({ FUSE_TOOL_CALLS_PER_SECOND: rate });
        assert.strictEqual(result._tag, "Failure", rate);
        if (result._tag === "Failure") assert.include(result.failure, "FUSE_TOOL_CALLS_PER_SECOND", rate);
        const handshakes = yield* protocolsFrom({
          FUSE_PROTOCOLS: "legacy",
          FUSE_HANDSHAKES_PER_SECOND: rate,
        });
        assert.strictEqual(handshakes._tag, "Failure", rate);
        if (handshakes._tag === "Failure")
          assert.include(handshakes.failure, "FUSE_HANDSHAKES_PER_SECOND", rate);
      }
      const slow = yield* settingsFrom({ FUSE_TOOL_CALLS_PER_SECOND: "1e-9" });
      assert.strictEqual(slow._tag, "Success");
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

// Oracle: the variables `Protocols.layer` documents, which the deploy sets for each app.
describe("Protocols", () => {
  it.effect(
    "reads the legacy setting with its session limits, and the current one with its legacy endpoint",
    () =>
      Effect.gen(function* () {
        const legacy = yield* protocolsFrom({
          FUSE_PROTOCOLS: "legacy",
          FUSE_SESSION_IDLE: "30 minutes",
          FUSE_MAX_SESSIONS: "50",
          FUSE_HANDSHAKES_PER_SECOND: "4",
          FUSE_HANDSHAKE_BURST: "20",
        });
        assert.deepStrictEqual(
          legacy,
          Result.succeed({
            _tag: "Legacy",
            sessions: { idle: Duration.minutes(30), max: 50 },
            handshakes: { refillPerSecond: 4, burst: 20 },
          })
        );
        const current = yield* protocolsFrom({ FUSE_LEGACY_ENDPOINT: "https://mcp-legacy.example/mcp" });
        assert.deepStrictEqual(
          current,
          Result.succeed({ _tag: "Current", legacyEndpoint: new URL("https://mcp-legacy.example/mcp") })
        );
      })
  );

  it.effect("fails startup on session limits that are zero, negative or infinite, naming the setting", () =>
    Effect.gen(function* () {
      for (const idle of ["0 seconds", "-5 minutes", "Infinity"]) {
        const result = yield* protocolsFrom({ FUSE_PROTOCOLS: "legacy", FUSE_SESSION_IDLE: idle });
        assert.strictEqual(result._tag, "Failure", idle);
        if (result._tag === "Failure") assert.include(result.failure, "FUSE_SESSION_IDLE", idle);
      }
      for (const max of ["0", "-1", "1.5", "Infinity"]) {
        const result = yield* protocolsFrom({ FUSE_PROTOCOLS: "legacy", FUSE_MAX_SESSIONS: max });
        assert.strictEqual(result._tag, "Failure", max);
        if (result._tag === "Failure") assert.include(result.failure, "FUSE_MAX_SESSIONS", max);
      }
    })
  );

  it.effect("fails startup on a legacy endpoint that is not http or https, or that holds credentials", () =>
    Effect.gen(function* () {
      for (const endpoint of [
        "file:///etc/passwd",
        "ftp://mcp-legacy.example/mcp",
        "https://deploy:secret@mcp-legacy.example/mcp",
        "https://deploy@mcp-legacy.example/mcp",
      ]) {
        const result = yield* protocolsFrom({ FUSE_LEGACY_ENDPOINT: endpoint });
        assert.strictEqual(result._tag, "Failure", endpoint);
        if (result._tag === "Failure") assert.include(result.failure, "FUSE_LEGACY_ENDPOINT", endpoint);
      }
      const plain = yield* protocolsFrom({ FUSE_LEGACY_ENDPOINT: "http://mcp-legacy.internal:8080/mcp" });
      assert.deepStrictEqual(
        plain,
        Result.succeed({ _tag: "Current", legacyEndpoint: new URL("http://mcp-legacy.internal:8080/mcp") })
      );
    })
  );

  it.effect("fails startup on a protocol setting it does not know, naming it", () =>
    Effect.gen(function* () {
      const result = yield* protocolsFrom({ FUSE_PROTOCOLS: "2025-06-18" });
      assert.strictEqual(result._tag, "Failure");
      if (result._tag === "Failure") assert.include(result.failure, "FUSE_PROTOCOLS");
    })
  );
});
