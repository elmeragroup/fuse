// The color scheme bootstrap every renderer shares: the options, their defaults, the manifest the
// first-paint script leaves on `globalThis`, and the serialization the script source uses. The
// renderers' script elements and hooks build on it.
import { COLOR_SCHEMES } from "./color-scheme-types";
import type { ColorScheme } from "./color-scheme-types";

export const COLOR_SCHEME_BOOTSTRAP_MANIFEST_KEY = "__ELMERA_COLOR_SCHEME_BOOTSTRAP__";
export const COLOR_SCHEME_BOOTSTRAP_SOURCE_DESCRIPTION = "elmera.colorScheme.bootstrapSource";
export const COLOR_SCHEME_BOOTSTRAP_SOURCE_KEY = Symbol.for(COLOR_SCHEME_BOOTSTRAP_SOURCE_DESCRIPTION);
export const COLOR_SCHEME_BOOTSTRAP_SOURCE_PROVIDER = "provider";
export const COLOR_SCHEME_BOOTSTRAP_SOURCE_DUPLICATE = "duplicate";

export type ColorSchemeBootstrapManifest = {
  storageKey: string;
  defaultColorScheme: ColorScheme;
  enableSystem: boolean;
  forcedColorScheme: ColorScheme | undefined;
};

declare global {
  var __ELMERA_COLOR_SCHEME_BOOTSTRAP__: ColorSchemeBootstrapManifest | undefined;
}

/**
 * The color scheme options of one document. The first-paint script and the runtime that follows
 * the color scheme after it each take them. Pass both the same values, so the runtime keeps the
 * scheme the script wrote.
 */
export type ColorSchemeOptions = {
  /**
   * The local storage key that holds the user's preference. Defaults to `"elmera-color-scheme"`.
   */
  storageKey?: string;
  /**
   * The preference to use while storage holds none, cannot be read or holds a value that is not a
   * `ColorScheme`. Defaults to `"system"`. A `defaultColorScheme` that is not a `ColorScheme`
   * also becomes `"system"`.
   */
  defaultColorScheme?: ColorScheme;
  /**
   * Whether `"system"` follows the `(prefers-color-scheme: dark)` media query. Defaults to `true`.
   * When `false`, `"system"` resolves to light, as a preference and as a forced value.
   */
  enableSystem?: boolean;
  /**
   * A color scheme the document shows whatever the user's preference is. The first-paint script
   * then skips the stored preference. A value that is not a `ColorScheme` forces nothing.
   */
  forcedColorScheme?: ColorScheme;
};

export const DEFAULT_COLOR_SCHEME_STORAGE_KEY = "elmera-color-scheme";
export const DEFAULT_COLOR_SCHEME: ColorScheme = "system";
export const DEFAULT_ENABLE_SYSTEM = true;

function closedColorScheme(value: string | null | undefined): ColorScheme | undefined {
  return COLOR_SCHEMES.find((scheme) => scheme === value);
}

export function resolveColorSchemeOptions({
  storageKey = DEFAULT_COLOR_SCHEME_STORAGE_KEY,
  defaultColorScheme = DEFAULT_COLOR_SCHEME,
  enableSystem = DEFAULT_ENABLE_SYSTEM,
  forcedColorScheme,
}: ColorSchemeOptions = {}): ColorSchemeBootstrapManifest {
  return {
    storageKey,
    defaultColorScheme: closedColorScheme(defaultColorScheme) ?? DEFAULT_COLOR_SCHEME,
    enableSystem,
    forcedColorScheme: closedColorScheme(forcedColorScheme),
  };
}

export function colorSchemeManifestsEqual(
  left: ColorSchemeBootstrapManifest,
  right: ColorSchemeBootstrapManifest
): boolean {
  return (
    left.storageKey === right.storageKey &&
    left.defaultColorScheme === right.defaultColorScheme &&
    left.enableSystem === right.enableSystem &&
    left.forcedColorScheme === right.forcedColorScheme
  );
}

export function readColorSchemeBootstrapManifest(): ColorSchemeBootstrapManifest | undefined {
  try {
    return globalThis[COLOR_SCHEME_BOOTSTRAP_MANIFEST_KEY];
  } catch {
    return undefined;
  }
}

export function serializeScriptData(value: string | boolean): string {
  return JSON.stringify(value)
    .replaceAll("<", "\\u003c")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}

export function parseColorScheme(value: string | null | undefined, fallback: ColorScheme): ColorScheme {
  return closedColorScheme(value) ?? fallback;
}
