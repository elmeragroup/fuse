/**
 * The numbers the `/landing` page states about the library, read from the library so the page
 * cannot drift from it. Theme, brand and segment counts come from `@elmeragroup/fuse/theme` at
 * render time; this module covers the facts no public entry exports: the supported locales, from
 * core's `SUPPORTED_LOCALES` tuple, the density metrics, and a slug/title/lede index of the
 * component pages, so the landing's client code never imports the full component-page manifest.
 */

import { SUPPORTED_LOCALES } from "@elmeragroup/fuse-core/intl/supported-locale";
import type { ResolvedThemeCatalog } from "@elmeragroup/fuse/theme-catalog";

import type { ComponentPageEntry } from "../../src/lib/docs-model.ts";

/**
 * The facts the landing page states.
 *
 * @param catalog - The resolved theme catalog, for the density metrics.
 * @param components - Every component page the site serves, in route order; the landing names
 *   them by slug, title and lede for its count, its nav showcase and its part labels.
 * @returns The supported locales, in `SUPPORTED_LOCALES` order, the density metrics and the page index.
 */
export function landingFacts(
  catalog: Pick<ResolvedThemeCatalog, "density">,
  components: readonly Pick<ComponentPageEntry, "slug" | "title" | "lede">[]
) {
  return {
    locales: SUPPORTED_LOCALES,
    metrics: catalog.density.map((metric) => ({ name: metric.name, px: metric.px })),
    components: components.map(({ slug, title, lede }) => ({ slug, title, lede })),
  };
}

/**
 * Renders the generated module.
 *
 * @param catalog - The resolved theme catalog, for the density metrics.
 * @param components - Every component page the site serves, in route order; the landing names
 *   them by slug, title and lede for its count, its nav showcase and its part labels.
 * @returns The module source, without the generated banner.
 */
export function renderLandingFacts(
  catalog: Pick<ResolvedThemeCatalog, "density">,
  components: readonly Pick<ComponentPageEntry, "slug" | "title" | "lede">[]
): string {
  return `/** Library facts the landing page states, read from the library by the generate pass. */
export const LANDING_FACTS = ${JSON.stringify(landingFacts(catalog, components), null, 2)} as const;
`;
}
