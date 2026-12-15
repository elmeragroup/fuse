/**
 * Fuse's runtime color scheme for Effect UI: a layer that follows one document's color scheme
 * after first paint, a subscription that sends a component the current scheme, and a command that
 * sets it. The layer runs core's color-scheme runtime, the state machine React Fuse's
 * `ThemeProvider` runs, over the browser's root `data-theme` attribute, local storage and the
 * `(prefers-color-scheme: dark)` query. Import it as a namespace under a name that leaves the
 * `ColorScheme` type of `@elmeragroup/fuse-effect/theme` free:
 *
 * ```ts
 * import * as FuseColorScheme from "@elmeragroup/fuse-effect/color-scheme";
 *
 * // The client entry: the layer lives as long as the mount.
 * Layer.launch(Layer.provide(BrowserHost.mount(App, {}, container), FuseColorScheme.layer())).pipe(
 *   Effect.runFork
 * );
 *
 * // A component that reads and sets the scheme.
 * init: () => ({ scheme: FuseColorScheme.initialState() }),
 * update: {
 *   ChangedScheme: ($, { state }) => $.evolve({ scheme: () => state }),
 *   PickedDark: ($) => $.run(FuseColorScheme.set("dark")),
 * },
 * subscriptions: () => [FuseColorScheme.onChange((state) => Message.ChangedScheme({ state }))],
 * ```
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module. React Fuse has a provider and a hook. Here `layer` owns the document's
 *   runtime, `onChange` is the hook's value as a subscription, and `set` is its `setColorScheme` as a
 *   command.
 * - Runtime: one state machine in core, `createColorSchemeRuntime`, for both renderers. It reads the
 *   stored preference, follows the media query and other documents' `storage` changes, writes
 *   `data-theme`, and stores what `set` writes when storage accepts it, as React Fuse's provider
 *   does.
 * - Options: core's `ColorSchemeOptions`, the record the first-paint script takes, plus
 *   `disableTransitionOnChange` and `nonce`, as on React Fuse's `ThemeProvider`. Pass the layer the
 *   same options as `colorSchemeScriptSource`, so connecting writes nothing over the script's
 *   `data-theme`.
 * - State: `colorScheme` is the preference and `resolvedColorScheme` the scheme the root shows,
 *   absent until the runtime has read the platform, as React Fuse's hook leaves it `undefined`.
 *   `initialState` is the value a server renders, the hook's server snapshot.
 * - Forced schemes: `forcedColorScheme` on `layer` holds the root, as on React Fuse's provider.
 *   `set` still changes the preference meanwhile.
 * - One runtime per document: a second `layer` on one document gets its own runtime, which shares
 *   no state with the first, as a second React root's `ThemeProvider` does. In development, Fuse
 *   warns once per document when two runtimes from the same copy of Fuse are connected at the same
 *   time.
 *
 * **Decided differences from React Fuse**
 *
 * - Configuration: the layer configures the runtime once, when it is built. React Fuse's provider
 *   configures it again on every commit, so its props can change. Change the options by building a
 *   new layer.
 * - Delivery: React Fuse's hook reads the latest snapshot when a component renders, so a component
 *   can skip a state. Here each reader receives every state from its attachment, in the order the
 *   runtime published them.
 * - No `ForceColorScheme`: a subscription has no tree depth, so it cannot hold React Fuse's rule
 *   that the innermost boundary wins.
 * - No bootstrap diagnostics: React Fuse checks in development that the first-paint script ran with
 *   the provider's options. This entry does not.
 * - Missing layer: React Fuse's hook throws outside its provider. A server render runs no
 *   subscription and no command, so it needs no layer, and without one `onChange` sends nothing and
 *   `set` does nothing. In development, the first of them to run in a browser without the layer
 *   warns once.
 * - Media query: the runtime reads `matchMedia` through core's browser adapter, not through the
 *   kit's `MediaQueries`, which `BrowserHost` provides inside a mount. The layer is built outside
 *   the mount, so it would get the kit's default, which never notifies.
 * - `data-theme`: the first-paint script and this layer own the root's `data-theme`. Do not also set
 *   it with `HtmlHead.htmlData("data-theme", …)`, which puts the shell's value back when its last
 *   entry goes.
 */
import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Command from "effect/ui/Command";
import * as Component from "effect/ui/Component";
import * as Subscription from "effect/ui/Subscription";
import type * as View from "effect/ui/View";

import { createBrowserColorSchemePlatform } from "@elmeragroup/fuse-core/dom/color-scheme-browser-platform";
import { resolveColorSchemeOptions } from "@elmeragroup/fuse-core/theme/color-scheme";
import type { ColorSchemeOptions } from "@elmeragroup/fuse-core/theme/color-scheme";
import { createColorSchemeRuntime } from "@elmeragroup/fuse-core/theme/color-scheme-runtime";
import type {
  ColorSchemeRuntime,
  ColorSchemeSnapshot,
} from "@elmeragroup/fuse-core/theme/color-scheme-runtime";
import { COLOR_SCHEMES } from "@elmeragroup/fuse-core/theme/color-scheme-types";
import type { ColorScheme } from "@elmeragroup/fuse-core/theme/color-scheme-types";
import { isThemeDevelopment } from "@elmeragroup/fuse-core/theme/validate-theme";

