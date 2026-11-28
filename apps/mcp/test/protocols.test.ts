import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as HttpEffect from "effect/http/HttpEffect";
import * as HttpRouter from "effect/http/HttpRouter";
import type * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import type * as Scope from "effect/Scope";
import * as TestClock from "effect/testing/TestClock";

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
  return (request: Request) => Effect.promise(() => handler(request));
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

/** A DELETE that ends `session`. */
function end(session: Session): Request {
  return new Request("http://localhost/mcp", { method: "DELETE", headers: { "mcp-session-id": session.id } });
}

/** An `initialize` that offers `version`. */
function initialize(version: string): Request {
  return post("initialize", {
    protocolVersion: version,
    capabilities: {},
    clientInfo: { name: "test", version: "1" },
  });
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

  it.effect("ends a session idle past the limit with 404, and the client starts another", () =>
    Effect.gen(function* () {
      const send = yield* serve(legacy(10));
      const session = yield* open(send, "2025-06-18");
      yield* TestClock.adjust(Duration.subtract(IDLE, Duration.millis(1)));
      // A request just before the limit keeps the session and starts its idle time again.
      assert.strictEqual((yield* send(post("tools/list", {}, session))).status, 200);
      yield* TestClock.adjust(Duration.subtract(IDLE, Duration.millis(1)));
      assert.strictEqual((yield* send(post("tools/list", {}, session))).status, 200);
      yield* TestClock.adjust(IDLE);
      const expired = yield* send(post("tools/list", {}, session));
      assert.strictEqual(expired.status, 404);
      assert.strictEqual(
        yield* errorOf(expired),
        "The session has ended. Send initialize to start a new one."
      );
      // Effect no longer holds the session either, so its own DELETE finds nothing to end.
      assert.strictEqual((yield* send(end(session))).status, 404);
      const next = yield* open(send, "2025-06-18");
      assert.strictEqual((yield* send(post("tools/list", {}, next))).status, 200);
    }).pipe(Effect.scoped)
  );

  it.effect("refuses an initialize past the cap with 503 until a session ends", () =>
    Effect.gen(function* () {
      const send = yield* serve(legacy(2));
      const first = yield* open(send, "2025-06-18");
      yield* TestClock.adjust(Duration.minutes(10));
      const second = yield* open(send, "2025-11-25");
      const refused = yield* send(initialize("2025-06-18"));
      assert.strictEqual(refused.status, 503);
      // The first session, idle 10 minutes, ends 20 minutes from now.
      assert.strictEqual(refused.headers.get("retry-after"), String(20 * 60));
      // A client that ends its own session frees its slot.
      assert.strictEqual((yield* send(end(second))).status, 204);
      const third = yield* open(send, "2025-06-18");
      assert.strictEqual((yield* send(initialize("2025-06-18"))).status, 503);
      // A session idle past the limit ends when an initialize needs its slot.
      yield* TestClock.adjust(Duration.minutes(20));
      yield* open(send, "2025-06-18");
      assert.strictEqual((yield* send(end(first))).status, 404);
      assert.strictEqual((yield* send(post("tools/list", {}, third))).status, 200);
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
