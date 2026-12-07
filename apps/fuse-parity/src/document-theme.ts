import { documentAttributes, LEGAL_THEMES, parseThemeSlug, themeSlug } from "@elmeragroup/fuse-effect/theme";
import type { Density, ThemeSlug } from "@elmeragroup/fuse-effect/theme";

export { DENSITIES } from "@elmeragroup/fuse-effect/theme";
export type { Density } from "@elmeragroup/fuse-effect/theme";

/**
 * The theme and density the page starts with. `vite.config.ts` stamps their attributes on
 * `<html>` in the served and built `index.html`, and `main.ts` mounts the page with them.
 */
export const PAGE_DEFAULTS = {
  theme: "neutral-fkas-private",
  density: "dense",
} as const satisfies { readonly theme: string; readonly density: Density };

/** Every legal theme's slug, in the catalog's order. */
export const THEME_SLUGS: ReadonlyArray<ThemeSlug> = LEGAL_THEMES.map(themeSlug);

/**
 * The attributes a Fuse host stamps on `<html>` for a theme slug and a density, from
 * `documentAttributes`.
 *
 * @param slug - A theme's slug, from a picker.
 * @param density - The document density.
 * @returns The attributes, or `undefined` for a slug no legal theme has.
 */
export const documentAttributesOf = (
  slug: string,
  density: Density
): Readonly<Record<string, string>> | undefined => {
  const theme = parseThemeSlug(slug);
  return theme === null ? undefined : documentAttributes({ theme, density });
};

/**
 * Writes the attributes onto an element, normally `document.documentElement`.
 *
 * @param element - The element to stamp.
 * @param attributes - The attributes `documentAttributesOf` returned.
 */
export const stampAttributes = (element: Element, attributes: Readonly<Record<string, string>>): void => {
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
};
