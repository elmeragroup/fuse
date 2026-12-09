import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import * as View from "effect/ui/View";

import { Toast, Toaster, ToasterRelay } from "../src/toast";
import { mountEffect } from "./mount";

// The Toaster fixture of toast.browser.test.ts: Fuse's toasts fed by a `Toaster` through a
// `ToasterRelay`, mounted under a fresh `Toaster` per test.

const RelayedMessage = UiSchema.TaggedEnum({
  PressedRetry: { id: Schema.String },
  Dismissed: { id: Schema.String },
});

/**
 * Fuse's toasts fed by a `Toaster` through a `ToasterRelay` in the view: the built-in toast with a
 * Retry action, or the toast drawn from the parts with a labelled close button.
 */
const Relayed = Html.component({
  name: "Relayed",
  props: Schema.Struct({
    builtIn: Schema.Boolean,
    /** Whether the drawn toast's labelled close part is disabled, with the native attribute. */
    closeDisabled: Schema.Boolean,
    /** Whether the drawn toast has a Retry action on a bare `View.ElementBuilder`. */
    bareAction: Schema.Boolean,
  }),
  model: Schema.Struct({ log: Schema.Array(Schema.String) }),
  message: RelayedMessage,
}).make({
  init: () => ({ log: [] }),
  update: {
    PressedRetry: ($, { id }) => $.evolve({ log: (all) => [...all, `retry:${id}`] }),
    Dismissed: ($, { id }) => $.evolve({ log: (all) => [...all, `dismissed:${id}`] }),
  },
  view: (h, model) =>
    h.div.children(
      Toast(h, {
        props: { timeout: 0, limit: 10 },
        onEmit: { Dismissed: ({ id }) => RelayedMessage.Dismissed({ id }) },
        view: (toasts) =>
          h.div.children(
            ToasterRelay(h, {}),
            toasts.viewport(h.div).children(
              ...toasts.toasts.map((toast) =>
                h.props.builtIn
                  ? toasts.toast(toast, {
                      action: (button) =>
                        button
                          .on("click", () => RelayedMessage.PressedRetry({ id: toast.id }))
                          .children("Retry"),
                    })
                  : toasts.root({ element: h.div, toast }).children(
                      toasts.content({ element: h.div, toast }).children(
                        toasts.title({ element: h.h2, toast }).children(toast.title ?? ""),
                        toast.description === undefined
                          ? undefined
                          : toasts.description({ element: h.p, toast }).children(toast.description),
                        h.props.bareAction
                          ? toasts.action({
                              element: new View.ElementBuilder<
                                typeof RelayedMessage.Type,
                                never,
                                Html.EventsOf<"button">,
                                HTMLButtonElement,
                                "button"
                              >("button")
                                .attr("aria-label", "Retry")
                                .on("click", () => RelayedMessage.PressedRetry({ id: toast.id })),
                              toast,
                            })
                          : undefined,
                        toasts
                          .close({
                            element: h.props.closeDisabled ? h.button.attr("disabled", "") : h.button,
                            toast,
                          })
                          .children("Dismiss")
                      )
                    )
              )
            )
          ),
      }),
      h.output.attr("aria-label", "Record").children(model.log.join(","))
    ),
});

/**
 * Mounts `Relayed` under a fresh `Toaster`, runs `early` with it while the layer builds, before the
 * relay listens, and returns the Toaster for posts after the mount.
 */
export function mountRelayed(
  builtIn: boolean,
  early: (toaster: Toaster["Service"]) => Effect.Effect<void> = () => Effect.void,
  closeDisabled = false,
  bareAction = false
) {
  // Resolves when the layer builds. The region can render before then, so every read awaits it.
  let resolveBuilt: (toaster: Toaster["Service"]) => void = () => undefined;
  const built = new Promise<Toaster["Service"]>((resolve) => {
    resolveBuilt = resolve;
  });
  const capture = Layer.effectDiscard(
    Effect.gen(function* () {
      const toaster = yield* Toaster;
      resolveBuilt(toaster);
      yield* early(toaster);
    })
  );
  const { host } = mountEffect((container, key) =>
    BrowserHost.mount(
      Component.provide(Relayed, Layer.provideMerge(capture, Toaster.layer)),
      { builtIn, closeDisabled, bareAction },
      container,
      { key }
    )
  );
  const toaster = () => built;
  const post = (posting: (toaster: Toaster["Service"]) => Effect.Effect<void>) =>
    built.then((scene) => Effect.runPromise(posting(scene)));
  /** Forks an effect that requires the Toaster, with the scene's. */
  const fork = <A, E>(effect: Effect.Effect<A, E, Toaster>) =>
    Effect.runFork(
      Effect.provideServiceEffect(
        effect,
        Toaster,
        Effect.promise(() => built)
      )
    );
  return { host, post, fork, toaster };
}