/** Options for `layer`: the first-paint script's options plus the runtime's own. */
export type LayerOptions = ColorSchemeOptions & {
  /**
   * Whether the runtime suppresses CSS transitions for every `data-theme` write it makes. Defaults
   * to `false`.
   */
  readonly disableTransitionOnChange?: boolean | undefined;
  /** The CSP nonce for the transition-suppression style. */
  readonly nonce?: string | undefined;
  /**
   * The window whose document the layer follows: its root, its local storage and its media query.
   * Pass an iframe's `contentWindow` when the app mounts into the iframe's document. Defaults to the
   * global window.
   */
  readonly window?: Window | undefined;
};

/**
 * The color scheme a component receives from `onChange`: the preference, and the scheme the root
 * shows. `resolvedColorScheme` is absent until the runtime has read the platform, so it is absent
 * on the server and in `initialState`.
 */
export const State = Schema.Struct({
  /** The preference: what the user chose, or the configured default. */
  colorScheme: Schema.Literals(COLOR_SCHEMES),
  /** The scheme the root shows. It is absent until the runtime has read the platform. */
  resolvedColorScheme: Schema.optionalKey(Schema.Literals(["light", "dark"])),
});

/** The color scheme a component receives from `onChange`. */
export type State = typeof State.Type;

/**
 * The state a server renders: the configured default preference, unresolved. Start a component's
 * Model with it, so the server and hydration render the same value before the first `onChange`.
 *
 * @param options - The options passed to `layer` and the first-paint script.
 * @returns The configured default, with no `resolvedColorScheme`.
 */
export const initialState = (options: ColorSchemeOptions = {}): State => ({
  colorScheme: resolveColorSchemeOptions(options).defaultColorScheme,
});

const INERT_WARNING =
  "@elmeragroup/fuse-effect/color-scheme: a component ran `onChange` or `set`, but its mount has no " +
  "`layer`, so the component cannot receive or set the color scheme. Provide `FuseColorScheme.layer()` " +
  "with `Layer.provide` around `BrowserHost.mount` or `HtmlHydrate.hydrate` in the client entry.";

/** A warning that prints once, in development and in a browser. */
function warnOnce(): () => void {
  let warned = false;
  return () => {
    if (warned || !isThemeDevelopment() || !("document" in globalThis)) return;
    warned = true;
    console.warn(INERT_WARNING);
  };
}

/**
 * What `onChange` and `set` reach, shaped like the kit's `MediaQueries`: the layer's follower of
 * one document's runtime, or the inert default, which warns.
 */
type Follower = {
  /** The state now, or `undefined` without a layer. */
  readonly current: () => State | undefined;
  /** Adds a listener for each later state and returns its removal. */
  readonly listen: (listener: (state: State) => void) => () => void;
  /** Stores a preference. */
  readonly set: (value: ColorScheme) => void;
};

const noop = (): void => {
  // The inert default attaches nothing.
};

const inert = (): Follower => {
  const warn = warnOnce();
  return {
    current: () => undefined,
    listen: () => {
      warn();
      return noop;
    },
    set: warn,
  };
};

// A Reference, as the kit's `MediaQueries` is, so a server render and a component under test need
// no layer. Its default is built once, so the warning prints once per page.
const Follower = Context.Reference<Follower>("@elmeragroup/fuse-effect/ColorScheme", {
  defaultValue: inert,
});

const stateOf = ({ colorScheme, resolvedColorScheme }: ColorSchemeSnapshot): State =>
  resolvedColorScheme === undefined ? { colorScheme } : { colorScheme, resolvedColorScheme };

type Listener = (state: State) => void;

/**
 * Captures each state the runtime publishes once, and passes it to each listener that was present
 * at its publication and is not removed before its turn, before it passes the next state. A `set`
 * that a listener's handler runs publishes during delivery, so its state waits in line.
 */
function follow(runtime: ColorSchemeRuntime): Follower & { readonly close: () => void } {
  const listeners = new Set<Listener>();
  // A handler's message can mount a reader during delivery, because the kit's `enter` re-renders a
  // dirty parent synchronously. That reader's `current` already holds the latest state, so each
  // state keeps the listeners present when the runtime published it, and the new reader receives
  // only later states.
  const pending: Array<{ readonly state: State; readonly listeners: ReadonlyArray<Listener> }> = [];
  let delivering = false;
  const deliver = () => {
    if (delivering) return;
    delivering = true;
    try {
      for (let next = pending.shift(); next !== undefined; next = pending.shift()) {
        for (const listener of next.listeners) if (listeners.has(listener)) listener(next.state);
      }
    } finally {
      pending.length = 0;
      delivering = false;
    }
  };
  const close = runtime.subscribe(() => {
    pending.push({ state: stateOf(runtime.getSnapshot()), listeners: [...listeners] });
    deliver();
  });
  return {
    current: () => stateOf(runtime.getSnapshot()),
    listen: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set: (value) => runtime.getSnapshot().setColorScheme(value),
    close,
  };
}

