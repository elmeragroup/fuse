/**
 * The server's settings. The server reads them from the environment once, at startup. A missing or
 * malformed value fails startup with a `ConfigError` that names the variable.
 */

import * as Config from "effect/Config";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { PUBLIC_DOCS_ORIGIN } from "@elmeragroup/docs-catalog/href";

import type * as TokenBucket from "./token-bucket.ts";

/**
 * A positive number of tokens per second, at which the wait for one token, which `Retry-After`
 * names in whole seconds, is a safe integer. A smaller rate would name `Infinity` or a number in
 * exponent form.
 */
const TokenRate = Schema.FiniteFromString.check(
  Schema.isGreaterThan(0),
  Schema.makeFilter((rate) => Number.isSafeInteger(Math.ceil(1 / rate)), {
    expected: "a rate of at least one token in 2^53 seconds",
  })
);

/**
 * A positive whole number of tokens. A call takes a whole token, so a burst below one would refuse
 * every call, and a fraction above one admits no more calls than its whole part.
 */
const PositiveInt = Schema.FiniteFromString.check(Schema.isInt(), Schema.isGreaterThan(0));

/**
 * A positive, finite duration. A session that may sit idle for no time would end before its next
 * request, and one that may sit idle forever is the unbounded map the limit exists to prevent.
 */
const PositiveFiniteDuration = Schema.DurationFromString.check(
  Schema.makeFilter((duration) => Duration.isFinite(duration) && Duration.isPositive(duration), {
    expected: "a positive, finite duration",
  })
);

/** The settings, as `Config` reads them from the environment. */
const settings = Config.all({
  port: Config.Port("PORT").pipe(Config.withDefault(8080)),
  catalogFile: Config.NonEmptyString("FUSE_CATALOG_FILE").pipe(Config.withDefault("catalog.json")),
  skillsDirectory: Config.NonEmptyString("FUSE_SKILLS_DIR").pipe(Config.withDefault("skills")),
  commit: Config.NonEmptyString("FUSE_COMMIT").pipe(Config.withDefault("development")),
  docsOrigin: Config.URL("FUSE_DOCS_ORIGIN").pipe(Config.withDefault(new URL(PUBLIC_DOCS_ORIGIN))),
  // Off until the deploy decides where the lines are kept, for how long and who reads them, since a
  // line holds a query that a caller of an open endpoint wrote.
  usageLog: Config.Boolean("FUSE_USAGE_LOG").pipe(Config.withDefault(false)),
  toolCalls: Config.all({
    // token-bucket.ts gives the reasons for these defaults.
    refillPerSecond: Config.schema(TokenRate, "FUSE_TOOL_CALLS_PER_SECOND").pipe(Config.withDefault(50)),
    burst: Config.schema(PositiveInt, "FUSE_TOOL_CALL_BURST").pipe(Config.withDefault(200)),
  }),
});

/** The server's settings. */
export class ServerConfig extends Context.Service<
  ServerConfig,
  {
    /** The port the HTTP server listens on. */
    readonly port: number;
    /** The path of the docs catalog the docs generation pass writes. */
    readonly catalogFile: string;
    /** The folder that holds one folder per skill, each with its `SKILL.md`. */
    readonly skillsDirectory: string;
    /** The commit the server was built from, which `GET /healthz` answers and the server reports as its version. */
    readonly commit: string;
    /** The docs site's origin, which `read_doc` strips from an href and puts in the URL it answers with. */
    readonly docsOrigin: URL;
    /**
     * Whether each tool call writes its usage line to stdout, as `usage-log.ts` documents. On when
     * `FUSE_USAGE_LOG` is `true`, `yes`, `on`, `1` or `y`, and off when it is unset, empty,
     * `false`, `no`, `off`, `0` or `n`: Effect's spellings of a boolean, which the server accepts
     * on purpose. Any other value, an uppercase or padded spelling among them, fails startup.
     */
    readonly usageLog: boolean;
    /** The token bucket every tool call on this replica draws from. */
    readonly toolCalls: TokenBucket.Limits;
  }
>()("mcp/ServerConfig") {
  /**
   * The settings from the environment: `PORT`, `FUSE_CATALOG_FILE`, `FUSE_SKILLS_DIR`,
   * `FUSE_COMMIT`, `FUSE_DOCS_ORIGIN`, `FUSE_USAGE_LOG`, `FUSE_TOOL_CALLS_PER_SECOND` and
   * `FUSE_TOOL_CALL_BURST`.
   * Each has a default, so the bundle starts with no variables set beside `catalog.json` and
   * `skills/` in the working directory.
   */
  static readonly layer = Layer.effect(ServerConfig, settings);
}

