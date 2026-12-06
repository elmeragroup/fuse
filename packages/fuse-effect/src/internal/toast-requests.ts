import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Function from "effect/Function";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import { Toaster } from "effect/ui/kit";
import type { ToastData, ToastRequest } from "effect/ui/kit";

import type { ToastStatus } from "@elmeragroup/fuse-core/components/toast/toast-classes";
import {
  withAddedToastPriority,
  withUpdatedToastPriority,
} from "@elmeragroup/fuse-core/components/toast/toast-priority";
import type { ToastPriority } from "@elmeragroup/fuse-core/components/toast/toast-priority";

/** The fields a new or updated toast shows, with React Fuse's status names for `type`. */
type ToastFields = {
  /** The toast's title, which names it. */
  readonly title?: string | undefined;
  /** The toast's description. */
  readonly description?: string | undefined;
  /**
   * The toast's status, which sets its colors and icon. Unset, the toast is neutral. It also sets
   * the default `priority`: `error` is `high`, and every other status is `low`.
   */
  readonly type?: ToastStatus | undefined;
  /** Milliseconds before the toast closes on its own, the provider's `timeout` when unset. `0` keeps it. */
  readonly timeout?: number | undefined;
  /**
   * `high` announces the toast at once. Unset on a new toast, it follows `type`. Unset or
   * `undefined` on an update, the toast keeps its priority unless the update names `type`.
   */
  readonly priority?: ToastPriority | undefined;
};

/** A toast to add with `addToast`: its fields and, optionally, its `id`. */
export type ToastAddOptions = ToastFields & {
  /** The toast's id. Left out or empty, `addToast` mints one. */
  readonly id?: string | undefined;
};

/** A toast to add with `requestToast`: its fields and the `id` the sender picks. */
export type ToastRequestOptions = ToastFields & {
  /** The toast's id, built from the sender's data, such as `save-${note.id}`. */
  readonly id: string;
};

/**
 * The fields an update changes. A field it leaves out keeps its value, and a field it sets to
 * `undefined` is cleared, except `priority`: `priority: undefined` keeps the priority, as leaving it
 * out does. An update that sets `type` without `priority` also sets the priority the new status
 * defaults to, and `type: undefined` makes the toast neutral with `low` priority.
 */
export type ToastUpdateOptions = ToastFields;

/** One state of `withToast`: a description, or the toast's fields. */
type ToastState = string | ToastUpdateOptions;

/**
 * The toasts `withToast` shows for the life of an effect.
 *
 * @template A - The effect's success value.
 * @template E - The effect's typed failure.
 */
export type ToastEffectOptions<A, E> = {
  /**
   * The loading toast, as a description or the toast's fields. Leave it out to show no toast until
   * the effect ends.
   */
  readonly loading?: ToastState | undefined;
  /**
   * The toast after the effect succeeds, as a description, the toast's fields or a function of the
   * value. A `type` it sets, such as `"warning"`, replaces `"success"` and sets the priority.
   */
  readonly success: ToastState | ((value: A) => ToastState);
  /**
   * The toast after the effect fails with a typed error, as a description, the toast's fields or a
   * function of the error. It is an `error` toast with `high` priority unless it sets its own
   * `type` or `priority`.
   */
  readonly error: ToastState | ((error: E) => ToastState);
};

/** The request that adds a toast, as `$.send(ToastProvider, ...)` takes it. */
export type ToastAddRequest = Extract<ToastRequest, { readonly _tag: "RequestedAdd" }>;

/** The request that changes a toast, as `$.send(ToastProvider, ...)` takes it. */
export type ToastUpdateRequest = Extract<ToastRequest, { readonly _tag: "RequestedUpdate" }>;

/** A new toast's data with the priority core's rule settles, as React Fuse's manager adds it. */
const addedData = (id: string, fields: ToastFields): ToastData => ({ ...withAddedToastPriority(fields), id });

/**
 * The request that adds a toast with React Fuse's defaults, for `$.send(ToastProvider, ...)` in an
 * `update`: an `error` toast gets `high` priority and every other status `low`, unless the toast
 * sets `priority`. A toast with the same `id` that still shows is replaced.
 *
 * The sender picks the `id`, since `update` stays pure and mints nothing; `addToast` mints one for
 * a service.
 *
 * @param toast - The toast's `id` and fields.
 * @returns The `RequestedAdd` request.
 */
export const requestToast = ({ id, ...fields }: ToastRequestOptions): ToastAddRequest => ({
  _tag: "RequestedAdd",
  toast: addedData(id, fields),
});

/**
 * The request that changes the toast `id` with React Fuse's defaults, for
 * `$.send(ToastProvider, ...)` in an `update`. A toast that has closed stays closed.
 *
 * @param id - The toast to change.
 * @param changes - The fields to change, as `ToastUpdateOptions` describes.
 * @returns The `RequestedUpdate` request.
 */
export const requestToastUpdate = (id: string, changes: ToastUpdateOptions): ToastUpdateRequest => ({
  ...withUpdatedToastPriority(changes),
  _tag: "RequestedUpdate",
  id,
});

/**
 * How many ids `addToast` has minted. React Fuse's module manager keeps the same count, so two
 * `Toaster`s posting to one provider cannot mint the same id.
 */
let mintedToastIds = 0;

