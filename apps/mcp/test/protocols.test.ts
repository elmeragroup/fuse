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
// again; a DELETE ends a session with 204, and 404 for one the server does not hold), and the
// session limits of `config.ts`. Their invariant is a count Effect does not report: the sessions
// whose calls still get 200 never number more than the maximum, and the dropped one is the least
// recently used. JSON-RPC 2.0 (a request has an id), the handshake and tool-call buckets of
// `config.ts` and `token-bucket.ts`, the answers `main` gave at 172d5342b to requests the
// protocol answer must not change, and JSON-RPC 2.0's invalid-request error (-32600), which
// Effect's MCP transport answers a wrong content type and an unacceptable Accept with from 4.1.7.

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

let nextId = 1;

/**
 * The legacy setting with the test's idle time, `max` sessions, and a handshake bucket of
 * `handshakes` that never refills during a run.
 */
function legacy(max: number, handshakes: number = 1000): ProtocolSetting {
  return {
    _tag: "Legacy",
    sessions: { idle: IDLE, max },
    handshakes: { refillPerSecond: 1e-9, burst: handshakes },
  };
}

/** A 2026-07-28 request, with its routing headers, the `Mcp-Name` of a tool call, and its client metadata. */
function stateless(method: string, params: Schema.JsonObject = {}, name?: string): Request {
  const meta = {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {},
    "io.modelcontextprotocol/clientInfo": { name: "test", version: "1" },
  };
  const headers = new Headers({
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    "mcp-protocol-version": "2026-07-28",
    "mcp-method": method,
  });
  if (name !== undefined) headers.set("mcp-name", name);
  return new Request("http://localhost/mcp", {
    method: "POST",
    headers,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: nextId++,
      method,
      params: Object.fromEntries([...Object.entries(params), ["_meta", meta]]),
    }),
  });
}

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
  const request = new Request("http://localhost/mcp", {
    method: "DELETE",
    headers: { "mcp-session-id": session.id },
  });
  return signal === undefined ? request : new Request(request, { signal });
}

/** An `initialize` sent as a notification, with no id. */
function initializeNotification(): Request {
  const request = initialize("2025-06-18");
  return new Request(request, {
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } },
    }),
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

/** For each session, whether a call on it gets 200. Each call makes its session the most recently used. */
const liveOf = Effect.fnUntraced(function* (
  send: (request: Request) => Effect.Effect<Response>,
  sessions: readonly Session[]
) {
  const live: boolean[] = [];
  for (const session of sessions) live.push((yield* send(post("tools/list", {}, session))).status === 200);
  return live;
});

/** The JSON-RPC error code of a response. */
const errorCodeOf = Effect.fnUntraced(function* (response: Response) {
  const body = yield* Effect.promise(() => response.json());
  const decoded = yield* Schema.decodeUnknownEffect(
    Schema.Struct({ error: Schema.Struct({ code: Schema.Finite }) })
  )(body);
  return decoded.error.code;
});

/** The id a request's body carries. */
const idOf = Effect.fnUntraced(function* (request: Request) {
  const body = yield* Effect.promise(() => request.clone().json());
  return (yield* Schema.decodeUnknownEffect(Schema.Struct({ id: Schema.Finite }))(body)).id;
});

