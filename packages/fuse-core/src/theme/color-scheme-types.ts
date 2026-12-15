/**
 * A color scheme preference. `"light"` and `"dark"` name a scheme outright. `"system"` follows the
 * system setting while `enableSystem` is on; see `ColorSchemeOptions`.
 */
export type ColorScheme = "light" | "dark" | "system";

/** The color schemes, in host-facing order. */
export const COLOR_SCHEMES = ["light", "dark", "system"] as const satisfies readonly ColorScheme[];

/** A color scheme after `"system"` has been resolved against the media query. */
export type ResolvedColorScheme = "light" | "dark";
