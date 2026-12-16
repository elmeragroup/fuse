/**
 * The consumer's `fallback` and `onFailure`, handed from a kit call to the Fuse layers inside its
 * view. Effect UI makes every component call a failure boundary. A throw in a view fails the
 * innermost component whose view ran it, which shows its own `fallback` and messages its own
 * `onFailure`. A Fuse layer, such as `Positioner`, that runs the consumer's view inside a kit call's
 * view is that innermost component. Without the consumer's pair, it draws nothing in the view's
 * place and sends the consumer no message. Every such layer takes the pair from `failureBoundary`,
 * so the consumer's `fallback` shows and its `onFailure` runs once, since only the layer that runs
 * the failing view fails. A helper the view calls, such as `menuFrame`, takes the same options,
 * `{ ...failureBoundary(kit), view }`, and forwards the pair to the layers inside it.
 * `fuse/no-effect-unforwarded-failure` checks each call written inside a kit call's `view` whose
 * inline options name a `view`, a helper's call included.
 */
import type * as View from "effect/ui/View";

/** A component call's `onFailure`, whose argument is the failure a `fallback` takes too. */
type OnFailure<Msg> = View.Child.Options<unknown, never, Msg>["onFailure"];

/**
 * The consumer's `fallback` and `onFailure` as a layer takes them. Both keys are required, and each
 * may be `undefined`, so a helper that takes it cannot be called without them.
 *
 * @template Msg - The message the consumer's view sends.
 * @template RF - What the fallback requires.
 */
export type FailureBoundary<Msg, RF> = {
  /** Shown in the layer's place when the consumer's view throws. */
  readonly fallback:
    | ((result: Parameters<NonNullable<OnFailure<Msg>>>[0]) => View.Content<Msg, RF>)
    | undefined;
  /** Called when the consumer's view throws; the message it returns goes to the consumer. */
  readonly onFailure: OnFailure<Msg>;
};

/**
 * The `fallback` and `onFailure` of a kit call's options, for a layer inside its view.
 *
 * @template Msg - The message the consumer's view sends.
 * @template RF - What the fallback requires.
 * @param options - The kit call's options, or another boundary.
 * @returns The pair, with both keys set.
 */
export const failureBoundary = <Msg, RF>(options: {
  readonly fallback?: FailureBoundary<Msg, RF>["fallback"];
  readonly onFailure?: FailureBoundary<Msg, RF>["onFailure"];
}): FailureBoundary<Msg, RF> => ({ fallback: options.fallback, onFailure: options.onFailure });