/**
 * A layer that follows the color scheme of one document while it lives. Building it creates the
 * runtime over the window's document and connects it: the runtime reads the stored preference and
 * the media query, writes `data-theme` if the root differs, and listens for system changes and other
 * documents' `storage` changes. Closing its scope removes those listeners. It writes `data-theme`
 * whether or not a component reads the scheme.
 *
 * Provide one layer per document. Each layer has its own runtime with its own preference, so a
 * `set` through one layer does not reach the readers of another, and the other layer's next write
 * puts its own `data-theme` back. In development, Fuse warns once per document when two runtimes
 * from the same copy of Fuse are connected at the same time. Separately bundled copies do not see
 * each other.
 *
 * Provide it around `BrowserHost.mount` or `HtmlHydrate.hydrate` in the client entry, such as
 * `Layer.provide(BrowserHost.mount(App, {}, container), FuseColorScheme.layer())`. `Layer.merge`
 * beside the mount leaves the mount without it.
 *
 * @param options - The first-paint script's options, `disableTransitionOnChange`, `nonce` and the
 *   window to follow.
 * @returns The layer, which requires and provides nothing a component names.
 */
export const layer = (options: LayerOptions = {}): Layer.Layer<never> =>
  Layer.effect(
    Follower,
    Effect.gen(function* () {
      const { disableTransitionOnChange = false, nonce, window: host = globalThis, ...bootstrap } = options;
      const runtime = createColorSchemeRuntime(
        { ...resolveColorSchemeOptions(bootstrap), disableTransitionOnChange, nonce },
        createBrowserColorSchemePlatform(host)
      );
      const follower = yield* Effect.acquireRelease(
        Effect.sync(() => follow(runtime)),
        ({ close }) => Effect.sync(close)
      );
      yield* Effect.acquireRelease(
        Effect.sync(() => runtime.connect()),
        (disconnect) => Effect.sync(disconnect)
      );
      return follower;
    })
  );

const handled = <Msg>(handler: View.Handler<Msg, State>, state: State): Msg | undefined =>
  Predicate.isFunction(handler) ? handler(state) : handler;

/**
 * A subscription that sends the scheme at its attachment when it starts, then every later change in
 * the order the runtime published them: a system change, another document's `storage` change or a
 * `set`. It also sends a change that arrives before it starts, and a change that another reader's
 * handler causes with `set` while the layer delivers a state. Without `layer` it sends nothing; the
 * component's `init` already holds the server's value.
 *
 * @param handler - A message, or a function of the `State` that returns one, as
 *   `HtmlSubscription.onMediaQuery` takes. The latest render's handler receives each state.
 * @returns The subscription, keyed `@elmeragroup/fuse-effect/colorScheme`.
 */
export const onChange = <Msg>(handler: View.Handler<Msg, State>): Subscription.Subscription<Msg> =>
  Subscription.direct(
    "@elmeragroup/fuse-effect/colorScheme",
    undefined,
    handler,
    (context, { emit, enter, fail }) => {
      const follower = Context.get(context, Follower);
      const send = (state: State) => {
        enter((latest) => {
          try {
            const message = handled(latest, state);
            if (message !== undefined) emit(message);
          } catch (error) {
            fail(Cause.die(error));
          }
        });
      };
      // The state at attachment, then each later one, held until `start`. The loop in `start` also
      // sends a state that one of its own sends causes. After `start`, the layer serializes delivery.
      const initial = follower.current();
      const queue: Array<State> = initial === undefined ? [] : [initial];
      let ready = false;
      const close = follower.listen((state) => {
        if (ready) send(state);
        else queue.push(state);
      });
      return {
        start: () => {
          for (const state of queue) send(state);
          queue.length = 0;
          ready = true;
        },
        close,
      };
    }
  );

const SetColorScheme = Command.make(
  "FuseColorSchemeSet",
  { args: { value: Schema.Literals(COLOR_SCHEMES) } },
  ({ value }) =>
    Effect.gen(function* () {
      const follower = yield* Follower;
      follower.set(value);
      return Component.noop;
    })
);

/**
 * A command that sets the color-scheme preference: the runtime stores it when storage accepts the
 * write, and the root changes to match unless a scheme is forced. Run it from `update` with
 * `$.run`. It sends no message of its own; the new state reaches every reader through `onChange`.
 * Without `layer` it does nothing.
 *
 * @param value - The preference to store.
 * @returns The command.
 */
export const set = (value: ColorScheme) => SetColorScheme.make({ value });
