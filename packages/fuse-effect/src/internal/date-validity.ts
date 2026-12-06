/**
 * The constraint Fuse's date and time inputs give the form around them. The kit's hidden inputs
 * carry the values, and the browser skips a hidden input in its checks, so a value the field shows
 * invalid would submit. So each input's message is its custom validity, and the form refuses the
 * value as React Fuse's native validation does.
 */
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

import { isFocusRoot, isHTMLElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";

const ValidityArgs = Schema.Struct({
  /** The input's custom validity, `""` while valid. */
  message: Schema.String,
  /** The id of the control that takes focus in this input's place, or `""` for the input itself. */
  focusTo: Schema.String,
});

/**
 * Sets an input's custom validity to its message while it has one, so the form around it refuses
 * to submit. With `focusTo`, the input stands in for that control: a focus the form's validation
 * gives it moves on to the control, as React Fuse's hidden end input moves it to the end's first
 * segment.
 *
 * The consumer may give the input a custom validity of its own. Fuse clears only the message it
 * wrote, while the input still shows it, so a consumer's message stays when the date is valid and
 * when the input goes. While the date is invalid, Fuse's message takes the consumer's place, and
 * the consumer sets its own again once the date is valid.
 *
 * A disabled or read-only input shows no message, so Fuse cannot tell its own from the consumer's.
 * A date that turns valid then keeps Fuse's message until the input validates again, as a
 * `disabled` or `readonly` attribute in its root changes, and Fuse clears it if the input still
 * shows it.
 */
export const TrackValidity = Mount.makeStream(
  "Fuse.DateEntry.Validity",
  { args: ValidityArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (input: unknown, args, changes) => {
    if (!isHTMLElementNamed(input, "input")) return Stream.empty;
    let focusTo = args.focusTo;
    /** The message Fuse wrote last, `""` when the input holds none of Fuse's. */
    let written = "";
    /** Watches for the input to validate again while a clear waits for it. */
    let waiting: MutationObserver | undefined;
    const stopWaiting = () => {
      waiting?.disconnect();
      waiting = undefined;
    };
    const clear = () => {
      if (written === "") return;
      if (!input.willValidate) {
        waiting ??= new MutationObserver(() => {
          if (input.willValidate) clear();
        });
        waiting.observe(input.getRootNode(), { subtree: true, attributeFilter: ["disabled", "readonly"] });
        return;
      }
      if (input.validity.customError && input.validationMessage === written) input.setCustomValidity("");
      written = "";
      stopWaiting();
    };
    const apply = (next: typeof ValidityArgs.Type) =>
      Effect.sync(() => {
        focusTo = next.focusTo;
        if (next.message === "") {
          clear();
        } else {
          stopWaiting();
          input.setCustomValidity(next.message);
          written = next.message;
        }
      });
    const forward = Stream.callback<never>(() =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const controller = new AbortController();
          input.addEventListener(
            "focus",
            () => {
              const root = input.getRootNode();
              if (focusTo !== "" && isFocusRoot(root)) root.getElementById(focusTo)?.focus();
            },
            { signal: controller.signal }
          );
          return controller;
        }),
        (controller) => Effect.sync(() => controller.abort())
      )
    );
    const follow = Stream.concat(Stream.make(args), changes).pipe(
      Stream.tap(apply),
      Stream.ensuring(
        Effect.sync(() => {
          clear();
          stopWaiting();
        })
      ),
      Stream.drain
    );
    return Stream.merge(follow, forward);
  }
);

/**
 * The owner of the `validity` part for a date or time input drawn without a core of its own, such
 * as DateField's and TimeField's. A part keeps the mount on a layer of its own, so a mount the
 * consumer puts on the input stays.
 */
export const DateValidity = Html.component({
  name: "FuseDateValidity",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({
    /** The input, with `message` as its custom validity, `""` while valid. */
    validity: p.part((b, message: string) => b.onMount(TrackValidity({ message, focusTo: "" }))),
  }),
});
