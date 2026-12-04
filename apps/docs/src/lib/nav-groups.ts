/**
 * The SideNav's six groups, built from the component outlines they list.
 *
 * The site reads the outlines from `src/generated/component-outlines.ts` (`nav.ts`). The generation
 * pass writes that file, so it builds the same groups from the outlines it holds in memory, for the
 * overview's markdown twin. This module imports nothing generated, so both can call it.
 */

import type { ComponentOutline } from "./docs-model";
import { componentHref, staticPagesIn } from "./pages";

export type NavItem = {
  href: string;
  label: string;
};

export type NavGroup = {
  /** Muted, normal-case group label. */
  label: string;
  items: readonly NavItem[];
};

/** What a nav group reads from a component outline. */
export type NavOutline = Pick<ComponentOutline, "slug" | "title" | "chart">;

/** The component pages that pass `keep`, alphabetical by their nav label. */
export function navItems(
  outlines: readonly NavOutline[],
  keep: (component: NavOutline) => boolean
): readonly NavItem[] {
  return outlines
    .filter(keep)
    .map((component) => ({ href: componentHref(component.slug), label: component.title }))
    .sort((left, right) => left.label.localeCompare(right.label));
}

function toNavItems(pages: readonly { href: string; label: string }[]): readonly NavItem[] {
  return pages.map((page) => ({ href: page.href, label: page.label }));
}

/**
 * The complete six-group SideNav inventory.
 *
 * Overview, Handbook, Patterns and Blocks come from the authored page manifest; Components and Charts are
 * derived from the component outlines, which the generation pass globs off the route directories,
 * so the nav cannot list a page the site does not serve, or miss one it does. Charts holds the
 * chart entry's pages and sits under Components, and Blocks, the whole apps built from them, comes
 * last.
 *
 * @param outlines - Every component page the site serves.
 * @returns The groups in nav order.
 */
export function navGroups(outlines: readonly NavOutline[]): readonly NavGroup[] {
  return [
    { label: "Overview", items: toNavItems(staticPagesIn("overview")) },
    { label: "Handbook", items: toNavItems(staticPagesIn("handbook")) },
    { label: "Patterns", items: toNavItems(staticPagesIn("patterns")) },
    { label: "Components", items: navItems(outlines, (component) => !component.chart) },
    { label: "Charts", items: navItems(outlines, (component) => component.chart) },
    { label: "Blocks", items: toNavItems(staticPagesIn("blocks")) },
  ];
}
