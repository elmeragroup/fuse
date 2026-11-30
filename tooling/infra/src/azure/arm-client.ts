/**
 * A narrow Azure Resource Manager (ARM) client: GET a resource, PUT it, and poll the operation a PUT
 * started.
 *
 * Each resource call names its `api-version`. A GET answered 404 is an absent resource, `undefined`,
 * and a body is decoded as it arrived. A read is repeated when it got no whole answer within
 * `ATTEMPT_TIMEOUT`, or answered 429 or 5xx: after the delay `Retry-After` asks for, or an
 * exponential backoff. The whole read, attempts and waits together, ends at `CALL_TIMEOUT`, and a
 * requested delay that would end past it fails the read at once. A write is sent once and never
 * repeated here: a write whose answer leaves its effect unknown fails with `ArmWriteUncertain`, and
 * the caller reads the resource again before it decides to write again.
 *
 * An error's message holds only safe fields: the method, the resource, the HTTP status and ARM's
 * error code. ARM's own message text, which can quote request values, is kept apart in
 * `armMessage` for a caller that chooses to show it.
 *
 * A PUT that ARM finishes in the background names its operation in an `Azure-AsyncOperation` or
 * `Location` header. The token goes only to the endpoint's own origin, so an operation URL on any
 * other origin is refused, and request headers are never logged.
 */

import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Headers from "effect/http/Headers";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Result from "effect/Result";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";

import { AzureCredentials } from "./credentials.ts";

/** How long one attempt may take, from the request to the last byte of its answer. */
const ATTEMPT_TIMEOUT = Duration.seconds(60);

/** How long a read's attempts and the waits between them may take in all. */
const CALL_TIMEOUT = Duration.minutes(5);

/** The first backoff after a failed read attempt. It doubles up to `MAX_BACKOFF`. */
const FIRST_BACKOFF = Duration.seconds(2);

/** The longest backoff between two read attempts, when the server names no delay. */
const MAX_BACKOFF = Duration.seconds(30);

/** A segment ARM paths are built from: no separators, escapes, queries or dot segments. */
const SAFE_SEGMENT = /^(?!\.\.?$)[^/\\?#%\s]+$/u;

/** ARM's error envelope. */
const ArmErrorBody = Schema.Struct({
  error: Schema.Struct({
    code: Schema.optionalKey(Schema.NullOr(Schema.String)),
    message: Schema.optionalKey(Schema.NullOr(Schema.String)),
  }),
});

/**
 * The body an `Azure-AsyncOperation` URL answers, as recorded in the Azure CLI's containerapp tests
 * (`test_containerapp_update_containers.yaml`: `{"id", "name", "status":"InProgress", "startTime"}`).
 */
const OperationStatus = Schema.Struct({
  status: Schema.String,
  error: Schema.optionalKey(
    Schema.NullOr(
      Schema.Struct({
        code: Schema.optionalKey(Schema.NullOr(Schema.String)),
        message: Schema.optionalKey(Schema.NullOr(Schema.String)),
      })
    )
  ),
});

const decodeErrorBody = Schema.decodeUnknownOption(ArmErrorBody);
const decodeJsonText = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Json));

/** A path under the ARM endpoint, built from segments that cannot leave it. */
export type ArmPath = {
  readonly _tag: "ArmPath";
  readonly segments: readonly [string, ...string[]];
};

/** Where a write's background operation reports: ARM's `Azure-AsyncOperation` or `Location` URL. */
export type OperationMonitor = {
  readonly _tag: "AsyncOperation" | "Location";
  readonly url: URL;
};

/** A write ARM accepted: the operation that finishes it, and the delay ARM asked for before a poll. */
export type WriteAccepted = {
  readonly monitor: Option.Option<OperationMonitor>;
  readonly retryAfter: Option.Option<Duration.Duration>;
};

