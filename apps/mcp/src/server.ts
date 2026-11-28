/**
 * The composed server, which serves the MCP endpoint at `/mcp` with its transport limits, and
 * `GET /healthz`.
 *
 * By default the endpoint speaks protocol 2026-07-28 alone, which holds no session, so any replica
 * answers any request. The legacy setting (`FUSE_PROTOCOLS=legacy`) adds 2025-11-25 and
 * 2025-06-18, which keep a session in the process, so that app runs as one replica and ends its
 * sessions through `sessions.ts`. Subscriptions are off, because the tools and skills never
 * change while the process runs. `allowedOrigins` stays unset, so a request with an `Origin`
 * header, which a browser page sends, gets 403.
 */

import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as McpProtocol from "effect/ai/McpProtocol";
import * as McpSchema from "effect/ai/McpSchema";
import * as McpServer from "effect/ai/McpServer";
import type * as Arr from "effect/Array";
import * as ByteSize from "effect/ByteSize";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as HttpEffect from "effect/http/HttpEffect";
import * as HttpIncomingMessage from "effect/http/HttpIncomingMessage";
import * as HttpMiddleware from "effect/http/HttpMiddleware";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServer from "effect/http/HttpServer";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import { createServer } from "node:http";

import { Catalog } from "./catalog.ts";
import { Protocols, ServerConfig } from "./config.ts";
import { instructions } from "./instructions.ts";
import * as Sessions from "./sessions.ts";
import { loadSkills, skillsLayer } from "./skills.ts";
import * as TokenBucket from "./token-bucket.ts";
import { ToolsLive } from "./tools.ts";

/** The largest request body the endpoint reads. The largest valid call, eight hrefs, is under 4 KiB. */
export const MAX_BODY_BYTES = 64 * 1024;

/** The path of the MCP endpoint. */
const MCP_PATH = "/mcp";

/** The protocol that holds no session, which every setting serves. */
const STATELESS_VERSION = McpProtocol.v2026_07_28.protocolVersion;

/** A JSON-RPC error, for a request the endpoint answers before MCP handles it. */
type RejectionError = { readonly code: number; readonly message: string; readonly data?: Schema.Json };

/** A JSON-RPC server error, code -32000, with `message`. */
function serverError(message: string): RejectionError {
  return { code: -32_000, message };
}

/**
 * A JSON-RPC error response.
 *
 * @param status - The HTTP status.
 * @param error - The error.
 * @param options - The response headers, and the request's id when the endpoint read one.
 * @returns The response.
 */
function rejection(
  status: number,
  error: RejectionError,
  options: { readonly headers?: Record<string, string>; readonly id?: string | number | null } = {}
) {
  return HttpServerResponse.jsonUnsafe(
    {
      jsonrpc: "2.0",
      id: options.id ?? null,
      error,
    },
    { status, headers: options.headers ?? {} }
  );
}

/** Whether a request's `Content-Length` declares a body over {@link MAX_BODY_BYTES}. */
function declaresOversizeBody(contentLength: string | undefined): boolean {
  return contentLength !== undefined && Number(contentLength) > MAX_BODY_BYTES;
}

/**
 * The parts of a JSON-RPC message the endpoint reads before MCP does. Each protocol it serves
 * refuses a batch, so a body that is an array decodes to nothing and MCP answers it.
 */
const Message = Schema.fromJsonString(
  Schema.Struct({
    id: Schema.optionalKey(Schema.Unknown),
    method: Schema.optionalKey(Schema.Unknown),
    params: Schema.optionalKey(Schema.Unknown),
  })
);

/** A message's id, when it is one a response can carry. */
const RequestId = Schema.Struct({ id: Schema.Union([Schema.String, Schema.Finite]) });

/** The protocol an `initialize` offers. */
const InitializeParams = Schema.Struct({ protocolVersion: Schema.String });

/** The message a body holds, when it holds one. */
type Message = typeof Message.Type;