const mintToastId = Effect.sync(() => {
  mintedToastIds += 1;
  return `fuse-toast-${mintedToastIds}`;
});

/**
 * Adds a toast through the `Toaster` with React Fuse's defaults: an `error` toast gets `high`
 * priority and every other status `low`, unless the toast sets `priority`, and a toast without an
 * `id`, or with an empty one, gets a minted `fuse-toast-<n>` id. A toast with the same `id` that
 * still shows is replaced.
 *
 * @param toast - The toast's fields and, optionally, its `id`.
 * @returns The toast's id, for a later `updateToast` or `Toaster.close`.
 */
export const addToast = Effect.fnUntraced(function* ({
  id,
  ...fields
}: ToastAddOptions): Effect.fn.Return<string, never, Toaster> {
  const toaster = yield* Toaster;
  const chosen = id === undefined || id === "" ? yield* mintToastId : id;
  yield* toaster.add(addedData(chosen, fields));
  return chosen;
});

/**
 * Changes the toast `id` through the `Toaster` with React Fuse's defaults, as `ToastUpdateOptions`
 * describes. A toast that has closed stays closed.
 *
 * @param id - The toast to change.
 * @param changes - The fields to change.
 * @returns An effect that posts the change.
 */
export const updateToast = Effect.fnUntraced(function* (
  id: string,
  changes: ToastUpdateOptions
): Effect.fn.Return<void, never, Toaster> {
  const toaster = yield* Toaster;
  yield* toaster.update({ ...withUpdatedToastPriority(changes), id });
});

const fieldsOf = (state: ToastState): ToastUpdateOptions =>
  Predicate.isString(state) ? { description: state } : state;

const stateFor = <T>(state: ToastState | ((value: T) => ToastState), value: T): ToastUpdateOptions =>
  fieldsOf(Predicate.isFunction(state) ? state(value) : state);

/**
 * Shows toasts for the life of an effect, as React Fuse's `promise` does for a promise. With
 * `loading`, a loading toast shows before the effect starts and changes to the settled toast when
 * it ends; without it, the settled toast is the first one shown. The settled toast is a `success`
 * toast after a success and an `error` toast after a typed failure, unless the state sets its own
 * `type`, and its priority follows that status unless the state sets `priority`. The settled toast
 * takes the provider's `timeout` unless its state sets one. If the loading toast closes first, no
 * settled toast shows.
 *
 * A defect or an interruption shows no settled toast and closes the loading toast, so it does not
 * spin on, an interruption while the `Toaster`'s `add` still posts it included. A `success` or
 * `error` function that throws is a defect.
 *
 * @template A - The effect's success value.
 * @template E - The effect's typed failure.
 * @template R - What the effect requires.
 * @returns The effect, with the same result, also requiring the `Toaster`.
 */
export const withToast: {
  /**
   * @param options - The loading, success and error toasts.
   */
  <A, E>(
    options: ToastEffectOptions<NoInfer<A>, NoInfer<E>>
  ): <R>(self: Effect.Effect<A, E, R>) => Effect.Effect<A, E, R | Toaster>;
  /**
   * @param self - The effect to show toasts for.
   * @param options - The loading, success and error toasts.
   */
  <A, E, R>(
    self: Effect.Effect<A, E, R>,
    options: ToastEffectOptions<NoInfer<A>, NoInfer<E>>
  ): Effect.Effect<A, E, R | Toaster>;
} = Function.dual(
  2,
  <A, E, R>(
    self: Effect.Effect<A, E, R>,
    options: ToastEffectOptions<A, E>
  ): Effect.Effect<A, E, R | Toaster> =>
    Effect.gen(function* () {
      const toaster = yield* Toaster;
      // The id is minted before the loading toast is posted, so the exit handler below covers the
      // post too: an interruption while the Toaster's `add` runs still closes the toast it posted.
      const loading =
        options.loading === undefined
          ? undefined
          : addedData(yield* mintToastId, { ...fieldsOf(options.loading), type: "loading" });
      const loadingId = loading?.id;
      const postLoading = loading === undefined ? Effect.void : toaster.add(loading);
      const settle = (state: ToastUpdateOptions, fallback: "success" | "error") => {
        const type = state.type ?? fallback;
        // Naming `timeout` even when it is undefined drops a timeout the loading state set, so the
        // settled toast takes the provider's.
        return loadingId === undefined
          ? Effect.asVoid(addToast({ ...state, type }))
          : updateToast(loadingId, { ...state, type, timeout: state.timeout });
      };
      const dropLoading = loadingId === undefined ? Effect.void : toaster.close(loadingId);
      // A cause with a defect or an interruption closes the toast even when it also holds a typed
      // failure.
      const settled = (exit: Exit.Exit<A, E>) =>
        Exit.isSuccess(exit)
          ? settle(stateFor(options.success, exit.value), "success")
          : Cause.hasDies(exit.cause) || Cause.hasInterrupts(exit.cause)
            ? dropLoading
            : Option.match(Cause.findErrorOption(exit.cause), {
                onNone: () => dropLoading,
                onSome: (error) => settle(stateFor(options.error, error), "error"),
              });
      return yield* Effect.onExit(Effect.andThen(postLoading, self), (exit) =>
        Effect.suspend(() => settled(exit)).pipe(Effect.onError(() => dropLoading))
      );
    })
);