/** One poll of a background operation. */
export type OperationState =
  | { readonly _tag: "Running"; readonly retryAfter: Option.Option<Duration.Duration> }
  | { readonly _tag: "Succeeded" }
  | { readonly _tag: "Failed"; readonly status: string; readonly code: string; readonly armMessage: string }
  /** The caller may not read the operation's status (401 or 403); it can watch the resource instead. */
  | { readonly _tag: "Unreadable" };

/** A name or resource id that cannot be part of an ARM path. */
export class InvalidArmPath extends Schema.TaggedError<InvalidArmPath>()("InvalidArmPath", {
  message: Schema.String,
}) {}

/** ARM refused a request with an answer that repeating it would not change. */
export class ArmRequestFailed extends Schema.TaggedError<ArmRequestFailed>()("ArmRequestFailed", {
  message: Schema.String,
  method: Schema.String,
  resource: Schema.String,
  status: Schema.Int,
  /** ARM's error code, or empty when the answer named none. */
  code: Schema.String,
  /** ARM's message text, unbounded and unscrubbed, or empty. */
  armMessage: Schema.String,
  /** The delay a refused write's `Retry-After` asked for, in milliseconds, when it named one. */
  retryAfterMillis: Schema.optionalKey(Schema.Int),
}) {}

/** A write got an answer that leaves its effect unknown: 429, 5xx, no whole answer, or a broken connection. */
export class ArmWriteUncertain extends Schema.TaggedError<ArmWriteUncertain>()("ArmWriteUncertain", {
  message: Schema.String,
  method: Schema.String,
  resource: Schema.String,
  armMessage: Schema.String,
  /** The delay the answer's `Retry-After` asked for, in milliseconds, when it named one. */
  retryAfterMillis: Schema.optionalKey(Schema.Int),
}) {}

/** A read gave no usable answer within its time. */
export class ArmUnavailable extends Schema.TaggedError<ArmUnavailable>()("ArmUnavailable", {
  message: Schema.String,
  method: Schema.String,
  resource: Schema.String,
  armMessage: Schema.String,
}) {}

/** ARM answered with a body that is not what the call expected. */
export class ArmResponseInvalid extends Schema.TaggedError<ArmResponseInvalid>()("ArmResponseInvalid", {
  message: Schema.String,
  resource: Schema.String,
  /** What did not decode, which can quote resource data, or empty. */
  armMessage: Schema.String,
}) {}

/** A write named an operation URL on another origin than the endpoint's, which the token never goes to. */
export class ArmOperationUrlRejected extends Schema.TaggedError<ArmOperationUrlRejected>()(
  "ArmOperationUrlRejected",
  { message: Schema.String, resource: Schema.String }
) {}

/** Every failure of an ARM call. */
export type ArmError =
  | ArmRequestFailed
  | ArmWriteUncertain
  | ArmUnavailable
  | ArmResponseInvalid
  | ArmOperationUrlRejected;

/**
 * Builds an ARM path from its segments, such as `subscriptions`, a subscription id, `resourceGroups`
 * and a group's name.
 *
 * @param segments - The segments, in order.
 * @returns The path, or `InvalidArmPath` naming the first unusable segment.
 */
export function makeArmPath(
  segments: readonly [string, ...string[]]
): Result.Result<ArmPath, InvalidArmPath> {
  const unsafe = segments.find((segment) => !SAFE_SEGMENT.test(segment));
  if (unsafe !== undefined) {
    return Result.fail(
      new InvalidArmPath({ message: `${JSON.stringify(unsafe)} cannot be part of an ARM path.` })
    );
  }
  return Result.succeed({ _tag: "ArmPath", segments });
}

/**
 * Parses a resource id of `type` under `namespace`, such as `Microsoft.App` and
 * `managedEnvironments`. ARM ids are case-insensitive, so the fixed segments match in any case.
 *
 * @param id - The resource id, `/subscriptions/<id>/resourceGroups/<group>/providers/<namespace>/<type>/<name>`.
 * @param namespace - The resource provider's namespace.
 * @param type - The resource type.
 * @returns The path, or `InvalidArmPath` whose message is a clause about the id, such as `is not the
 *   resource id of a Microsoft.App/managedEnvironments resource`, for the caller to prefix.
 */
