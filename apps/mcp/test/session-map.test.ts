import { assert, describe, it } from "@effect/vitest";
import * as McpProtocol from "effect/ai/McpProtocol";
import * as McpSchema from "effect/ai/McpSchema";
import * as McpServer from "effect/ai/McpServer";
import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as HttpEffect from "effect/http/HttpEffect";
import * as HttpRouter from "effect/http/HttpRouter";
import type * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as Layer from "effect/Layer";
import * as Scheduler from "effect/Scheduler";
import type * as Schema from "effect/Schema";
import type * as Scope from "effect/Scope";
import * as TestClock from "effect/testing/TestClock";

// Unit under test: the `sessions` option that `patches/effect@4.2.0.patch` adds to
// `McpServer.layerHttp`, through raw JSON-RPC on a web handler whose clock is the test's, with a
// tool that waits until the test releases it. Oracles: the Streamable HTTP transport of MCP
// 2025-06-18 (a server answers 404 for a session it no longer holds, and a DELETE ends a session
// with 204), and the termination Effect already gives a session a client ends with DELETE: the
// session's requests in flight are interrupted. A session the map drops past its maximum or its
// idle time ends the same way.

const VERSION = "2025-06-18";
const IDLE = Duration.seconds(10);

/** A value Effect's session map holds, which the test never reads. */
type Session = object;

/** The signals of the slow tool: that a call has started, and that it was interrupted. */
type Slow = { readonly entered: Deferred.Deferred<void>; readonly interrupted: Deferred.Deferred<void> };

/** Fresh signals for the slow tool. */
const makeSlow = Effect.gen(function* () {
  const slow: Slow = { entered: yield* Deferred.make<void>(), interrupted: yield* Deferred.make<void>() };
  return slow;
});

/**
 * A web handler over a server with one tool, `slow`, that runs until it is interrupted, and Effect's
 * own `maxSessions` when given.
 */
const serve = Effect.fnUntraced(function* (capacity: number, slow: Slow, maxSessions?: number) {
  const registrations = Layer.effectDiscard(
    Effect.gen(function* () {
      const server = yield* McpServer.McpServer;
      yield* server.addTool({
        tool: new McpSchema.Tool({ name: "slow", inputSchema: { type: "object" } }),
        annotations: Context.empty(),
        handle: () =>
          Deferred.succeed(slow.entered, undefined).pipe(
            Effect.andThen(Effect.never),
            Effect.onInterrupt(() => Deferred.succeed(slow.interrupted, undefined))
          ),
      });
    })
  );
  const app = yield* HttpRouter.toHttpEffect(
    McpServer.layerHttp({
      name: "test",
      version: "1",
      path: "/mcp",
      protocols: [McpProtocol.v2026_07_28, McpProtocol.v2025_06_18],
      allowSubscriptions: false,
      allowSessionTermination: true,
      sessions: { capacity, idleTimeToLive: IDLE },
      maxSessions,
      registrations,
    })
  );
  const handler = HttpEffect.toWebHandlerWith<never, Scope.Scope | HttpServerRequest.HttpServerRequest>(
    yield* Effect.context<never>()
  )(app);
  return (request: Request, context: Context.Context<never> = Context.empty()) =>
    Effect.promise(() => handler(request, context));
});

let nextId = 1;

/** A POST in 2025-06-18, on `session` once one is open. */
function post(method: string, params: Schema.JsonObject, session?: string): Request {
  const headers = new Headers({
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
  });
  if (session !== undefined) {
    headers.set("mcp-session-id", session);
    headers.set("mcp-protocol-version", VERSION);
  }
  return new Request("http://localhost/mcp", {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params }),
  });
}

/** Opens a session and answers its id. */
const open = Effect.fnUntraced(function* (send: (request: Request) => Effect.Effect<Response>) {
  const response = yield* send(
    post("initialize", {
      protocolVersion: VERSION,
      capabilities: {},
      clientInfo: { name: "test", version: "1" },
    })
  );
  assert.strictEqual(response.status, 200);
  const id = response.headers.get("mcp-session-id");
  if (id === null) return yield* Effect.die("The initialize response holds no Mcp-Session-Id.");
  yield* Effect.promise(() => response.text());
  return id;
});

/** A DELETE that ends `session`. */
function end(session: string, signal?: AbortSignal): Request {
  const request = new Request("http://localhost/mcp", {
    method: "DELETE",
    headers: { "mcp-session-id": session },
  });
  return signal === undefined ? request : new Request(request, { signal });
}

/** A scheduler that yields once, at its first check, so an interruption there lands at once. */
class YieldOnceScheduler extends Scheduler.MixedScheduler {
  private yielded = false;
  override shouldYield() {
    if (this.yielded) return false;
    this.yielded = true;
    return true;
  }
}