/** A refusal's status, id, error code and `data`, without its prose. */
const refusalOf = Effect.fnUntraced(function* (response: Response) {
  const body = yield* Effect.promise(() => response.json());
  const decoded = yield* Schema.decodeUnknownEffect(
    Schema.Struct({
      id: Schema.NullOr(Schema.Finite),
      error: Schema.Struct({ code: Schema.Finite, data: Schema.Unknown }),
    })
  )(body);
  return { status: response.status, id: decoded.id, code: decoded.error.code, data: decoded.error.data };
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

  it.effect("measures idle time on a clock the wall clock cannot set back", () =>
    Effect.gen(function* () {
      const send = yield* serve(legacy(10));
      const older = yield* open(send, "2025-06-18");
      yield* TestClock.adjust(Duration.minutes(15));
      // The wall clock goes back by more than the time that has passed, as a clock sync can do.
      yield* TestClock.setTime(-Duration.toMillis(IDLE));
      const newer = yield* open(send, "2025-11-25");
      yield* TestClock.adjust(Duration.minutes(15));
      // The older session has been idle for the whole limit, and the newer for half of it.
      assert.deepStrictEqual(yield* liveOf(send, [older, newer]), [false, true]);
    }).pipe(Effect.scoped)
  );

  it.effect("counts a session whose client hung up before its initialize was answered, and drops it", () =>
    Effect.gen(function* () {
      const send = yield* serve(legacy(3));
      const first = yield* open(send, "2025-06-18");
      // The client hangs up as the initialize handler returns, after Effect has registered the
      // session and before the response that names it is sent.
      // @effect-diagnostics-next-line abortControllerInEffect:off -- the test stands in for the client, whose own controller ends the request; Effect.abortSignal would tie it to a fiber instead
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
      // @effect-diagnostics-next-line abortControllerInEffect:off -- the test stands in for the client, whose own controller ends the request; Effect.abortSignal would tie it to a fiber instead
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

  it.effect("answers an initialize past its own bucket with 429, and tool calls still", () =>
    Effect.gen(function* () {
      const send = yield* serve(legacy(10, 2));
      const session = yield* open(send, "2025-06-18");
      yield* open(send, "2025-11-25");
      const refused = yield* send(initialize("2025-06-18"));
      assert.strictEqual(refused.status, 429);
      assert.isNotNull(refused.headers.get("retry-after"));
      assert.isNull(refused.headers.get("mcp-session-id"));
      const search = post("tools/call", { name: "search_docs", arguments: { query: "button" } }, session);
      assert.strictEqual((yield* send(search)).status, 200);
    }).pipe(Effect.scoped)
  );

  it.effect("refuses an initialize sent as a notification with 400, and opens no session", () =>
    Effect.gen(function* () {
      const send = yield* serve(legacy(1));
      const session = yield* open(send, "2025-06-18");
      const refused = yield* send(initializeNotification());
      assert.strictEqual(refused.status, 400);
      assert.strictEqual(yield* errorCodeOf(refused), -32_600);
      // A session it opened would have dropped the only one the map holds.
      assert.deepStrictEqual(yield* liveOf(send, [session]), [true]);
    }).pipe(Effect.scoped)
  );

  it.effect("refuses an initialize over 8 KiB with 413, and charges it no handshake", () =>
    Effect.gen(function* () {
      const send = yield* serve(legacy(10, 1));
      const large = post("initialize", {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "test", version: "1" },
        _meta: { padding: "x".repeat(8 * 1024) },
      });
      const refused = yield* send(large);
      assert.strictEqual(refused.status, 413);
      assert.isNull(refused.headers.get("mcp-session-id"));
      yield* open(send, "2025-06-18");
    }).pipe(Effect.scoped)
  );

  // The protocol lets a client send its icon inline in its client info. A handshake with one was
  // 6.7 KiB, which the bound must admit.
  it.effect("admits an initialize whose client info carries an inline icon of 6 KiB", () =>
    Effect.gen(function* () {
      const send = yield* serve(legacy(10, 1));
      const withIcon = post("initialize", {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: {
          name: "test",
          version: "1",
          icons: [{ src: `data:image/png;base64,${"A".repeat(6 * 1024)}` }],
        },
      });
      const admitted = yield* send(withIcon);
      assert.strictEqual(admitted.status, 200);
      assert.isNotNull(admitted.headers.get("mcp-session-id"));
    }).pipe(Effect.scoped)
  );

  it.effect(
    "charges no handshake for an initialize refused for its media types, and charges one Effect admits",
    () =>
      Effect.gen(function* () {
        const send = yield* serve(legacy(10, 1));
        const handshake = yield* Effect.promise(() => initialize("2025-06-18").text());
        const sent = (headers: Record<string, string>) =>
          send(new Request("http://localhost/mcp", { method: "POST", headers, body: handshake }));
        const accept = "application/json, text/event-stream";
        assert.strictEqual((yield* sent({ "content-type": "text/plain", accept })).status, 415);
        assert.strictEqual(
          (yield* sent({ "content-type": "application/json", accept: "text/html" })).status,
          406
        );
        // Odd spellings that Effect admits take the one token, so the next handshake has none.
        const odd = {
          "content-type": "Application/JSON; charset=utf-8",
          accept: "text/event-stream;q=0.5, APPLICATION/json",
        };
        assert.strictEqual((yield* sent(odd)).status, 200);
        assert.strictEqual((yield* sent(odd)).status, 429);
      }).pipe(Effect.scoped)
  );

  it.effect("serves a 2026-07-28 client with the map full, and opens no session for it", () =>
    Effect.gen(function* () {
      const send = yield* serve(legacy(1));
      const session = yield* open(send, "2025-11-25");
      const listed = yield* send(stateless("tools/list"));
      assert.isNull(listed.headers.get("mcp-session-id"));
      const { tools } = yield* resultOf(
        listed,
        Schema.Struct({ tools: Schema.Array(Schema.Struct({ name: Schema.String })) })
      );
      assert.strictEqual(tools.length, 2);
      const search = yield* resultOf(
        yield* send(
          stateless("tools/call", { name: "search_docs", arguments: { query: "button" } }, "search_docs")
        ),
        Text
      );
      assert.include(search.content[0].text, "/components/button#overview");
      assert.deepStrictEqual(yield* liveOf(send, [session]), [true]);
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

  /** A raw POST to `/mcp`. */
  function raw(headers: Record<string, string>, body: string): Request {
    return new Request("http://localhost/mcp", { method: "POST", headers, body });
  }

  const headers = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    "mcp-protocol-version": "2026-07-28",
    "mcp-method": "tools/list",
  };

  // Each gets a JSON-RPC error with a null id, as JSON-RPC 2.0 answers a request it could not read.
  // Malformed JSON gets the parse error code -32700, as `main` answered at 172d5342b. A wrong
  // content type gets status 415 and an unacceptable Accept gets 406. Both carry the invalid-request
  // code -32600 and a message that says what to send. Effect 4.1.7 added those bodies, and 4.1.4
  // sent none. The requests carry no protocol header, as a client that gets one of these wrong
  // often does not.
  it.effect(
    "answers a wrong content type, an unacceptable Accept and malformed JSON with a JSON-RPC error",
    () =>
      Effect.gen(function* () {
        const send = yield* serve({ _tag: "Current", legacyEndpoint });
        const plain = { "content-type": "application/json", accept: "application/json, text/event-stream" };
        const list = yield* Effect.promise(() => post("tools/list", {}).text());
        const handshake = yield* Effect.promise(() => initialize("2025-06-18").text());
        const rejectionOf = Effect.fnUntraced(function* (request: Request) {
          const response = yield* send(request);
          const body = yield* Effect.promise(() => response.json());
          const { jsonrpc, id, error } = yield* Schema.decodeUnknownEffect(
            Schema.Struct({
              jsonrpc: Schema.String,
              id: Schema.Null,
              error: Schema.Struct({ code: Schema.Finite, message: Schema.String }),
              // An error response carries no result (JSON-RPC 2.0 §5).
              result: Schema.optionalKey(Schema.Never),
            })
          )(body);
          return {
            status: response.status,
            mediaType: response.headers.get("content-type"),
            jsonrpc,
            id,
            code: error.code,
            message: error.message,
          };
        });
        // The media types a transport rejection's message tells the client to send.
        const named = <R extends { readonly message: string }>({ message, ...rest }: R) => ({
          ...rest,
          names: ["application/json", "text/event-stream"].filter((type) => message.includes(type)),
        });
        for (const body of [list, handshake]) {
          assert.deepStrictEqual(
            named(yield* rejectionOf(raw({ ...plain, "content-type": "text/plain" }, body))),
            {
              status: 415,
              mediaType: "application/json",
              jsonrpc: "2.0",
              id: null,
              code: -32_600,
              names: ["application/json"],
            }
          );
          assert.deepStrictEqual(named(yield* rejectionOf(raw({ ...plain, accept: "text/html" }, body))), {
            status: 406,
            mediaType: "application/json",
            jsonrpc: "2.0",
            id: null,
            code: -32_600,
            names: ["application/json", "text/event-stream"],
          });
        }
        assert.deepStrictEqual(yield* rejectionOf(raw(plain, "{not json")), {
          status: 200,
          mediaType: "application/json",
          jsonrpc: "2.0",
          id: null,
          code: -32_700,
          message: "Parse error",
        });
      }).pipe(Effect.scoped)
  );

  it.effect("tells a client on an older protocol which protocol it speaks and where to go", () =>
    Effect.gen(function* () {
      const send = yield* serve({ _tag: "Current", legacyEndpoint });
      const unversioned = initialize("2025-06-18");
      const versioned = post("tools/list", {}, { id: "unknown", version: "2025-11-25" });
      const unversionedId = yield* idOf(unversioned);
      const versionedId = yield* idOf(versioned);
      assert.deepStrictEqual(yield* refusalOf(yield* send(unversioned)), {
        status: 400,
        id: unversionedId,
        code: -32_022,
        data: { supported: ["2026-07-28"], requested: "2025-06-18", legacyEndpoint: legacyEndpoint.href },
      });
      assert.deepStrictEqual(yield* refusalOf(yield* send(versioned)), {
        status: 400,
        id: versionedId,
        code: -32_022,
        data: { supported: ["2026-07-28"], requested: "2025-11-25", legacyEndpoint: legacyEndpoint.href },
      });
    }).pipe(Effect.scoped)
  );

  it.effect("names no legacy endpoint when none is set", () =>
    Effect.gen(function* () {
      const send = yield* serve({ _tag: "Current", legacyEndpoint: undefined });
      const request = initialize("2025-06-18");
      const id = yield* idOf(request);
      assert.deepStrictEqual(yield* refusalOf(yield* send(request)), {
        status: 400,
        id,
        code: -32_022,
        data: { supported: ["2026-07-28"], requested: "2025-06-18" },
      });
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

  it.effect("answers requests in no protocol the legacy app serves as main does", () =>
    Effect.gen(function* () {
      const send = yield* serve({ _tag: "Current", legacyEndpoint }, 1);
      const plain = { "content-type": "application/json", accept: "application/json, text/event-stream" };
      const clientInfo = { name: "review-local", version: "1" };
      const recorded = Effect.fnUntraced(function* (request: Request) {
        const response = yield* send(request);
        return { status: response.status, text: yield* Effect.promise(() => response.text()) };
      });
      const json = (value: Schema.Json) => JSON.stringify(value);
      const metadataMissing = (id: number) => ({
        status: 400,
        text: `{"jsonrpc":"2.0","id":${String(id)},"error":{"code":-32602,"message":"Required request metadata is missing"}}`,
      });
      const headerRequired = (id: number) => ({
        status: 400,
        text: `{"jsonrpc":"2.0","id":${String(id)},"error":{"code":-32020,"message":"MCP-Protocol-Version header is required"}}`,
      });
      const list = (id: number) => json({ jsonrpc: "2.0", id, method: "tools/list", params: {} });
      // A version header that is newer, and one that is no version at all.
      assert.deepStrictEqual(
        yield* recorded(raw({ ...plain, "mcp-protocol-version": "2027-01-01" }, list(3))),
        metadataMissing(3)
      );
      assert.deepStrictEqual(
        yield* recorded(raw({ ...plain, "mcp-protocol-version": "typo" }, list(4))),
        metadataMissing(4)
      );
      // An initialize that offers no version, and one that offers 2026-07-28 in its body.
      assert.deepStrictEqual(
        yield* recorded(raw(plain, json({ jsonrpc: "2.0", id: 5, method: "initialize", params: {} }))),
        headerRequired(5)
      );
      const offersCurrent = { protocolVersion: "2026-07-28", capabilities: {}, clientInfo };
      assert.deepStrictEqual(
        yield* recorded(
          raw(plain, json({ jsonrpc: "2.0", id: 6, method: "initialize", params: offersCurrent }))
        ),
        headerRequired(6)
      );
      // With the bucket empty, a tool call by its header gets 429, and one by its body alone gets
      // Effect's answer to the contradiction: 2026-07-28 counts a tool call by its header.
      const call = (id: number) =>
        json({
          jsonrpc: "2.0",
          id,
          method: "tools/call",
          params: {
            name: "search_docs",
            arguments: { query: "button" },
            _meta: {
              "io.modelcontextprotocol/protocolVersion": "2026-07-28",
              "io.modelcontextprotocol/clientCapabilities": {},
            },
          },
        });
      const callHeaders = { ...headers, "mcp-method": "tools/call", "mcp-name": "search_docs" };
      assert.strictEqual((yield* send(raw(callHeaders, call(1)))).status, 200);
      assert.strictEqual((yield* send(raw(callHeaders, list(2)))).status, 429);
      assert.deepStrictEqual(yield* recorded(raw({ ...callHeaders, "mcp-method": "tools/list" }, call(7))), {
        status: 400,
        text: '{"jsonrpc":"2.0","id":7,"error":{"code":-32020,"message":"Mcp-Method header does not match request method"}}',
      });
    }).pipe(Effect.scoped)
  );
});
