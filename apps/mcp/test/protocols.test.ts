import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as HttpEffect from "effect/http/HttpEffect";
import * as HttpRouter from "effect/http/HttpRouter";
import type * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import type * as Scope from "effect/Scope";
import * as TestClock from "effect/testing/TestClock";
import * as Tracer from "effect/Tracer";

import { Protocols, ServerConfig } from "../src/config.ts";
import type { ProtocolSetting } from "../src/config.ts";
import { RoutesLive } from "../src/server.ts";
import { writeFixtures } from "./fixtures.ts";

// Unit under test: the composed HTTP routes under each protocol setting, through raw JSON-RPC on
// a web handler whose clock is the test's. Oracles: the Streamable HTTP transport of MCP
// 2025-06-18 and 2025-11-25 (`initialize` answers `Mcp-Session-Id`, each later request carries
// it, a server answers 404 for a session it no longer holds, and a client then initializes
// again; a DELETE ends a session with 204, and 404 for one the server does not hold), the session
// limits of `config.ts` (idle time and cap) and the server plan's tool-call bucket.

const IDLE = Duration.minutes(30);

/** A web handler over the routes under `setting`, built in the test's scope, on its clock. */
const serve = Effect.fnUntraced(function* (setting: ProtocolSetting, burst: number = 100) {
  const files = writeFixtures(["fuse-setup"]);
  const settings = Layer.mergeAll(
    Layer.succeed(
      ServerConfig,
      ServerConfig.of({
        port: 0,
        catalogFile: files.catalogFile,
        skillsDirectory: files.skillsDirectory,
        commit: "abc123",
        docsOrigin: new URL("https://fuse.elmeragroup.no"),
        usageLog: false,
        // Refills one token in about 30 years, so a run never sees one return.
        toolCalls: { refillPerSecond: 1e-9, burst },
      })
    ),
    Layer.succeed(Protocols, setting),
    NodeServices.layer
  );
  const app = yield* HttpRouter.toHttpEffect(RoutesLive).pipe(Effect.provide(settings));
  const handler = HttpEffect.toWebHandlerWith<never, Scope.Scope | HttpServerRequest.HttpServerRequest>(
    yield* Effect.context<never>()
  )(app);
  return (request: Request, context: Context.Context<never> = Context.empty()) =>
    Effect.promise(() => handler(request, context));
});

/** The legacy setting with the test's idle time and `max` sessions. */
function legacy(max: number): ProtocolSetting {
  return { _tag: "Legacy", sessions: { idle: IDLE, max } };
}

let nextId = 1;

/** An older-protocol POST, with the session and version headers once a session is open. */
function post(method: string, params: Schema.JsonObject, session?: Session): Request {
  const headers = new Headers({
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
  });
  if (session !== undefined) {
    headers.set("mcp-session-id", session.id);
    headers.set("mcp-protocol-version", session.version);
  }
  const body = method.startsWith("notifications/")
    ? { jsonrpc: "2.0", method, params }
    : { jsonrpc: "2.0", id: nextId++, method, params };
  return new Request("http://localhost/mcp", { method: "POST", headers, body: JSON.stringify(body) });
}

/** A DELETE that ends `session`, cut off when `signal` aborts. */
function end(session: Session, signal?: AbortSignal): Request {
  return new Request("http://localhost/mcp", {
    method: "DELETE",
    headers: { "mcp-session-id": session.id },
    ...(signal === undefined ? {} : { signal }),
  });
}

/** An `initialize` that offers `version`, cut off when `signal` aborts. */
function initialize(version: string, signal?: AbortSignal): Request {
  const request = post("initialize", {
    protocolVersion: version,
    capabilities: {},
    clientInfo: { name: "test", version: "1" },
  });
  return signal === undefined ? request : new Request(request, { signal });
}

/**
 * A request context whose tracer aborts `controller` as the `initialize` handler's span ends: after
 * Effect registers the session, and before the response that names it is sent.
 */
function abortAfterInitialize(controller: AbortController): Context.Context<never> {
  const tracer = Tracer.make({
    span(options) {
      const span = new Tracer.NativeSpan(options);
      if (options.name.endsWith("initialize")) {
        const endSpan = span.end.bind(span);
        span.end = (endTime, exit) => {
          endSpan(endTime, exit);
          controller.abort();
        };
      }
      return span;
    },
  });
  return Context.make(Tracer.Tracer, tracer);
}

/** An open session: its id and the protocol it negotiated. */
type Session = { readonly id: string; readonly version: string };

/** The JSON-RPC result of a 200 response, decoded with `schema`. */
const resultOf = Effect.fnUntraced(function* <A, I>(response: Response, schema: Schema.Codec<A, I>) {
  assert.strictEqual(response.status, 200);
  const body = yield* Effect.promise(() => response.json());
  return (yield* Schema.decodeUnknownEffect(Schema.Struct({ result: schema }))(body)).result;
});

