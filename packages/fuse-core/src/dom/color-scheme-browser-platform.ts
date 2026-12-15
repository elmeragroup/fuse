import type { ColorSchemePlatform } from "../theme/color-scheme-platform";
import { isThemeDevelopment } from "../theme/validate-theme";
import { disableColorSchemeTransitions } from "./disable-transition";
import type { TransitionHost } from "./disable-transition";

const SCHEME_QUERY = "(prefers-color-scheme: dark)";

/** The `MediaQueryList` members the adapter uses. Safari before 14 has only the legacy pair. */
type ColorSchemeMediaQuery = {
  /** Whether the query matches. */
  readonly matches: boolean;
  /** Adds a modern change listener. */
  addEventListener?(type: "change", listener: () => void): void;
  /** Removes a modern change listener. */
  removeEventListener?(type: "change", listener: () => void): void;
  /** Adds a legacy change listener. */
  addListener?(listener: () => void): void;
  /** Removes a legacy change listener. */
  removeListener?(listener: () => void): void;
};

/** The `StorageEvent` fields the adapter reads. */
type ColorSchemeStorageEvent = {
  /** The changed key, or `null` for a whole-area clear. */
  readonly key: string | null;
  /** The new value, or `null` for a removal or clear. */
  readonly newValue: string | null;
  /** The area that changed, compared by identity with `localStorage`. */
  readonly storageArea: unknown;
};

/** The document members the adapter reads and writes. The transition members come from `TransitionHost`. */
type ColorSchemeHostDocument = {
  /** The root whose `data-theme` the adapter reads and writes. */
  readonly documentElement: Pick<Element, "getAttribute" | "setAttribute">;
};

/**
 * The window members the browser adapter uses: the transition host plus the storage and media
 * members. `globalThis` satisfies it structurally. The in-memory test host implements it to model
 * modern, legacy, missing and throwing platforms. The storage and media members are optional
 * because a server, a webview or a sandbox may lack them, and the `localStorage` getter itself may
 * throw.
 */
export type ColorSchemeHost = TransitionHost & {
  /** The document whose root carries `data-theme`. */
  readonly document?: ColorSchemeHostDocument;
  /** The preference's storage area. */
  readonly localStorage?: Pick<Storage, "getItem" | "setItem">;
  /** Evaluates the scheme query. */
  readonly matchMedia?: (query: string) => ColorSchemeMediaQuery;
  /** Registers the cross-document `storage` listener. */
  addEventListener?(type: "storage", listener: (event: ColorSchemeStorageEvent) => void): void;
  /** Removes the cross-document `storage` listener. */
  removeEventListener?(type: "storage", listener: (event: ColorSchemeStorageEvent) => void): void;
};

function attempt<T>(operation: () => T, fallback: T): T {
  try {
    return operation();
  } catch {
    return fallback;
  }
}

function noop(): void {
  // There is no subscription to release.
}

function once(release: () => void): () => void {
  let released = false;
  return () => {
    if (released) return;
    released = true;
    attempt(release, undefined);
  };
}

const SEVERAL_RUNTIMES_MESSAGE =
  "Fuse found two color-scheme runtimes on this document. Each can overwrite the other's `data-theme`. " +
  "Use one top-level `ThemeProvider` in React or one `FuseColorScheme.layer()` in Effect UI.";

/**
 * The runtimes connected to each document, counted in development only. The count exists to warn
 * the consumer once in the document's life, so an entry stays after its last runtime disconnects.
 *
 * The count has a known gap. Each renderer's build inlines its own copy of this module, so a
 * published React root beside a published Effect layer, or two separately built copies of Fuse,
 * each count alone and do not warn. A marker on `document` or `window` would close the gap, and
 * would also be a contract between copies that every 1.x release had to keep, so there is none.
 */
const connectedRuntimes = new WeakMap<object, { connected: number; warned: boolean }>();

/**
 * Registers a runtime on the host's document and returns its release. The port never throws, so
 * each read of the environment runs inside `attempt`. `process` does not exist in a browser build
 * whose bundler leaves `process.env.NODE_ENV` alone, which counts as "not development", and a
 * `console.warn` that throws counts as "no warning". Nothing after the count goes up can throw, so
 * the caller always gets the release.
 */
function registerRuntime(host: ColorSchemeHost): () => void {
  if (!attempt(isThemeDevelopment, false)) return noop;
  const document = attempt(() => host.document, undefined);
  if (document === undefined) return noop;
  const entry = connectedRuntimes.get(document) ?? { connected: 0, warned: false };
  connectedRuntimes.set(document, entry);
  entry.connected += 1;
  if (entry.connected > 1 && !entry.warned) {
    entry.warned = true;
    attempt(() => {
      console.warn(SEVERAL_RUNTIMES_MESSAGE);
    }, undefined);
  }
  return once(() => {
    entry.connected -= 1;
  });
}

/**
 * Creates the port over a browser-shaped host. Apart from the inline bootstrap in
 * `color-scheme-script.ts`, it is the only color-scheme code that reads `window`, `document`,
 * `localStorage` and `matchMedia`. It handles every platform fault:
 * a blocked or full storage area, a missing or throwing `matchMedia`, a legacy `MediaQueryList`,
 * and `storage` events from another area. It reads globals at call time, so constructing it during
 * a server render does nothing. In development, `root.registerRuntime` warns once per document
 * when two runtimes are connected to it at the same time.
 *
 * @param host - The window to adapt.
 * @returns A total {@link ColorSchemePlatform}.
 */
export function createBrowserColorSchemePlatform(host: ColorSchemeHost = globalThis): ColorSchemePlatform {
  // Re-read per call: the getter can start or stop throwing, and the adapter is built lazily.
  const area = () => host.localStorage;
  return {
    root: {
      read: () => attempt(() => host.document?.documentElement.getAttribute("data-theme") ?? null, null),
      write(value, transition) {
        const restore =
          transition === undefined ? undefined : disableColorSchemeTransitions(host, transition.nonce);
        try {
          attempt(() => host.document?.documentElement.setAttribute("data-theme", value), undefined);
        } finally {
          restore?.();
        }
      },
      registerRuntime: () => registerRuntime(host),
    },
    storage: {
      read: (key) => attempt(() => area()?.getItem(key) ?? null, null),
      write(key, value) {
        attempt(() => area()?.setItem(key, value), undefined);
      },
      subscribe(key, onChange) {
        const listener = (event: ColorSchemeStorageEvent) => {
          if (event.key !== null && event.key !== key) return;
          // A `null` area or a sessionStorage event must not read as a preference change.
          if (!attempt(() => event.storageArea === area(), false)) return;
          onChange(event.newValue);
        };
        return attempt(() => {
          if (host.addEventListener === undefined) return noop;
          host.addEventListener("storage", listener);
          return once(() => host.removeEventListener?.("storage", listener));
        }, noop);
      },
    },
    media: {
      matches: () => attempt(() => host.matchMedia?.(SCHEME_QUERY).matches === true, false),
      subscribe(onChange) {
        return attempt(() => {
          const query = host.matchMedia?.(SCHEME_QUERY);
          if (query === undefined) return noop;
          if (query.addEventListener !== undefined) {
            query.addEventListener("change", onChange);
            return once(() => query.removeEventListener?.("change", onChange));
          }
          if (query.addListener !== undefined) {
            query.addListener(onChange);
            return once(() => query.removeListener?.(onChange));
          }
          return noop;
        }, noop);
      },
    },
  };
}