export function parseResourceId(
  id: string,
  namespace: string,
  type: string
): Result.Result<ArmPath, InvalidArmPath> {
  const [empty, subscriptions, subscription, groups, group, providers, ns, kind, name, ...rest] =
    id.split("/");
  const fixed = (segment: string | undefined, expected: string) =>
    segment?.toLowerCase() === expected.toLowerCase();
  if (
    empty !== "" ||
    !fixed(subscriptions, "subscriptions") ||
    !fixed(groups, "resourceGroups") ||
    !fixed(providers, "providers") ||
    !fixed(ns, namespace) ||
    !fixed(kind, type) ||
    subscription === undefined ||
    group === undefined ||
    name === undefined ||
    rest.length > 0
  ) {
    return Result.fail(
      new InvalidArmPath({ message: `is not the resource id of a ${namespace}/${type} resource` })
    );
  }
  return Result.mapError(
    makeArmPath(["subscriptions", subscription, "resourceGroups", group, "providers", namespace, type, name]),
    () => new InvalidArmPath({ message: "holds a segment that cannot be part of an ARM path" })
  );
}

/** The resource a path names, as its type and name, such as `containerApps/web`, for messages. */
export function describeArmPath(path: ArmPath): string {
  return path.segments.slice(-2).join("/");
}

/** A read answer worth another attempt, with the delay ARM asked for, if any. */
type Retryable = {
  readonly _tag: "Retryable";
  /** The safe part of the answer, such as `answered 503 ServerBusy`. */
  readonly reason: string;
  readonly armMessage: string;
  readonly wait: Option.Option<Duration.Duration>;
};

/** An answer, before the caller reads its body. */
type Answered = {
  readonly status: number;
  readonly headers: Headers.Headers;
  readonly body: Option.Option<Schema.Json>;
};

/** The delay a `Retry-After` header asks for, or none. */
function retryAfterOf(headers: Headers.Headers, now: number): Option.Option<Duration.Duration> {
  return Option.flatMap(Option.fromNullishOr(headers["retry-after"]), (value) =>
    Option.map(Result.getSuccess(Headers.parseRetryAfter(value)), (parsed) =>
      Headers.retryAfterDelay(parsed, now)
    )
  );
}

/** The safe description of an error answer and ARM's message text, kept apart. */
function armReason(status: number, body: Option.Option<Schema.Json>) {
  const error = Option.flatMap(body, decodeErrorBody);
  const code = Option.match(error, { onNone: () => "", onSome: (found) => found.error.code ?? "" });
  const armMessage = Option.match(error, { onNone: () => "", onSome: (found) => found.error.message ?? "" });
  // A code is ARM's identifier, such as `InvalidParameter`; anything else in its place is not printed.
  const safeCode = /^[A-Za-z][\w.]{0,99}$/u.test(code) ? code : "";
  return {
    code: safeCode,
    armMessage,
    text: `answered ${String(status)}${safeCode === "" ? "" : ` ${safeCode}`}`,
  };
}

/** GETs and PUTs ARM resources with the current credentials. */
export class ArmClient extends Context.Service<
  ArmClient,
  {
    /**
     * Reads a resource and decodes it with `schema`.
     *
     * @returns The resource, or `undefined` when ARM answers 404.
     */
    readonly get: <A>(
      path: ArmPath,
      apiVersion: string,
      schema: Schema.Decoder<A>
    ) => Effect.Effect<A | undefined, ArmError>;
    /** Writes a resource's whole state with one PUT, never repeated. */
    readonly put: (
      path: ArmPath,
      apiVersion: string,
      body: Schema.JsonObject
    ) => Effect.Effect<WriteAccepted, ArmError>;
    /** Polls a write's background operation once. */
    readonly operation: (path: ArmPath, monitor: OperationMonitor) => Effect.Effect<OperationState, ArmError>;
  }
