import type { ScriptHTMLAttributes } from "react";

import type { ColorSchemeOptions } from "@elmeragroup/fuse-core/theme/color-scheme";
import type { ColorScheme, ResolvedColorScheme } from "@elmeragroup/fuse-core/theme/color-scheme-types";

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

export type ColorSchemeScriptElementProps = Omit<
  ScriptHTMLAttributes<HTMLScriptElement>,
  "type" | "src" | "children" | "dangerouslySetInnerHTML"
> & {
  "data-cfasync"?: string;
};

export type ColorSchemeScriptProps = ColorSchemeOptions & {
  nonce?: string;
  scriptProps?: ColorSchemeScriptElementProps;
};

export type UseColorSchemeResult = {
  colorScheme: ColorScheme;
  resolvedColorScheme: ResolvedColorScheme | undefined;
  setColorScheme: (value: ColorScheme) => void;
};