describe("the session map of the patched effect", () => {
  it.effect("ends the least recently used session when a new one passes sessions.capacity", () =>
    Effect.gen(function* () {
      const send = yield* serve(2, yield* makeSlow);
      const used = yield* open(send);
      const unused = yield* open(send);
      // `used` answers a request after `unused` opened, so `unused` is the least recently used.
      assert.strictEqual((yield* send(post("tools/list", {}, used))).status, 200);
      yield* open(send);
      assert.strictEqual(
        (yield* send(post("tools/list", {}, unused))).status,
        404,
        "The least recently used session still answers past `sessions.capacity`, so the installed effect does not end it. Apply patches/effect@4.2.0.patch, or redo it for the installed effect version (pnpm-workspace.yaml says how)."
      );
      assert.strictEqual(
        (yield* send(post("tools/list", {}, used))).status,
        200,
        "The map ended the session a request had just used instead of the least recently used one."
      );
    }).pipe(Effect.scoped)
  );

  it.effect("refuses a capacity below one when the layer is built", () =>
    Effect.gen(function* () {
      const refused = yield* Effect.flip(serve(0, yield* makeSlow));
      assert.instanceOf(refused, Cause.IllegalArgumentError);
    }).pipe(Effect.scoped)
  );

  it.effect("refuses Effect's own numeric maxSessions beside it when the layer is built", () =>
    Effect.gen(function* () {
      const refused = yield* Effect.flip(serve(10, yield* makeSlow, 10));
      assert.instanceOf(refused, Cause.IllegalArgumentError);
    }).pipe(Effect.scoped)
  );

  for (const drop of ["capacity", "idle time"] as const) {
    it.effect(`interrupts a tool call in flight on a session it drops past its ${drop}`, () =>
      Effect.gen(function* () {
        const slow = yield* makeSlow;
        const send = yield* serve(drop === "capacity" ? 1 : 2, slow);
        const session = yield* open(send);
        const call = yield* Effect.forkChild(
          send(post("tools/call", { name: "slow", arguments: {} }, session))
        );
        yield* Deferred.await(slow.entered);
        if (drop === "idle time") yield* TestClock.adjust(IDLE);
        // A new session drops the old one past the maximum, and finds it idle past its limit.
        yield* open(send);
        yield* Deferred.await(slow.interrupted);
        assert.strictEqual((yield* send(post("tools/list", {}, session))).status, 404);
        yield* Fiber.await(call);
      }).pipe(Effect.scoped)
    );
  }

  it.effect("interrupts a tool call in flight on a session a DELETE ends", () =>
    Effect.gen(function* () {
      const slow = yield* makeSlow;
      const send = yield* serve(10, slow);
      const session = yield* open(send);
      const call = yield* Effect.forkChild(
        send(post("tools/call", { name: "slow", arguments: {} }, session))
      );
      yield* Deferred.await(slow.entered);
      assert.strictEqual((yield* send(end(session))).status, 204);
      yield* Deferred.await(slow.interrupted);
      yield* Fiber.await(call);
    }).pipe(Effect.scoped)
  );

  it.effect("ends a session's work even when its DELETE is cut off just after the map lets it go", () =>
    Effect.gen(function* () {
      const slow = yield* makeSlow;
      const send = yield* serve(10, slow);
      const session = yield* open(send);
      const call = yield* Effect.forkChild(
        send(post("tools/call", { name: "slow", arguments: {} }, session))
      );
      yield* Deferred.await(slow.entered);
      // @effect-diagnostics-next-line abortControllerInEffect:off -- the test stands in for the client, whose own controller ends the request; Effect.abortSignal would tie it to a fiber instead
      const hangUp = new AbortController();
      // The client hangs up the moment the DELETE takes the session out of Effect's map, before
      // Effect has ended the session's requests. A lookup also deletes the id, to put it back as
      // the most recently used, so the hook matches the removal by its caller's name.
      // oxlint-disable-next-line typescript/unbound-method -- the hook calls it back with its map as `this`
      const remove = Map.prototype.delete;
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          Map.prototype.delete = function (this: Map<string, Session>, key: string) {
            const removed = remove.call(this, key);
            if (key === session && new Error().stack?.includes("terminateSession") === true) hangUp.abort();
            return removed;
          };
        }),
        () =>
          Effect.sync(() => {
            Map.prototype.delete = remove;
          })
      );
      yield* send(end(session, hangUp.signal), Context.make(Scheduler.Scheduler, new YieldOnceScheduler()));
      assert.isTrue(hangUp.signal.aborted);
      yield* Deferred.await(slow.interrupted);
      assert.strictEqual((yield* send(post("tools/list", {}, session))).status, 404);
      yield* Fiber.await(call);
    }).pipe(Effect.scoped)
  );
});
