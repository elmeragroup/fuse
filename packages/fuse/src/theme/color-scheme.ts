import type { ScriptHTMLAttributes } from "react";

import type { ColorSchemeOptions } from "@elmeragroup/fuse-core/theme/color-scheme";
import type { ColorSchemeSnapshot } from "@elmeragroup/fuse-core/theme/color-scheme-runtime";

// The axis lives in core's color-scheme-types so theme composition and CSS generation can read it
// without depending on this React-facing bootstrap module, and the bootstrap's options, defaults
// and manifest live in core's color-scheme, which every renderer shares.
export type { ColorScheme, ResolvedColorScheme } from "@elmeragroup/fuse-core/theme/color-scheme-types";
export {
  COLOR_SCHEME_BOOTSTRAP_MANIFEST_KEY,
  COLOR_SCHEME_BOOTSTRAP_SOURCE_DESCRIPTION,
  COLOR_SCHEME_BOOTSTRAP_SOURCE_DUPLICATE,
  COLOR_SCHEME_BOOTSTRAP_SOURCE_KEY,
  COLOR_SCHEME_BOOTSTRAP_SOURCE_PROVIDER,
  colorSchemeManifestsEqual,
  DEFAULT_COLOR_SCHEME,
  DEFAULT_COLOR_SCHEME_STORAGE_KEY,
  DEFAULT_ENABLE_SYSTEM,
  parseColorScheme,
  readColorSchemeBootstrapManifest,
  resolveColorSchemeOptions,
  serializeScriptData,
} from "@elmeragroup/fuse-core/theme/color-scheme";
export type {
  ColorSchemeBootstrapManifest,
  ColorSchemeOptions,
} from "@elmeragroup/fuse-core/theme/color-scheme";

/**
 * Props for the color scheme `script` element, a native `script`'s props without `type`, `src`,
 * `children` and `dangerouslySetInnerHTML`. The script drops those four, because it is an inline
 * classic script with its own source.
 */
export type ColorSchemeScriptElementProps = Omit<
  ScriptHTMLAttributes<HTMLScriptElement>,
  "type" | "src" | "children" | "dangerouslySetInnerHTML"
> & {
  /**
   * Cloudflare Rocket Loader's opt-out attribute. Pass `"false"` when the host serves through
   * Rocket Loader, which otherwise defers the script past first paint.
   */
  "data-cfasync"?: string;
};

/** Props for `ColorSchemeScript`, the color scheme options and the `script` element's attributes. */
export type ColorSchemeScriptProps = ColorSchemeOptions & {
  /** The CSP nonce of the `script` element. It wins over `scriptProps.nonce`. */
  nonce?: string;
  /** Extra attributes for the `script` element. */
  scriptProps?: ColorSchemeScriptElementProps;
};

// The runtime's snapshot, which core declares for every renderer.
/**
 * What `useColorScheme` returns: the user's preference, the color scheme the document shows and
 * the function that sets a new preference.
 */
export type UseColorSchemeResult = ColorSchemeSnapshot;