/**
 * The `data` of the answer to an older protocol: the fields of Effect's unsupported-version error,
 * and the legacy endpoint when it is set.
 */
type UnsupportedProtocolData = { supported: string[]; requested?: string; legacyEndpoint?: string };

/**
 * The answer to a request in a protocol older than 2026-07-28, on an endpoint that serves
 * 2026-07-28 alone. Effect's own answer, `MCP-Protocol-Version header is required` or `Required
 * request metadata is missing`, does not say what the client lacks. This one names the protocol
 * the endpoint speaks and, when it is set, the legacy endpoint.
 *
 * @param requested - The version the request names in its header, or that its `initialize` offers.
 * @param legacyEndpoint - The legacy app's URL, when it is set.
 * @param id - The request's id, when it has one.
 * @returns The response, status 400 with JSON-RPC error -32022.
 */
function olderProtocolRefusal(
  requested: string | undefined,
  legacyEndpoint: URL | undefined,
  id: string | number | null
) {
  const asked = requested === undefined ? "an older protocol" : `protocol ${requested}`;
  const next =
    legacyEndpoint === undefined
      ? `Use a client that speaks ${STATELESS_VERSION}.`
      : `A client on protocol 2025-11-25 or 2025-06-18 connects to ${legacyEndpoint.href} instead.`;
  const data: UnsupportedProtocolData = { supported: [STATELESS_VERSION] };
  if (requested !== undefined) data.requested = requested;
  if (legacyEndpoint !== undefined) data.legacyEndpoint = legacyEndpoint.href;
  return rejection(
    400,
    {
      code: McpSchema.UNSUPPORTED_PROTOCOL_VERSION_ERROR_CODE,
      message: `This server speaks MCP protocol ${STATELESS_VERSION} only, and the request is for ${asked}. ${next}`,
      data,
    },
    { id }
  );
}

/**
 * Ends a session in Effect's map, through the endpoint's own `DELETE` route, which is the only
 * way in. It runs on its own fiber, because the router sets the route on the fiber it runs on.
 */
const endSession = Effect.fnUntraced(function* (router: HttpRouter.HttpRouter, sessionId: string) {
  const request = HttpServerRequest.fromWeb(
    new Request(`http://localhost${MCP_PATH}`, { method: "DELETE", headers: { "mcp-session-id": sessionId } })
  );
  // @effect-diagnostics-next-line anyUnknownInErrorContext:off -- HttpRouter types the dispatch it returns with unknown errors, and Effect.ignore drops them below
  const fiber = yield* router
    .asHttpEffect()
    .pipe(
      Effect.provideService(HttpServerRequest.HttpServerRequest, request),
      Effect.scoped,
      Effect.ignore,
      Effect.forkChild
    );
  yield* Fiber.join(fiber);
});

/**
 * Admits a POST to `/mcp` only when its body is at most {@link MAX_BODY_BYTES}, its protocol is
 * one the endpoint serves, its session is open, and, for a tool call, when the replica's token
 * bucket holds a token.
 *
 * A `Content-Length` over the limit gets 413 before the body is read. The Node adapter answers
 * `Expect: 100-continue` only when a handler opens the body, so such a client never sends it.
 * Otherwise the middleware reads the body under the limit, and the endpoint reuses what it read.
 * The read stops at the limit, so a chunked body that streams past it also gets 413.
 *
 * The middleware tells a tool call apart by the method in its body, which every protocol sends.
 * Protocol 2026-07-28 also sends it in the `Mcp-Method` header, and rejects a request whose
 * header differs from its body.
 *
 * Under the legacy setting, the middleware keeps the session table in `sessions.ts`. A request
 * that names a session the table does not hold gets 404, which tells the client to send
 * `initialize` again. An `initialize` while the cap is reached gets 503. An `initialize` takes no
 * token from the bucket, because the cap already bounds what it holds, and it runs uninterruptibly,
 * so a client that hangs up cannot leave Effect a session the table never saw.
 */