/**
 * How long an older-protocol session may sit idle before it ends, and how many may be open at
 * once. Effect's session map, under the repository's patch of `effect`, drops a session past
 * either limit, and ends its requests in flight.
 *
 * A session keeps what its client sent at `initialize`, which `transport.ts` bounds at 8 KiB. On
 * Node 26, after a collection, a handshake the size of Codex's holds 2 to 3.3 KB of heap. The
 * costliest shape measured, arrays nested as deep as the bound allows, held about 110 KB for a
 * 4 KiB body, and 1,000 of those grew the heap by about 110 MB. That is a measurement, not a
 * ceiling. The default maximum of 500 admits the same total of handshake bytes at the 8 KiB
 * bound, and holds under 2 MB for clients like Codex. One agent opens a session for each client
 * it starts. The default idle time, an hour, outlasts the pauses between one agent's tool calls,
 * and a client whose session ended starts another.
 */
export type SessionLimits = {
  /** The idle time after which a session ends and its client gets 404. */
  readonly idle: Duration.Duration;
  /** The most sessions open at once. A new session past it ends the least recently used. */
  readonly max: number;
};

/**
 * Which MCP protocols the endpoint serves.
 *
 * - `Current` serves 2026-07-28 alone, which holds no session, so any replica answers any request.
 *   A client on an older protocol gets an answer that names `legacyEndpoint` when it is set.
 * - `Legacy` also serves 2025-11-25 and 2025-06-18 for the clients that stop there. Those keep a
 *   session in the process, so the legacy app runs as one replica. Each `initialize` takes a token
 *   from the `handshakes` bucket.
 */
export type ProtocolSetting =
  | { readonly _tag: "Current"; readonly legacyEndpoint: URL | undefined }
  | { readonly _tag: "Legacy"; readonly sessions: SessionLimits; readonly handshakes: TokenBucket.Limits };

/**
 * The legacy app's URL, which the current app names in a public answer: http or https, and with no
 * user name or password, which the answer would show to anyone.
 */
const LegacyEndpoint = Schema.URL.check(
  Schema.makeFilter(
    (url) =>
      (url.protocol === "https:" || url.protocol === "http:") && url.username === "" && url.password === "",
    { expected: "an http or https URL with no user name or password" }
  )
);

/** The protocol setting, as `Config` reads it from the environment. */
const protocolSetting = Config.Literals(["current", "legacy"], "FUSE_PROTOCOLS").pipe(
  Config.withDefault("current"),
  Config.flatMap((protocols): Config.Config<ProtocolSetting> =>
    protocols === "current"
      ? Config.schema(LegacyEndpoint, "FUSE_LEGACY_ENDPOINT").pipe(
          Config.option,
          Config.map((endpoint) => ({ _tag: "Current", legacyEndpoint: Option.getOrUndefined(endpoint) }))
        )
      : Config.all({
          sessions: Config.all({
            idle: Config.schema(PositiveFiniteDuration, "FUSE_SESSION_IDLE").pipe(
              Config.withDefault(Duration.hours(1))
            ),
            max: Config.schema(PositiveInt, "FUSE_MAX_SESSIONS").pipe(Config.withDefault(500)),
          }),
          // One client opens one session when it starts, and the burst covers 100 that start at
          // once. Codex retries a refused handshake at about a quarter second and again at about
          // one and a quarter, then goes on without the server and does not tell its user. A
          // refill of 2 a second lets both retries in after a burst, where 0.5 a second did not.
          // At that rate, handshakes as fast as the bucket admits push the default 500 sessions
          // out in about 4 minutes, sooner than the idle hour; each client dropped that way
          // initializes again.
          handshakes: Config.all({
            refillPerSecond: Config.schema(TokenRate, "FUSE_HANDSHAKES_PER_SECOND").pipe(
              Config.withDefault(2)
            ),
            burst: Config.schema(PositiveInt, "FUSE_HANDSHAKE_BURST").pipe(Config.withDefault(100)),
          }),
        }).pipe(Config.map(({ sessions, handshakes }) => ({ _tag: "Legacy", sessions, handshakes })))
  )
);

/**
 * The protocols the endpoint serves. It has no default, so a server composed without the setting
 * does not build.
 */
export class Protocols extends Context.Service<Protocols, ProtocolSetting>()("mcp/Protocols") {
  /**
   * The setting from the environment. `FUSE_PROTOCOLS` is `current` (the default) or `legacy`.
   * Under `current`, `FUSE_LEGACY_ENDPOINT` is the legacy app's URL. Under `legacy`,
   * `FUSE_SESSION_IDLE` (a duration such as `30 minutes`, one hour by default) and
   * `FUSE_MAX_SESSIONS` (500 by default) bound its sessions, and `FUSE_HANDSHAKES_PER_SECOND`
   * (2 by default) and `FUSE_HANDSHAKE_BURST` (100 by default) its `initialize` calls.
   */
  static readonly layer = Layer.effect(Protocols, protocolSetting);
}