/** The JSON-RPC error message of a response. */
const errorOf = Effect.fnUntraced(function* (response: Response) {
  const body = yield* Effect.promise(() => response.json());
  const decoded = yield* Schema.decodeUnknownEffect(
    Schema.Struct({ error: Schema.Struct({ message: Schema.String }) })
  )(body);
  return decoded.error.message;
});

/** For each session, whether a call on it gets 200. Each call makes its session the most recently used. */
const liveOf = Effect.fnUntraced(function* (
  send: (request: Request) => Effect.Effect<Response>,
  sessions: readonly Session[]
) {
  const live: boolean[] = [];
  for (const session of sessions) live.push((yield* send(post("tools/list", {}, session))).status === 200);
  return live;
});

const Text = Schema.Struct({ content: Schema.Tuple([Schema.Struct({ text: Schema.String })]) });

/** Opens a session on `version`, and sends `notifications/initialized` as a client does. */
const open = Effect.fnUntraced(function* (
  send: (request: Request) => Effect.Effect<Response>,
  version: string
) {
  const response = yield* send(initialize(version));
  const { protocolVersion } = yield* resultOf(response, Schema.Struct({ protocolVersion: Schema.String }));
  const id = response.headers.get("mcp-session-id");
  if (id === null) return yield* Effect.die("The initialize response holds no Mcp-Session-Id.");
  const session = { id, version: protocolVersion };
  assert.strictEqual((yield* send(post("notifications/initialized", {}, session))).status, 202);
  return session;
});

describe("under the legacy setting", () => {
  for (const version of ["2025-06-18", "2025-11-25"]) {
    it.effect(`serves both tools and the skill files on ${version}`, () =>
      Effect.gen(function* () {
        const send = yield* serve(legacy(10));
        const session = yield* open(send, version);
        assert.strictEqual(session.version, version);
        const { tools } = yield* resultOf(
          yield* send(post("tools/list", {}, session)),
          Schema.Struct({ tools: Schema.Array(Schema.Struct({ name: Schema.String })) })
        );
        assert.deepStrictEqual(
          tools.map(({ name }) => name),
          ["search_docs", "read_doc"]
        );
        const search = yield* resultOf(
          yield* send(post("tools/call", { name: "search_docs", arguments: { query: "button" } }, session)),
          Text
        );
        assert.include(search.content[0].text, "/components/button#overview");
        const read = yield* resultOf(
          yield* send(
            post(
              "tools/call",
              { name: "read_doc", arguments: { hrefs: ["/components/button#usage"] } },
              session
            )
          ),
          Text
        );
        assert.include(read.content[0].text, 'import { Button } from "@elmeragroup/fuse/button";');
        // The instructions tell a client that does not load skills to read them as resources.
        const skill = yield* resultOf(
          yield* send(post("resources/read", { uri: "skill://fuse-setup/SKILL.md" }, session)),
          Schema.Struct({ contents: Schema.Tuple([Schema.Struct({ text: Schema.String })]) })
        );
        assert.include(skill.contents[0].text, "name: fuse-setup");
      }).pipe(Effect.scoped)
    );
  }

  it.effect("drops the least recently used session past the maximum, and its client gets 404", () =>
    Effect.gen(function* () {
      const send = yield* serve(legacy(3));
      const first = yield* open(send, "2025-06-18");
      const second = yield* open(send, "2025-11-25");
      const third = yield* open(send, "2025-06-18");
      // A call makes the first session the most recently used, so the second is the oldest.
      assert.strictEqual((yield* send(post("tools/list", {}, first))).status, 200);
      const newest = yield* open(send, "2025-06-18");
      assert.strictEqual((yield* send(post("tools/list", {}, second))).status, 404);
      assert.deepStrictEqual(yield* liveOf(send, [first, third, newest]), [true, true, true]);
      // The dropped client initializes again, which drops the next least recently used.
      const reopened = yield* open(send, "2025-11-25");
      assert.deepStrictEqual(yield* liveOf(send, [first, third, newest, reopened]), [
        false,
        true,
        true,
        true,
      ]);
    }).pipe(Effect.scoped)
  );

  it.effect("drops a session idle past the limit, and a call within it starts its idle time again", () =>
    Effect.gen(function* () {
      const send = yield* serve(legacy(10));
      const kept = yield* open(send, "2025-06-18");
      const idle = yield* open(send, "2025-11-25");
      yield* TestClock.adjust(Duration.subtract(IDLE, Duration.millis(1)));
      assert.strictEqual((yield* send(post("tools/list", {}, kept))).status, 200);
      yield* TestClock.adjust(Duration.millis(1));
      assert.strictEqual((yield* send(post("tools/list", {}, idle))).status, 404);
      assert.strictEqual((yield* send(post("tools/list", {}, kept))).status, 200);
      // Effect no longer holds the session either, so a DELETE finds nothing to end.
      assert.strictEqual((yield* send(end(idle))).status, 404);
      const next = yield* open(send, "2025-11-25");
      assert.strictEqual((yield* send(post("tools/list", {}, next))).status, 200);
    }).pipe(Effect.scoped)
  );

  it.effect("counts a session whose client hung up before its initialize was answered, and drops it", () =>
    Effect.gen(function* () {
      const send = yield* serve(legacy(3));
      const first = yield* open(send, "2025-06-18");
      // The client hangs up as the initialize handler returns, after Effect has registered the
      // session and before the response that names it is sent.
      const hangUp = new AbortController();
      // The test never reads the response, as the client that hung up never receives it.
      yield* send(initialize("2025-06-18", hangUp.signal), abortAfterInitialize(hangUp));
      assert.isTrue(hangUp.signal.aborted);
      // The abandoned session holds a place, so the third session opened since drops the first.
      const second = yield* open(send, "2025-11-25");
      const third = yield* open(send, "2025-06-18");
      assert.deepStrictEqual(yield* liveOf(send, [first, second, third]), [false, true, true]);
      // It is now the least recently used, and the next session drops it.
      const fourth = yield* open(send, "2025-11-25");
      assert.deepStrictEqual(yield* liveOf(send, [second, third, fourth]), [true, true, true]);
    }).pipe(Effect.scoped)
  );

  it.effect("leaves no session it cannot drop after handshakes that run at once and a DELETE cut off", () =>
    Effect.gen(function* () {
      const send = yield* serve(legacy(3));
      const concurrent = yield* Effect.all(
        [open(send, "2025-06-18"), open(send, "2025-11-25"), open(send, "2025-06-18")],
        { concurrency: "unbounded" }
      );
      const cutOff = new AbortController();
      cutOff.abort();
      yield* Effect.exit(send(end(concurrent[0], cutOff.signal)));
      const fresh = [
        yield* open(send, "2025-06-18"),
        yield* open(send, "2025-11-25"),
        yield* open(send, "2025-06-18"),
      ];
      assert.deepStrictEqual(yield* liveOf(send, concurrent), [false, false, false]);
      assert.deepStrictEqual(yield* liveOf(send, fresh), [true, true, true]);
    }).pipe(Effect.scoped)
  );

  it.effect("answers tool calls past the burst with 429 on an older protocol", () =>
    Effect.gen(function* () {
      const send = yield* serve(legacy(10), 2);
      const session = yield* open(send, "2025-06-18");
      const statuses: number[] = [];
      for (let call = 0; call < 3; call++) {
        const search = post("tools/call", { name: "search_docs", arguments: { query: "button" } }, session);
        statuses.push((yield* send(search)).status);
      }
      assert.deepStrictEqual(statuses, [200, 200, 429]);
      assert.strictEqual((yield* send(post("tools/list", {}, session))).status, 200);
    }).pipe(Effect.scoped)
  );
});

