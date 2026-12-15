import { COMPONENT_OUTLINES } from "../generated/component-outlines";
import { GUIDANCE_OUTLINES, PATTERNS_INDEX_TOC } from "../generated/guidance-outlines";
import { API_SECTION_ID, apiPartAnchor, TOKENS_SECTION_ID } from "./anchors";
import type { ComponentOutline, TocItem } from "./docs-model";
import type { GuidanceOutline, GuidelinesOutline } from "./guidance";
import type { NavGroup, NavItem } from "./nav-groups";
import { navGroups, navItems } from "./nav-groups";
import { PATTERNS_HREF } from "./page-routes";
import { COMPONENTS_PREFIX, componentHref } from "./pages";

/** Flat alphabetical list of every published component page, charts included. */
export const COMPONENT_NAV: readonly NavItem[] = navItems(COMPONENT_OUTLINES, () => true);

/** The complete seven-group SideNav inventory, as `navGroups` builds it from the generated outlines. */
export const NAV_GROUPS: readonly NavGroup[] = navGroups(COMPONENT_OUTLINES, GUIDANCE_OUTLINES);

/**
 * The guidance page a pathname serves, or `undefined` off the guidance pages.
 *
 * @param pathname - The route on screen.
 * @returns The page's outline.
 */
export function guidanceAt(pathname: string): GuidanceOutline | undefined {
  return GUIDANCE_OUTLINES.find((page) => page.href === pathname);
}

/**
 * The Guidelines page of a component, or `undefined` when the component has none.
 *
 * @param slug - The component page's slug.
 * @returns The Guidelines page's outline.
 */
export function guidelinesFor(slug: string): GuidelinesOutline | undefined {
  return GUIDANCE_OUTLINES.find(
    (page): page is GuidelinesOutline => page.kind === "guidelines" && page.component === slug
  );
}

/** The outline of the component page a pathname serves, or `undefined` off the component pages. */
export function componentForPath(pathname: string): ComponentOutline | undefined {
  if (!pathname.startsWith(COMPONENTS_PREFIX)) {
    return undefined;
  }
  const slug = pathname.slice(COMPONENTS_PREFIX.length);
  return COMPONENT_OUTLINES.find((component) => component.slug === slug);
}

/**
 * The on-page TOC of a component page: its prose headings and demos in page order, with the
 * examples nested under Examples, then the API reference with its parts nested, then the tokens.
 */
function tocForComponent(component: ComponentOutline): readonly TocItem[] {
  return [
    ...component.sections,
    {
      id: API_SECTION_ID,
      title: "API reference",
      children: component.partNames.map((name) => ({ id: apiPartAnchor(name), title: name })),
    },
    ...(component.hasTokens ? [{ id: TOKENS_SECTION_ID, title: "Tokens consumed" }] : []),
  ];
}

/** The on-page TOC of a route: a component page's, the Patterns index's, a guidance page's sections, or none. */
export function tocForPath(pathname: string): readonly TocItem[] {
  const component = componentForPath(pathname);
  if (component !== undefined) return tocForComponent(component);
  if (pathname === PATTERNS_HREF) return PATTERNS_INDEX_TOC;
  return guidanceAt(pathname)?.sections ?? [];
}

/**
 * Whether a SideNav item stands for the route on screen: its own page, or, for a component with a
 * Guidelines page, that page too, so both views highlight the one entry.
 */
export function navItemMatches(item: NavItem, pathname: string): boolean {
  if (pathname === item.href) return true;
  const page = guidanceAt(pathname);
  return page?.kind === "guidelines" && componentHref(page.component) === item.href;
}
