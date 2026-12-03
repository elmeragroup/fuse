import { COMPONENT_OUTLINES } from "../generated/component-outlines";
import { API_SECTION_ID, apiPartAnchor, TOKENS_SECTION_ID } from "./anchors";
import type { ComponentOutline, TocItem } from "./docs-model";
import type { NavGroup, NavItem } from "./nav-groups";
import { navGroups, navItems } from "./nav-groups";
import { COMPONENTS_PREFIX, componentHref } from "./pages";
import { patternToc } from "./pattern-pages";
import { usagePageAt } from "./usage-pages";

/** Flat alphabetical list of every published component page, charts included. */
export const COMPONENT_NAV: readonly NavItem[] = navItems(COMPONENT_OUTLINES, () => true);

/** The complete six-group SideNav inventory, as `navGroups` builds it from the generated outlines. */
export const NAV_GROUPS: readonly NavGroup[] = navGroups(COMPONENT_OUTLINES);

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

/** The on-page TOC of a route: a component page's, a Usage page's sections, a pattern page's, or none. */
export function tocForPath(pathname: string): readonly TocItem[] {
  const component = componentForPath(pathname);
  if (component !== undefined) return tocForComponent(component);
  return usagePageAt(pathname)?.sections ?? patternToc(pathname);
}

/**
 * Whether a SideNav item stands for the route on screen: its own page, or, for a component with a
 * Usage tab, that tab too, so both tabs highlight the one entry.
 */
export function navItemMatches(item: NavItem, pathname: string): boolean {
  if (pathname === item.href) return true;
  const usage = usagePageAt(pathname);
  return usage !== undefined && componentHref(usage.slug) === item.href;
}