const TransportLimits = HttpRouter.middleware(
  Effect.gen(function* () {
    const { toolCalls } = yield* ServerConfig;
    const protocols = yield* Protocols;
    const router = yield* HttpRouter.HttpRouter;
    const bucket = yield* Ref.make(TokenBucket.full(toolCalls, yield* Clock.currentTimeMillis));
    const sessions = protocols._tag === "Legacy" ? Sessions.make(protocols.sessions) : undefined;
    const tooLarge = rejection(413, serverError(`The request body is over ${String(MAX_BODY_BYTES)} bytes.`));

    const admitToolCall = Effect.gen(function* () {
      const now = yield* Clock.currentTimeMillis;
      const outcome = yield* Ref.modify(bucket, (current) => {
        const next = TokenBucket.take(current, toolCalls, now);
        return [next, next.bucket];
      });
      if (outcome.admitted) return undefined;
      const seconds = TokenBucket.secondsUntilToken(outcome.bucket, toolCalls);
      return rejection(
        429,
        serverError(`Too many tool calls on this server. Retry in ${String(seconds)} seconds.`),
        {
          headers: { "retry-after": String(seconds) },
        }
      );
    });

    return (httpEffect) =>
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest;
        if (request.method === "DELETE" && sessions !== undefined) {
          const sessionId = request.headers["mcp-session-id"];
          const response = yield* httpEffect;
          if (sessionId !== undefined && response.status === 204) sessions.forget(sessionId);
          return response;
        }
        // Effect answers a request with an `Origin` header 403 before it reads the body.
        if (request.method !== "POST" || request.headers.origin !== undefined) return yield* httpEffect;
        if (declaresOversizeBody(request.headers["content-length"])) return tooLarge;
        const read = yield* Effect.result(
          request.arrayBuffer.pipe(
            Effect.provideService(HttpIncomingMessage.MaxBodySize, ByteSize.bytes(MAX_BODY_BYTES))
          )
        );
        if (read._tag === "Failure" && read.failure.reason._tag === "RequestParseError") {
          if (read.failure.reason.reason === "BodyTooLarge") return tooLarge;
        }
        const message: Message | undefined =
          read._tag === "Success"
            ? Option.getOrUndefined(Schema.decodeOption(Message)(new TextDecoder().decode(read.success)))
            : undefined;
        const id = Option.match(Schema.decodeUnknownOption(RequestId)(message), {
          onNone: () => null,
          onSome: (decoded) => decoded.id,
        });

        if (protocols._tag === "Current") {
          const version = request.headers["mcp-protocol-version"];
          if (version !== STATELESS_VERSION) {
            const offered =
              message?.method === "initialize"
                ? Option.getOrUndefined(Schema.decodeUnknownOption(InitializeParams)(message.params))
                : undefined;
            return olderProtocolRefusal(version ?? offered?.protocolVersion, protocols.legacyEndpoint, id);
          }
        }

        const limited = Effect.gen(function* () {
          if (message?.method === "tools/call") {
            const refused = yield* admitToolCall;
            if (refused !== undefined) return refused;
          }
          return yield* httpEffect;
        });
        if (sessions === undefined) return yield* limited;

        const now = yield* Clock.currentTimeMillis;
        const sessionId = request.headers["mcp-session-id"];
        if (sessionId !== undefined) {
          const lookup = sessions.lookup(sessionId, now);
          if (lookup._tag === "Expired") yield* endSession(router, sessionId);
          if (lookup._tag !== "Open") {
            return rejection(404, serverError("The session has ended. Send initialize to start a new one."), {
              id,
            });
          }
          return yield* limited;
        }
        if (message?.method !== "initialize") return yield* limited;

        return yield* Effect.uninterruptible(
          Effect.gen(function* () {
            const { admission, expired } = sessions.reserve(now);
            yield* Effect.forEach(expired, (ended) => endSession(router, ended), {
              concurrency: 1,
              discard: true,
            });
            if (admission._tag === "Full") {
              const seconds = String(admission.retryAfterSeconds);
              return rejection(
                503,
                serverError(`The server holds as many sessions as it allows. Retry in ${seconds} seconds.`),
                {
                  headers: { "retry-after": seconds },
                  id,
                }
              );
            }
            const exit = yield* Effect.exit(httpEffect);
            if (exit._tag === "Failure") {
              sessions.settle(undefined, now);
              return yield* exit;
            }
            // Effect sets `Mcp-Session-Id` in a handler that runs as the response is sent, so the
            // table reads it in a handler registered after Effect's.
            yield* HttpEffect.appendPreResponseHandler((_request, response) =>
              Effect.sync(() => {
                sessions.settle(response.headers["mcp-session-id"], now);
                return response;
              })
            );
            return exit.value;
          })
        );
      });
  })
);

