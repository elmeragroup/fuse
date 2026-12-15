import { colorSchemeManifestsEqual, parseColorScheme } from "./color-scheme";
import type { ColorSchemeBootstrapManifest } from "./color-scheme";
import type { ColorSchemePlatform } from "./color-scheme-platform";
import type { ColorScheme, ResolvedColorScheme } from "./color-scheme-types";

/** The bootstrap manifest plus the two runtime-only options, under the manifest's field names. */
export type ColorSchemeRuntimeConfig = ColorSchemeBootstrapManifest & {
  /** Whether the runtime suppresses CSS transitions for every root write it makes. */
  disableTransitionOnChange: boolean;
  /** The CSP nonce for the transition-suppression style. */
  nonce: string | undefined;
};

/**
 * What a reader of the color scheme sees. The runtime replaces the whole object on each change, so
 * its identity is stable between changes, and `setColorScheme` keeps one identity for the runtime's
 * life.
 */
export type ColorSchemeSnapshot = {
  /** The preference: what the user chose, or the configured default. */
  colorScheme: ColorScheme;
  /** The scheme the root shows, or `undefined` until the runtime has read the platform. */
  resolvedColorScheme: ResolvedColorScheme | undefined;
  /**
   * Sets the preference and stores it when storage accepts the write. The root changes to match
   * unless a scheme is forced. When storage refuses the write, a later `connect` of the same
   * runtime keeps the preference, unless storage holds a different value by then.
   */
  setColorScheme: (value: ColorScheme) => void;
};

/**
 * The document's color-scheme state machine. It runs hydration, the platform subscriptions, the
 * force stack and every `data-theme` write. Callers only configure, connect and force. It names no
 * renderer: each renderer binds it to its own lifecycle.
 *
 * Changes notify in one of two ways. A change from `setColorScheme`, `connect` or the platform
 * notifies at once. A change from `configure` or `force` notifies after a microtask, and such calls
 * in one task share one notification, so a renderer may call them while it commits, when a
 * synchronous re-render is not allowed. Either way the snapshot is already new when the call
 * returns.
 */
export type ColorSchemeRuntime = {
  /** Registers a listener for snapshot changes and returns its unsubscribe. */
  subscribe: (listener: () => void) => () => void;
  /** The current snapshot. Makes no platform call and allocates nothing. */
  getSnapshot: () => ColorSchemeSnapshot;
  /**
   * The hydration snapshot, which is what the server rendered. It is the initial config's default
   * with no resolution, whatever the platform stores or a later `configure` sets. A consumer can
   * hydrate after `connect`, such as inside a boundary that streamed in later from the same server
   * render, so this cannot be the live snapshot. It keeps one identity and makes no platform call.
   */
  getServerSnapshot: () => ColorSchemeSnapshot;
  /**
   * Commits a config. A renderer whose options can change calls it on every commit. A field-equal
   * config changes nothing observable but still corrects an externally overwritten root. A changed
   * config refreshes the snapshot at once and notifies after a microtask. While connected, it also
   * re-reads the preference or the media query it depends on.
   */
  configure: (config: ColorSchemeRuntimeConfig) => void;
  /**
   * Hydrates from the platform, subscribes to storage, subscribes to the media query when the
   * config enables system, registers the runtime with the platform and corrects the root. It takes
   * the stored preference only when storage holds another value than the runtime last read there.
   * A preference that `setColorScheme` set and storage refused therefore survives `connect`. A
   * write that another document made before `connect` or while disconnected replaces it when it
   * left a different value in storage. Returns an idempotent disconnect that only unsubscribes and
   * releases the registration. The hydrated state stays, so a sequence of connect, disconnect and
   * connect, as a development double mount runs, makes no extra write.
   */
  connect: () => () => void;
  /**
   * Applies a force at a nesting depth. The deepest force wins, and at equal depth the latest wins.
   * Runtime forces beat `forcedColorScheme`, which beats the preference. It is safe to call before
   * the first `configure`. Returns an idempotent release.
   */
  force: (value: ColorScheme, depth: number) => () => void;
};

type ForceEntry = { readonly value: ColorScheme; readonly depth: number };

type Subscriptions = {
  readonly storage: () => void;
  readonly media: () => void;
  /** Releases this runtime's place in the root's count of connected runtimes. */
  readonly registration: () => void;
};

/**
 * Before `connect`, the preference is the configured default unless `setColorScheme` made it
 * explicit, and the runtime reads `prefersDark` lazily for a forced `"system"`. An explicit
 * preference may write the root before `connect` and survives a changed default. It survives
 * `connect` unless storage holds another value than the runtime last read; see
 * `hydratePreference`. Each `connect` starts a fresh hydrated lifecycle whose `subscriptions` are
 * `undefined` once disconnected. Its disconnect acts only while that object is still current.
 */
