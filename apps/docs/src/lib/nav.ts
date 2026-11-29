import { COMPONENT_OUTLINES } from "../generated/component-outlines";
import { API_SECTION_ID, apiPartAnchor, TOKENS_SECTION_ID } from "./anchors";
import type { ComponentOutline, TocItem } from "./docs-model";
import type { NavGroup, NavItem } from "./nav-groups";
import { navGroups, navItems } from "./nav-groups";
import { COMPONENTS_PREFIX } from "./pages";

/** Flat alphabetical list of every published component page, charts included. */
export const COMPONENT_NAV: readonly NavItem[] = navItems(COMPONENT_OUTLINES, () => true);

/** The complete five-group SideNav inventory, as `navGroups` builds it from the generated outlines. */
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

export function tocForPath(pathname: string): readonly TocItem[] {
  const component = componentForPath(pathname);
  return component === undefined ? [] : tocForComponent(component);
}