/** `GET /healthz` answers the commit the server was built from, once the catalog has decoded and the skills have registered. */
const HealthLive = Layer.unwrap(
  Effect.gen(function* () {
    const { commit } = yield* ServerConfig;
    return HttpRouter.add("GET", "/healthz", HttpServerResponse.text(commit));
  })
);

/** The MCP endpoint, with the tools over the catalog and the skills from the skills directory. */
const McpLive = Layer.unwrap(
  Effect.gen(function* () {
    const { commit, docsOrigin } = yield* ServerConfig;
    const protocols = yield* Protocols;
    const skills = yield* loadSkills;
    // 2025-11-25 comes before 2025-06-18, because Effect answers an `initialize` that offers
    // neither with the first protocol that keeps a session.
    const served: Arr.NonEmptyReadonlyArray<McpProtocol.ProtocolAdapter> =
      protocols._tag === "Current"
        ? [McpProtocol.v2026_07_28]
        : [McpProtocol.v2026_07_28, McpProtocol.v2025_11_25, McpProtocol.v2025_06_18];
    return McpServer.layerHttp({
      name: "fuse",
      version: commit,
      instructions: instructions(
        skills.map((skill) => skill.uri),
        docsOrigin
      ),
      websiteUrl: docsOrigin.origin,
      path: MCP_PATH,
      protocols: served,
      allowSessionTermination: protocols._tag === "Legacy",
      allowSubscriptions: false,
      registrations: Layer.mergeAll(ToolsLive, skillsLayer(skills)),
    }).pipe(Layer.provide(TransportLimits.layer));
  })
);

/**
 * Every route of the server. It needs an `HttpRouter`, which `HttpRouter.toHttpEffect` or
 * `HttpRouter.toWebHandler` provides, the settings, and a file system to read the catalog and
 * the skills from.
 */
export const RoutesLive = Layer.mergeAll(McpLive, HealthLive).pipe(Layer.provide(Catalog.layer));

/**
 * The server on Node, listening on `PORT`, with its settings from the environment.
 *
 * It builds the routes before the server layer, because `NodeHttpServer.layer` listens as it is
 * built and attaches its `request` listener only when something serves on it. Under
 * `HttpRouter.serve(RoutesLive)` the routes, which decode the catalog and load the skills, built
 * in between, and a request accepted then found no listener and never got an answer (#1186).
 * With the routes first, a catalog or skill that does not load also stops startup before the port
 * opens.
 */
export const ServerLive = Layer.unwrap(
  Effect.gen(function* () {
    const { port } = yield* ServerConfig;
    const app = yield* HttpRouter.toHttpEffect(RoutesLive);
    return HttpServer.serve(app, HttpMiddleware.logger).pipe(
      HttpServer.withLogAddress,
      Layer.provide(NodeHttpServer.layer(createServer, { port }))
    );
  })
).pipe(Layer.provide([ServerConfig.layer, Protocols.layer, NodeServices.layer]));