type Lifecycle =
  | {
      readonly _tag: "unhydrated";
      readonly preferenceSource: "default" | "explicit";
      readonly prefersDark: boolean | undefined;
    }
  | { readonly _tag: "hydrated"; prefersDark: boolean; subscriptions: Subscriptions | undefined };

type HydratedLifecycle = Extract<Lifecycle, { _tag: "hydrated" }>;

type Phase = "event" | "commit";

function noop(): void {
  // There is no subscription to release.
}

function configsEqual(left: ColorSchemeRuntimeConfig, right: ColorSchemeRuntimeConfig): boolean {
  return (
    colorSchemeManifestsEqual(left, right) &&
    left.disableTransitionOnChange === right.disableTransitionOnChange &&
    left.nonce === right.nonce
  );
}

/**
 * Creates the runtime. Construction makes no platform call, so it is safe during a server render
 * and in a renderer's render that may run twice or be discarded.
 *
 * @param initialConfig - The config to use until the first `configure`, so an early `force` already
 *   writes with the right `forcedColorScheme` and nonce.
 * @param platform - The port the runtime reads and writes through.
 * @returns The runtime.
 */
export function createColorSchemeRuntime(
  initialConfig: ColorSchemeRuntimeConfig,
  platform: ColorSchemePlatform
): ColorSchemeRuntime {
  let config = initialConfig;
  let preference: ColorScheme = initialConfig.defaultColorScheme;
  let lifecycle: Lifecycle = { _tag: "unhydrated", preferenceSource: "default", prefersDark: undefined };
  // The raw value the runtime last read or was told of under the storage key, or `undefined` before
  // the first read. Connect compares it with what storage holds then, and only a different value
  // replaces the preference.
  let lastStored: string | null | undefined;
  const forces: ForceEntry[] = [];
  const listeners = new Set<() => void>();
  let notifyScheduled = false;

  const setColorScheme = (value: ColorScheme) => {
    preference = parseColorScheme(value, config.defaultColorScheme);
    if (lifecycle._tag === "unhydrated") {
      lifecycle = { ...lifecycle, preferenceSource: "explicit" };
    }
    platform.storage.write(config.storageKey, preference);
    lastStored = platform.storage.read(config.storageKey);
    reconcile();
    publish("event");
  };

  let snapshot: ColorSchemeSnapshot = {
    colorScheme: preference,
    resolvedColorScheme: undefined,
    setColorScheme,
  };
  const serverSnapshot = snapshot;

  function activeForce(): ColorScheme | undefined {
    let winner: ForceEntry | undefined;
    for (const entry of forces) {
      if (winner === undefined || entry.depth >= winner.depth) {
        winner = entry;
      }
    }
    return winner?.value ?? config.forcedColorScheme;
  }

  function resolve(): ResolvedColorScheme {
    const source = activeForce() ?? preference;
    if (source === "light" || source === "dark") {
      return source;
    }
    if (!config.enableSystem) {
      return "light";
    }
    return prefersDark() ? "dark" : "light";
  }

  function prefersDark(): boolean {
    if (lifecycle._tag === "hydrated") {
      return lifecycle.prefersDark;
    }
    // Only a forced "system" before connect reaches here; connect always reads.
    if (lifecycle.prefersDark !== undefined) {
      return lifecycle.prefersDark;
    }
    const matches = platform.media.matches();
    lifecycle = { ...lifecycle, prefersDark: matches };
    return matches;
  }

  // The one write path. It writes only if a write is allowed and the root differs. Before connect an
  // unforced resolution from the default must not overwrite the bootstrap.
  function reconcile(): void {
    const writable =
      lifecycle._tag === "hydrated" ||
      lifecycle.preferenceSource === "explicit" ||
      activeForce() !== undefined;
    if (!writable) {
      return;
    }
    const next = resolve();
    if (platform.root.read() === next) {
      return;
    }
    platform.root.write(next, config.disableTransitionOnChange ? { nonce: config.nonce } : undefined);
  }

  function notify(): void {
    for (const listener of listeners) {
      listener();
    }
  }

  // Refreshes the snapshot synchronously. Event-phase changes notify at once. Commit-phase changes
  // come from `configure` and `force`, which a renderer may call while it commits, when a
  // synchronous re-render is not allowed, so they share one microtask.
  function publish(phase: Phase): void {
    const resolvedColorScheme = lifecycle._tag === "hydrated" ? resolve() : undefined;
    if (snapshot.colorScheme === preference && snapshot.resolvedColorScheme === resolvedColorScheme) {
      return;
    }
    snapshot = { colorScheme: preference, resolvedColorScheme, setColorScheme };
    if (phase === "event") {
      notify();
      return;
    }
    if (notifyScheduled) {
      return;
    }
    notifyScheduled = true;
    queueMicrotask(() => {
      notifyScheduled = false;
      notify();
    });
  }

  function adoptStored(stored: string | null): void {
    lastStored = stored;
    preference = parseColorScheme(stored, config.defaultColorScheme);
  }

  function readPreference(): void {
    adoptStored(platform.storage.read(config.storageKey));
  }

  // Takes the stored preference only when storage holds another value than the runtime last read.
  // Storage that refused a `setColorScheme` write still holds what it held, so that preference
  // stays. A write another document made while this runtime was not subscribed wins when it left
  // another value, as its storage event would have. Writes that put the earlier value back go
  // unseen.
  function hydratePreference(): void {
    const stored = platform.storage.read(config.storageKey);
    if (stored !== lastStored) {
      adoptStored(stored);
    }
  }

  function subscribeStorage(): () => void {
    return platform.storage.subscribe(config.storageKey, (newValue) => {
      adoptStored(newValue);
      reconcile();
      publish("event");
    });
  }

  function subscribeMedia(hydrated: HydratedLifecycle): () => void {
    if (!config.enableSystem) {
      return noop;
    }
    return platform.media.subscribe(() => {
      hydrated.prefersDark = platform.media.matches();
      reconcile();
      publish("event");
    });
  }

  function unsubscribe(hydrated: HydratedLifecycle): void {
    hydrated.subscriptions?.storage();
    hydrated.subscriptions?.media();
    hydrated.subscriptions?.registration();
    hydrated.subscriptions = undefined;
  }

  // Connected or not, a hydrated runtime rereads what a changed config makes stale.
  function rehydrate(
    hydrated: HydratedLifecycle,
    previous: ColorSchemeRuntimeConfig,
    next: ColorSchemeRuntimeConfig
  ): void {
    if (previous.storageKey !== next.storageKey || previous.defaultColorScheme !== next.defaultColorScheme) {
      readPreference();
    }
    if (next.enableSystem && !previous.enableSystem) {
      hydrated.prefersDark = platform.media.matches();
    }
  }

  // Moves only the subscriptions whose config input changed.
  function resubscribe(
    hydrated: HydratedLifecycle,
    previous: ColorSchemeRuntimeConfig,
    next: ColorSchemeRuntimeConfig
  ): void {
    const current = hydrated.subscriptions;
    if (current === undefined) {
      return;
    }
    let { storage, media } = current;
    if (previous.storageKey !== next.storageKey) {
      storage();
      storage = subscribeStorage();
    }
    if (previous.enableSystem !== next.enableSystem) {
      media();
      media = subscribeMedia(hydrated);
    }
    hydrated.subscriptions = { ...current, storage, media };
  }

  function applyConfig(next: ColorSchemeRuntimeConfig): void {
    const previous = config;
    config = next;
    if (lifecycle._tag === "unhydrated") {
      if (lifecycle.preferenceSource === "default") {
        preference = next.defaultColorScheme;
      }
      if (previous.storageKey !== next.storageKey) {
        // The last read was of another key, so connect reads the new one.
        lastStored = undefined;
      }
      return;
    }
    rehydrate(lifecycle, previous, next);
    resubscribe(lifecycle, previous, next);
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot() {
      return snapshot;
    },
    getServerSnapshot() {
      return serverSnapshot;
    },
    configure(next) {
      if (!configsEqual(config, next)) {
        applyConfig(next);
      }
      reconcile();
      publish("commit");
    },
    connect() {
      if (lifecycle._tag === "hydrated") {
        unsubscribe(lifecycle);
      }
      const hydrated: HydratedLifecycle = {
        _tag: "hydrated",
        prefersDark: platform.media.matches(),
        subscriptions: undefined,
      };
      hydratePreference();
      lifecycle = hydrated;
      hydrated.subscriptions = {
        storage: subscribeStorage(),
        media: subscribeMedia(hydrated),
        registration: platform.root.registerRuntime(),
      };
      reconcile();
      publish("event");
      return () => {
        if (lifecycle === hydrated) {
          unsubscribe(hydrated);
        }
      };
    },
    force(value, depth) {
      const entry: ForceEntry = { value, depth };
      forces.push(entry);
      reconcile();
      publish("commit");
      return () => {
        const index = forces.indexOf(entry);
        if (index < 0) {
          return;
        }
        forces.splice(index, 1);
        reconcile();
        publish("commit");
      };
    },
  };
}