describe("under the current setting", () => {
  const legacyEndpoint = new URL("https://mcp-legacy.example/mcp");

  it.effect("tells a client on an older protocol which protocol it speaks and where to go", () =>
    Effect.gen(function* () {
      const send = yield* serve({ _tag: "Current", legacyEndpoint });
      const unversioned = yield* send(initialize("2025-06-18"));
      assert.strictEqual(unversioned.status, 400);
      assert.strictEqual(
        yield* errorOf(unversioned),
        "This server speaks MCP protocol 2026-07-28 only, and the request is for protocol 2025-06-18. A client on protocol 2025-11-25 or 2025-06-18 connects to https://mcp-legacy.example/mcp instead."
      );
      const versioned = yield* send(post("tools/list", {}, { id: "unknown", version: "2025-11-25" }));
      assert.strictEqual(versioned.status, 400);
      assert.include(yield* errorOf(versioned), "the request is for protocol 2025-11-25.");
    }).pipe(Effect.scoped)
  );

  it.effect("still refuses a browser page with 403 before it answers the protocol", () =>
    Effect.gen(function* () {
      const send = yield* serve({ _tag: "Current", legacyEndpoint });
      const request = initialize("2025-06-18");
      request.headers.set("origin", "https://example.com");
      assert.strictEqual((yield* send(request)).status, 403);
    }).pipe(Effect.scoped)
  );

  it.effect("tells a client on an older protocol to upgrade when no legacy endpoint is set", () =>
    Effect.gen(function* () {
      const send = yield* serve({ _tag: "Current", legacyEndpoint: undefined });
      assert.strictEqual(
        yield* errorOf(yield* send(initialize("2025-06-18"))),
        "This server speaks MCP protocol 2026-07-28 only, and the request is for protocol 2025-06-18. Use a client that speaks 2026-07-28."
      );
    }).pipe(Effect.scoped)
  );
});
