import { LEGAL_THEMES, themeAxisAttributes, themeSlug } from "@elmeragroup/fuse/theme-catalog";
import type { ThemeSlug } from "@elmeragroup/fuse/theme-catalog";

/**
 * A document density. The theme catalog carries no density list, and React Fuse's
 * `documentAttributes` sits behind the React barrel, so the two values are restated here.
 */
export type Density = "dense" | "comfortable";

/** Both densities, in the order the page lists them. */
export const DENSITIES: ReadonlyArray<Density> = ["dense", "comfortable"];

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
 * The attributes a Fuse host stamps on `<html>` for a theme and a density, as React Fuse's
 * `documentAttributes` returns them: the `data-theme-*` axes, then `data-density`.
 *
 * @param slug - A legal theme's slug.
 * @param density - The document density.
 * @returns The attributes, or `undefined` for a slug no legal theme has.
 */
export const documentAttributesOf = (
  slug: string,
  density: Density
): Readonly<Record<string, string>> | undefined => {
  const theme = LEGAL_THEMES.find((candidate) => themeSlug(candidate) === slug);
  return theme === undefined ? undefined : { ...themeAxisAttributes(theme), "data-density": density };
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
