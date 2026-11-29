/**
 * The transport limits on `/mcp`, as router middleware: one layer for each protocol setting, so a
 * change for one cannot break the other. Both bound the request body and draw every tool call
 * from the replica's token bucket.
 *
 * - `currentTransport` serves 2026-07-28 alone, and answers as `main` did except for a request in
 *   a protocol the legacy app serves. Effect answers every request first, so a wrong content type,
 *   an unacceptable `Accept`, malformed JSON and a request with an `Origin` header get Effect's
 *   own 415, 406, parse error and 403. Only when Effect refuses with 400 a request whose version
 *   header, or whose `initialize`, names 2025-11-25 or 2025-06-18 does the client get an answer
 *   that says which protocol this server speaks and where the legacy app is. A request counts as
 *   a tool call by its `Mcp-Method` header, which 2026-07-28 requires.
 * - `legacyTransport` also serves 2025-11-25 and 2025-06-18, whose requests carry no such header,
 *   so a request counts as a tool call by its header or by the method in its body. Each
 *   `initialize` takes a token from a bucket of its own, because each one costs a session, and a
 *   burst of them would push every idle session out of Effect's bounded map. An `initialize` that
 *   Effect would refuse for its content type or `Accept` takes no token. One sent as a
 *   notification, with no id, gets 400, and one over {@link MAX_INITIALIZE_BYTES} gets 413, before
 *   Effect sees it: Effect keeps what a client sends at `initialize` for as long as the session
 *   lasts.
 */

import * as McpProtocol from "effect/ai/McpProtocol";
import * as McpSchema from "effect/ai/McpSchema";
import * as ByteSize from "effect/ByteSize";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as HttpIncomingMessage from "effect/http/HttpIncomingMessage";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import type * as Types from "effect/Types";

import { ServerConfig } from "./config.ts";
import * as TokenBucket from "./token-bucket.ts";

/** The largest request body the endpoint reads. The largest valid call, eight hrefs, is under 4 KiB. */
export const MAX_BODY_BYTES = 64 * 1024;

/**
 * The largest `initialize` body the legacy setting admits. Effect keeps the client's capabilities,
 * client info and metadata from it for as long as the session lasts, so this bounds what one
 * session costs. A real client's is a few hundred bytes: Codex sends 217 and VS Code 439. The
 * protocol lets a client send its icon inline, and a handshake with one was 6.7 KiB, so the bound
 * leaves room for that.
 */
export const MAX_INITIALIZE_BYTES = 8 * 1024;

/** The protocol that holds no session, which every setting serves. */
const STATELESS_VERSION = McpProtocol.v2026_07_28.protocolVersion;

/** The protocols the legacy setting serves beside {@link STATELESS_VERSION}. */
const SESSION_VERSIONS: readonly string[] = [
  McpProtocol.v2025_11_25.protocolVersion,
  McpProtocol.v2025_06_18.protocolVersion,
];

/** A JSON-RPC request id. */
type RequestId = string | number;

