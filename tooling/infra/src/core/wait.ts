/**
 * Bounded waits. A wait polls at once, then once per interval, or after the delay a poll names, such
 * as a server's `Retry-After`. The whole wait, polls in flight included, ends at its timeout: a poll
 * still running then is interrupted, so a wait never succeeds late, and a named delay that would end
 * past the timeout fails the wait at once rather than being shortened. It fails with `WaitTimedOut`,
 * which names what it waited for and the last state a poll saw.
 */

import * as Clock from "effect/Clock";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";

/** A poll that found the awaited value. */
type Done<A> = { readonly _tag: "Done"; readonly value: A };

/** A poll that found the state still being waited out, and the delay it asks for before the next one. */
type Pending = {
  readonly _tag: "Pending";
  readonly state: string;
  readonly after: Option.Option<Duration.Duration>;
};

/** One poll's answer: the awaited value, or a description of the state still being waited out. */
export type Poll<A> = Done<A> | Pending;

function isDone<A>(polled: Poll<A>): polled is Done<A> {
  return polled._tag === "Done";
}

/**
 * A poll that found the awaited value.
 *
 * @template A - The value's type.
 * @param value - The value.
 * @returns The finished poll.
 */
export function done<A>(value: A): Poll<A> {
  return { _tag: "Done", value };
}

/**
 * A poll that found the state still being waited out.
 *
 * @param state - What it found, as a clause such as `provisioning was InProgress`, for the messages.
 * @param after - The delay the server asked for before the next poll, if any.
 * @returns The pending poll.
 */
export function pending(state: string, after: Option.Option<Duration.Duration> = Option.none()): Poll<never> {
  return { _tag: "Pending", state, after };
}

/** How often a wait polls, and how long it may take in all. */
export type WaitBound = {
  readonly interval: Duration.Duration;
  readonly timeout: Duration.Duration;
};

/** A wait ran out of time. */
export class WaitTimedOut extends Schema.TaggedError<WaitTimedOut>()("WaitTimedOut", {
  message: Schema.String,
  /** What was awaited, such as `container app t-app to serve`. */
  what: Schema.String,
  /** The state the last poll that finished saw. */
  lastState: Schema.String,
}) {}

/**
 * Polls until `poll` is done, within `bound`.
 *
 * @template A - The awaited value.
 * @template E - The poll's failures, which end the wait at once.
 * @template R - The poll's services.
 * @param what - What is awaited, for the messages.
 * @param poll - One poll.
 * @param bound - The interval and the timeout.
 * @param first - A delay the server asked for before the first poll, if any, held to the same bound.
 * @returns The awaited value; fails with the poll's failure or `WaitTimedOut`.
 */
export function waitUntil<A, E, R>(
  what: string,
  poll: Effect.Effect<Poll<A>, E, R>,
  bound: WaitBound,
  first: Option.Option<Duration.Duration> = Option.none()
): Effect.Effect<A, E | WaitTimedOut, R> {
  return Effect.gen(function* () {
    const deadline = (yield* Clock.currentTimeMillis) + Duration.toMillis(bound.timeout);
    const last = yield* Ref.make("no poll had finished");
    const timedOut = (lastState: string, reason: string) =>
      new WaitTimedOut({
        message: `${reason} waiting for ${what}. On the last poll, ${lastState}.`,
        what,
        lastState,
      });
    const recorded = Effect.tap(poll, (answer) =>
      Effect.gen(function* () {
        if (answer._tag === "Done") return;
        yield* Ref.set(last, answer.state);
        const now = yield* Clock.currentTimeMillis;
        const delay = Option.getOrElse(answer.after, () => bound.interval);
        if (Option.isSome(answer.after) && now + Duration.toMillis(delay) > deadline) {
          return yield* timedOut(
            answer.state,
            `The server asked to wait ${Duration.format(delay)}, past the ${Duration.format(bound.timeout)} bound,`
          );
        }
        yield* Effect.logInfo(`Waiting for ${what}. On the last poll, ${answer.state}.`);
      })
    );
    const schedule = Schedule.spaced(bound.interval).pipe(
      Schedule.setInputType<Poll<A>>(),
      Schedule.modifyDelay(({ input, duration }) =>
        Effect.succeed(input._tag === "Pending" ? Option.getOrElse(input.after, () => duration) : duration)
      )
    );
    const firstDelay = Option.match(first, {
      onNone: () => Effect.void,
      onSome: (delay) =>
        Duration.toMillis(delay) > Duration.toMillis(bound.timeout)
          ? Effect.fail(
              timedOut(
                "no poll had run",
                `The server asked to wait ${Duration.format(delay)}, past the ${Duration.format(bound.timeout)} bound,`
              )
            )
          : Effect.sleep(delay),
    });
    const answer = yield* firstDelay.pipe(
      Effect.andThen(recorded.pipe(Effect.repeat({ schedule, until: isDone<A> }))),
      Effect.timeoutOrElse({
        duration: bound.timeout,
        orElse: () =>
          Effect.flatMap(Ref.get(last), (lastState) =>
            Effect.fail(timedOut(lastState, `Gave up after ${Duration.format(bound.timeout)}`))
          ),
      })
    );
    // The repeat ends only on a finished poll; its type does not say so.
    if (!isDone(answer)) return yield* Effect.die("A wait ended on a pending poll.");
    return answer.value;
  });
}
