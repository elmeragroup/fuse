import type { ColorScheme, ResolvedColorScheme } from "./color-scheme-types";

/** How a root write treats CSS transitions. `undefined` lets them run. */
export type ColorSchemeTransition = { readonly nonce: string | undefined } | undefined;

/**
 * What the color-scheme runtime needs from a document: the root `data-theme` attribute, one storage
 * area and the `(prefers-color-scheme: dark)` query. These are the same three channels the
 * pre-hydration bootstrap uses. The root also counts the runtimes connected to it, because one
 * runtime per document is the supported setup.
 *
 * An adapter must meet these rules, which the runtime relies on:
 * - No member throws. An unreachable platform looks empty: `read` returns `null`, `matches` returns
 *   `false` and `subscribe` returns a no-op. The runtime therefore has no try/catch.
 * - `root.write` has taken effect when it returns.
 * - `storage.subscribe` never reports this document's own `write`.
 * - Constructing an adapter reads no globals, so a server render does nothing.
 *
 * The type names no renderer and no DOM type, so the runtime has no platform dependency and type-checks
 * without the DOM. The browser adapter is `createBrowserColorSchemePlatform` in
 * `dom/color-scheme-browser-platform.ts`.
 */
export type ColorSchemePlatform = {
  /** The document root's `data-theme` attribute. */
  readonly root: {
    /** The raw attribute, or `null` when it is absent or the root is unreachable. */
    read(): string | null;
    /** Sets the attribute synchronously. With a transition, CSS transitions cannot animate it. */
    write(value: ResolvedColorScheme, transition: ColorSchemeTransition): void;
    /**
     * Records that a runtime connected to this root. The runtime calls it from `connect` and calls
     * the returned release, which is idempotent, when it disconnects. An adapter that reports
     * nothing about several runtimes returns a no-op.
     */
    registerRuntime(): () => void;
  };
  /** The persistent storage area that holds the preference, which is local storage in a browser. */
  readonly storage: {
    /** The stored string, or `null` when it is absent, blocked or unreadable. */
    read(key: string): string | null;
    /** Writes the preference, best effort. It swallows a quota or security failure. */
    write(key: string, value: ColorScheme): void;
    /**
     * Calls `onChange(newValue)` when another document changes `key` in this same area, and
     * with `null` for a whole-area clear. Returns an idempotent unsubscribe.
     */
    subscribe(key: string, onChange: (newValue: string | null) => void): () => void;
  };
  /** The `(prefers-color-scheme: dark)` media query. */
  readonly media: {
    /** Whether the query matches, or `false` when the platform cannot evaluate it. */
    matches(): boolean;
    /** Calls `onChange` when the match may have flipped. Returns an idempotent unsubscribe. */
    subscribe(onChange: () => void): () => void;
  };
};