/** A JSON-RPC error, for a request the endpoint answers itself. */
type RejectionError = { readonly code: number; readonly message: string; readonly data?: Schema.Json };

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
  options: { readonly headers?: Record<string, string>; readonly id?: RequestId | null } = {}
) {
  return HttpServerResponse.jsonUnsafe(
    { jsonrpc: "2.0", id: options.id ?? null, error },
    { status, headers: options.headers ?? {} }
  );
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
const MessageId = Schema.Struct({ id: Schema.Union([Schema.String, Schema.Finite]) });

/** The protocol an `initialize` offers. */
const InitializeParams = Schema.Struct({ protocolVersion: Schema.String });

/**
 * A POST body the endpoint has read: the message it holds, if any, its id, if it has one, and its
 * length in bytes.
 */
type Read = {
  readonly method: unknown;
  readonly params: unknown;
  readonly id: RequestId | undefined;
  readonly bytes: number;
};

/** The answer to a POST whose body is over {@link MAX_BODY_BYTES}. */
const tooLarge = rejection(413, {
  code: -32_000,
  message: `The request body is over ${String(MAX_BODY_BYTES)} bytes.`,
});

/**
 * Reads a POST body under {@link MAX_BODY_BYTES}. A `Content-Length` over the limit gets 413
 * before the body is read. The Node adapter answers `Expect: 100-continue` only when a handler
 * opens the body, so such a client never sends it. The read stops at the limit, so a chunked body
 * that streams past it also gets 413. Effect reuses the body read here.
 */
const readBody = Effect.gen(function* () {
  const request = yield* HttpServerRequest.HttpServerRequest;
  const contentLength = request.headers["content-length"];
  if (contentLength !== undefined && Number(contentLength) > MAX_BODY_BYTES) return Option.none();
  const read = yield* Effect.result(
    request.arrayBuffer.pipe(
      Effect.provideService(HttpIncomingMessage.MaxBodySize, ByteSize.bytes(MAX_BODY_BYTES))
    )
  );
  if (read._tag === "Failure" && read.failure.reason._tag === "RequestParseError") {
    if (read.failure.reason.reason === "BodyTooLarge") return Option.none();
  }
  const message =
    read._tag === "Success"
      ? Option.getOrUndefined(Schema.decodeOption(Message)(new TextDecoder().decode(read.success)))
      : undefined;
  const id = Option.getOrUndefined(Schema.decodeUnknownOption(MessageId)(message))?.id;
  const bytes = read._tag === "Success" ? read.success.byteLength : 0;
  const body: Read = { method: message?.method, params: message?.params, id, bytes };
  return Option.some(body);
});

/**
 * A token bucket on this replica. Its `take` takes a token, and answers `undefined` when the
 * bucket held one, and a 429 with `Retry-After` when it did not.
 *
 * @param limits - How the bucket fills and how much it holds.
 * @param what - What the bucket counts, for the 429's message, such as `tool calls`.
 * @returns The bucket.
 */
const tokenBucket = Effect.fnUntraced(function* (limits: TokenBucket.Limits, what: string) {
  const bucket = yield* Ref.make(TokenBucket.full(limits, yield* Clock.currentTimeMillis));
  const take = Effect.gen(function* () {
    const now = yield* Clock.currentTimeMillis;
    const outcome = yield* Ref.modify(bucket, (current) => {
      const next = TokenBucket.take(current, limits, now);
      return [next, next.bucket];
    });
    if (outcome.admitted) return undefined;
    const seconds = String(TokenBucket.secondsUntilToken(outcome.bucket, limits));
    return rejection(
      429,
      { code: -32_000, message: `Too many ${what} on this server. Retry in ${seconds} seconds.` },
      { headers: { "retry-after": seconds } }
    );
  });
  return { take };
});

/**
 * Builds the middleware both settings share: it reads each POST under the body limit and takes a
 * tool call's token, then hands the request to `admit`, which runs `httpEffect`, Effect's own
 * handling, or answers in its place.
 *
 * @param options - `isToolCall` tells a tool call apart, from the request's headers and its read
 *   body, and `admit` is the setting's own step, given the read body and Effect's handling.
 * @returns The middleware.
 */
function transport<R>(options: {
  readonly isToolCall: (request: HttpServerRequest.HttpServerRequest, body: Read) => boolean;
  readonly admit: Effect.Effect<
    (
      body: Read,
      httpEffect: Effect.Effect<HttpServerResponse.HttpServerResponse, Types.unhandled>
    ) => Effect.Effect<
      HttpServerResponse.HttpServerResponse,
      Types.unhandled,
      HttpServerRequest.HttpServerRequest
    >,
    never,
    R
  >;
}) {
  return HttpRouter.middleware(
    Effect.gen(function* () {
      const { toolCalls } = yield* ServerConfig;
      const toolCallBucket = yield* tokenBucket(toolCalls, "tool calls");
      const next = yield* options.admit;
      return (httpEffect) =>
        Effect.gen(function* () {
          const request = yield* HttpServerRequest.HttpServerRequest;
          // Effect answers a request with an `Origin` header 403 before it reads the body.
          if (request.method !== "POST" || request.headers.origin !== undefined) return yield* httpEffect;
          const read = yield* readBody;
          if (Option.isNone(read)) return tooLarge;
          if (options.isToolCall(request, read.value)) {
            const refused = yield* toolCallBucket.take;
            if (refused !== undefined) return refused;
          }
          return yield* next(read.value, httpEffect);
        });
    })
  );
}

/**
 * The protocol a request names, when it is one the legacy app serves: its `MCP-Protocol-Version`
 * header, or, without one, the protocol its `initialize` offers.
 *
 * @returns `None` for a request that names no such protocol.
 */
function sessionProtocolOf(request: HttpServerRequest.HttpServerRequest, body: Read): Option.Option<string> {
  const header = request.headers["mcp-protocol-version"];
  const offered =
    header !== undefined || body.method !== "initialize"
      ? header
      : Option.getOrUndefined(Schema.decodeUnknownOption(InitializeParams)(body.params))?.protocolVersion;
  return offered !== undefined && SESSION_VERSIONS.includes(offered) ? Option.some(offered) : Option.none();
}

/**
 * The `data` of the answer to an older protocol: the fields of Effect's unsupported-version error,
 * and the legacy endpoint when it is set.
 */
type UnsupportedProtocolData = { supported: string[]; requested: string; legacyEndpoint?: string };

/**
 * The answer to a request in an older protocol, in place of Effect's `MCP-Protocol-Version header
 * is required` or `Unsupported protocol version`, which do not say what the client lacks.
 *
 * @param requested - The version the request names.
 * @param legacyEndpoint - The legacy app's URL, when it is set.
 * @param id - The request's id, when it has one.
 * @returns The response, status 400 with JSON-RPC error -32022.
 */
function olderProtocolRefusal(requested: string, legacyEndpoint: URL | undefined, id: RequestId | null) {
  const next =
    legacyEndpoint === undefined
      ? `Use a client that speaks ${STATELESS_VERSION}.`
      : `A client on protocol 2025-11-25 or 2025-06-18 connects to ${legacyEndpoint.href} instead.`;
  const data: UnsupportedProtocolData = { supported: [STATELESS_VERSION], requested };
  if (legacyEndpoint !== undefined) data.legacyEndpoint = legacyEndpoint.href;
  return rejection(
    400,
    {
      code: McpSchema.UNSUPPORTED_PROTOCOL_VERSION_ERROR_CODE,
      message: `This server speaks MCP protocol ${STATELESS_VERSION} only, and the request is for protocol ${requested}. ${next}`,
      data,
    },
    { id }
  );
}

/**
 * The transport limits under the current setting, which serves 2026-07-28 alone.
 *
 * @param legacyEndpoint - The legacy app's URL, which the answer to an older client names when set.
 * @returns The middleware.
 */
export function currentTransport(legacyEndpoint: URL | undefined) {
  return transport({
    isToolCall: (request) => request.headers["mcp-method"] === "tools/call",
    admit: Effect.succeed((body, httpEffect) =>
      Effect.gen(function* () {
        const response = yield* httpEffect;
        if (response.status !== 400) return response;
        const request = yield* HttpServerRequest.HttpServerRequest;
        return Option.match(sessionProtocolOf(request, body), {
          onNone: () => response,
          onSome: (requested) => olderProtocolRefusal(requested, legacyEndpoint, body.id ?? null),
        });
      })
    ),
  });
}

/**
 * The media types of a `Content-Type` or `Accept` header, lowercased, without a type whose `q`
 * is not in (0, 1]. A copy of Effect's own reading (`mcpMediaTypes` in `effect/ai/McpServer`),
 * which it does not export.
 */
function mediaTypes(header: string | undefined): readonly string[] {
  if (header === undefined) return [];
  return header.split(",").flatMap((part) => {
    const [mediaType = "", ...parameters] = part.split(";");
    const quality = parameters
      .map((parameter) => parameter.trim().toLowerCase())
      .find((parameter) => parameter.startsWith("q="));
    if (quality !== undefined) {
      const value = Number(quality.slice(2));
      if (!Number.isFinite(value) || value <= 0 || value > 1) return [];
    }
    return [mediaType.trim().toLowerCase()];
  });
}

/**
 * Whether Effect admits a POST's content type and `Accept`, which it checks before it reads the
 * body and answers with 415 or 406.
 */
function hasMcpMediaTypes(request: HttpServerRequest.HttpServerRequest): boolean {
  const accepted = mediaTypes(request.headers.accept);
  return (
    mediaTypes(request.headers["content-type"])[0] === "application/json" &&
    accepted.includes("application/json") &&
    accepted.includes("text/event-stream")
  );
}

/**
 * The transport limits under the legacy setting, which also serves 2025-11-25 and 2025-06-18.
 *
 * @param handshakes - The bucket each `initialize` takes a token from.
 * @returns The middleware.
 */
export function legacyTransport(handshakes: TokenBucket.Limits) {
  return transport({
    isToolCall: (request, body) =>
      body.method === "tools/call" || request.headers["mcp-method"] === "tools/call",
    admit: Effect.gen(function* () {
      const handshakeBucket = yield* tokenBucket(handshakes, "new sessions");
      return (body, httpEffect) =>
        Effect.gen(function* () {
          const request = yield* HttpServerRequest.HttpServerRequest;
          if (body.method !== "initialize" || !hasMcpMediaTypes(request)) return yield* httpEffect;
          if (body.id === undefined) {
            return rejection(400, {
              code: McpSchema.INVALID_REQUEST_ERROR_CODE,
              message: "An initialize is a request, so it needs an id.",
            });
          }
          if (body.bytes > MAX_INITIALIZE_BYTES) {
            return rejection(
              413,
              { code: -32_000, message: `An initialize body is over ${String(MAX_INITIALIZE_BYTES)} bytes.` },
              { id: body.id }
            );
          }
          const refused = yield* handshakeBucket.take;
          return refused ?? (yield* httpEffect);
        });
    }),
  });
}