>()("infra/azure/ArmClient") {
  /** The client over the HTTP client and credentials in context. */
  static readonly layer = Layer.effect(
    ArmClient,
    Effect.gen(function* () {
      const { token, armUrl } = yield* AzureCredentials;
      const http = yield* HttpClient.HttpClient;

      /** One exchange: the answer, or a reason the request got no whole answer. */
      const exchange = Effect.fnUntraced(
        function* (request: HttpClientRequest.HttpClientRequest) {
          const exchanged = yield* http.execute(request.pipe(HttpClientRequest.bearerToken(token))).pipe(
            Effect.flatMap((response) => Effect.map(response.text, (text) => ({ response, text }))),
            Effect.result
          );
          if (Result.isFailure(exchanged))
            return Result.fail(`got no answer (${exchanged.failure.reason._tag})`);
          const { response, text } = exchanged.success;
          return Result.succeed<Answered>({
            status: response.status,
            headers: response.headers,
            body: text === "" ? Option.none() : decodeJsonText(text),
          });
        },
        Effect.timeoutOrElse({
          duration: ATTEMPT_TIMEOUT,
          orElse: () =>
            Effect.succeed(Result.fail(`gave no whole answer within ${Duration.format(ATTEMPT_TIMEOUT)}`)),
        })
      );

      /** Refuses a request to any origin but the endpoint's, which the token never goes to. */
      const sameOrigin = (method: string, resource: string, url: string) =>
        new URL(url).origin === armUrl.origin
          ? Effect.void
          : Effect.fail(
              new ArmOperationUrlRejected({
                message: `${method} ${resource} would send the token to another origin than the ARM endpoint, so it was not sent.`,
                resource,
              })
            );

      /** Reads until answered or refused, within `CALL_TIMEOUT`. 404 counts as an answer. */
      const read = Effect.fnUntraced(function* (
        resource: string,
        request: HttpClientRequest.HttpClientRequest
      ) {
        yield* sameOrigin("GET", resource, request.url);
        const deadline = (yield* Clock.currentTimeMillis) + Duration.toMillis(CALL_TIMEOUT);
        const last = yield* Ref.make<Retryable>({
          _tag: "Retryable",
          reason: "made no attempt",
          armMessage: "",
          wait: Option.none(),
        });
        const attempt = Effect.gen(function* () {
          const outcome = yield* exchange(request);
          if (Result.isFailure(outcome)) {
            return yield* Effect.fail<Retryable>({
              _tag: "Retryable",
              reason: outcome.failure,
              armMessage: "",
              wait: Option.none(),
            });
          }
          const answer = outcome.success;
          if ((answer.status >= 200 && answer.status < 300) || answer.status === 404) return answer;
          const reason = armReason(answer.status, answer.body);
          if (answer.status !== 429 && answer.status < 500) {
            return yield* new ArmRequestFailed({
              message: `GET ${resource} ${reason.text}.`,
              method: "GET",
              resource,
              status: answer.status,
              code: reason.code,
              armMessage: reason.armMessage,
            });
          }
          const now = yield* Clock.currentTimeMillis;
          const wait = retryAfterOf(answer.headers, now);
          if (Option.isSome(wait) && now + Duration.toMillis(wait.value) > deadline) {
            return yield* new ArmUnavailable({
              message: `GET ${resource} ${reason.text} and asked to wait ${Duration.format(wait.value)}, past the read's ${Duration.format(CALL_TIMEOUT)} bound.`,
              method: "GET",
              resource,
              armMessage: reason.armMessage,
            });
          }
          return yield* Effect.fail<Retryable>({
            _tag: "Retryable",
            reason: reason.text,
            armMessage: reason.armMessage,
            wait,
          });
        });
        const schedule = Schedule.exponential(FIRST_BACKOFF).pipe(
          Schedule.setInputType<Retryable | ArmRequestFailed | ArmUnavailable>(),
          Schedule.modifyDelay(({ input, duration }) =>
            Effect.succeed(
              input._tag === "Retryable" && Option.isSome(input.wait)
                ? input.wait.value
                : Duration.min(duration, MAX_BACKOFF)
            )
          )
        );
        const unavailable = (failure: Retryable, prefix: string) =>
          new ArmUnavailable({
            message: `GET ${resource} ${prefix}; the last attempt ${failure.reason}.`,
            method: "GET",
            resource,
            armMessage: failure.armMessage,
          });
        return yield* attempt.pipe(
          Effect.tapError((failure) =>
            failure._tag === "Retryable"
              ? Ref.set(last, failure).pipe(
                  Effect.andThen(Effect.logWarning(`GET ${resource} ${failure.reason}. Retrying.`))
                )
              : Effect.void
          ),
          Effect.retry({ schedule, while: (failure) => failure._tag === "Retryable" }),
          Effect.timeoutOrElse({
            duration: CALL_TIMEOUT,
            orElse: () =>
              Effect.flatMap(Ref.get(last), (failure) =>
                Effect.fail(unavailable(failure, `gave up after ${Duration.format(CALL_TIMEOUT)}`))
              ),
          }),
          Effect.catchTag("Retryable", (failure) => Effect.fail(unavailable(failure, "gave up")))
        );
      });

      const resourceUrl = (path: ArmPath, apiVersion: string) => {
        const url = new URL(`/${path.segments.map(encodeURIComponent).join("/")}`, armUrl);
        url.searchParams.set("api-version", apiVersion);
        return url;
      };

      /** The operation monitor a write's answer names, refused when it is on another origin. */
      const monitorOf = (resource: string, headers: Headers.Headers) => {
        const named = Option.orElse(
          Option.map(Option.fromNullishOr(headers["azure-asyncoperation"]), (url) => ({
            _tag: "AsyncOperation" as const,
            url,
          })),
          () =>
            Option.map(Option.fromNullishOr(headers.location), (url) => ({ _tag: "Location" as const, url }))
        );
        if (Option.isNone(named)) return Effect.succeed(Option.none<OperationMonitor>());
        const { _tag, url } = named.value;
        if (!URL.canParse(url) || new URL(url).origin !== armUrl.origin) {
          return Effect.fail(
            new ArmOperationUrlRejected({
              message: `PUT ${resource} named an operation URL outside the ARM endpoint's origin, so the deploy did not follow it.`,
              resource,
            })
          );
        }
        return Effect.succeedSome<OperationMonitor>({ _tag, url: new URL(url) });
      };

      const get = <A>(path: ArmPath, apiVersion: string, schema: Schema.Decoder<A>) =>
        Effect.gen(function* () {
          const resource = describeArmPath(path);
          const answer = yield* read(
            resource,
            HttpClientRequest.get(resourceUrl(path, apiVersion)).pipe(HttpClientRequest.acceptJson)
          );
          if (answer.status === 404) return undefined;
          const decoded = Option.map(answer.body, Schema.decodeResult(schema));
          if (Option.isNone(decoded) || Result.isFailure(decoded.value)) {
            // The schema's issue can quote resource data, so it goes where ARM's own text goes.
            return yield* new ArmResponseInvalid({
              message: `GET ${resource} answered ${String(answer.status)} with a body that is not the expected resource.`,
              resource,
              armMessage: Option.match(decoded, {
                onNone: () => "The answer had no JSON body.",
                onSome: (result) => (Result.isFailure(result) ? result.failure.message : ""),
              }),
            });
          }
          return decoded.value.success;
        }).pipe(Effect.withSpan("ArmClient.get", { attributes: { resource: describeArmPath(path) } }));

      const put = Effect.fn("ArmClient.put")(function* (
        path: ArmPath,
        apiVersion: string,
        body: Schema.JsonObject
      ) {
        const resource = describeArmPath(path);
        const request = HttpClientRequest.put(resourceUrl(path, apiVersion)).pipe(
          HttpClientRequest.acceptJson,
          // SAFETY: bodyJsonUnsafe throws only for a value JSON.stringify cannot write, a BigInt or a
          // cycle. A Schema.JsonObject is a tree of JSON values, so it holds neither.
          HttpClientRequest.bodyJsonUnsafe(body)
        );
        yield* sameOrigin("PUT", resource, request.url);
        const outcome = yield* exchange(request);
        if (Result.isFailure(outcome)) {
          return yield* new ArmWriteUncertain({
            message: `PUT ${resource} ${outcome.failure}.`,
            method: "PUT",
            resource,
            armMessage: "",
          });
        }
        const answer = outcome.success;
        const reason = armReason(answer.status, answer.body);
        const retryAfter = retryAfterOf(answer.headers, yield* Clock.currentTimeMillis);
        const delay = Option.match(retryAfter, {
          onNone: () => ({}),
          onSome: (wait) => ({ retryAfterMillis: Math.ceil(Duration.toMillis(wait)) }),
        });
        if (answer.status === 429 || answer.status >= 500) {
          return yield* new ArmWriteUncertain({
            message: `PUT ${resource} ${reason.text}.`,
            method: "PUT",
            resource,
            armMessage: reason.armMessage,
            ...delay,
          });
        }
        if (answer.status < 200 || answer.status >= 300) {
          return yield* new ArmRequestFailed({
            message: `PUT ${resource} ${reason.text}.`,
            method: "PUT",
            resource,
            status: answer.status,
            code: reason.code,
            armMessage: reason.armMessage,
            ...delay,
          });
        }
        const monitor = yield* monitorOf(resource, answer.headers);
        return { monitor, retryAfter } satisfies WriteAccepted;
      });

      const operation = Effect.fnUntraced(function* (path: ArmPath, monitor: OperationMonitor) {
        const resource = `the operation on ${describeArmPath(path)}`;
        const answer = yield* read(
          resource,
          HttpClientRequest.get(monitor.url).pipe(HttpClientRequest.acceptJson)
        ).pipe(
          Effect.asSome,
          Effect.catchTag("ArmRequestFailed", (error) =>
            error.status === 401 || error.status === 403
              ? Effect.succeed(Option.none<Answered>())
              : Effect.fail(error)
          )
        );
        if (Option.isNone(answer)) return { _tag: "Unreadable" } satisfies OperationState;
        const { status, headers, body } = answer.value;
        const retryAfter = retryAfterOf(headers, yield* Clock.currentTimeMillis);
        if (status === 404) {
          return yield* new ArmRequestFailed({
            message: `GET ${resource} answered 404.`,
            method: "GET",
            resource,
            status: 404,
            code: "",
            armMessage: "",
          });
        }
        if (monitor._tag === "Location") {
          return status === 202
            ? ({ _tag: "Running", retryAfter } satisfies OperationState)
            : ({ _tag: "Succeeded" } satisfies OperationState);
        }
        const decoded = Option.flatMap(body, Schema.decodeUnknownOption(OperationStatus));
        if (Option.isNone(decoded)) {
          return yield* new ArmResponseInvalid({
            message: `GET ${resource} answered without an operation status.`,
            resource,
            armMessage: "",
          });
        }
        const { status: state, error } = decoded.value;
        if (state === "Succeeded") return { _tag: "Succeeded" } satisfies OperationState;
        if (state === "Failed" || state === "Canceled") {
          const code = error?.code ?? "";
          return {
            _tag: "Failed",
            status: state,
            code: /^[A-Za-z][\w.]{0,99}$/u.test(code) ? code : "",
            armMessage: error?.message ?? "",
          } satisfies OperationState;
        }
        return { _tag: "Running", retryAfter } satisfies OperationState;
      });

      return ArmClient.of({ get, put, operation });
    })
  );
}
