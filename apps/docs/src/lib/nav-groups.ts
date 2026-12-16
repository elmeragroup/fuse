/**
 * The SideNav's seven groups, built from the component and guidance outlines they list.
 *
 * The site reads the outlines from `src/generated/component-outlines.ts` and
 * `src/generated/guidance-outlines.ts` (`nav.ts`). The generation pass writes those files, so it
 * builds the same groups from the outlines it holds in memory, for the overview's markdown twin.
 * This module imports nothing generated, so both can call it.
 */

import type { ComponentOutline } from "./docs-model";
import type { GuidanceOutline } from "./guidance";
import { patternsInOrder } from "./guidance";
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
 * The complete seven-group SideNav inventory.
 *
 * Overview, Foundations, Handbook and Blocks come from the authored page manifest. Patterns opens with its
 * index from the manifest, then lists the pattern pages from the guidance outlines. Components and
 * Charts are derived from the component outlines. The generation pass globs both outlines off the
 * route directories, so the nav cannot list a page the site does not serve, or miss one it does. A
 * component's Guidelines page has no entry of its own: its component's entry stands for it. Charts
 * holds the chart entry's pages and sits under Components, and Blocks, the whole apps built from
 * them, comes last.
 *
 * @param outlines - Every component page the site serves.
 * @param guidance - Every guidance page the site serves.
 * @returns The groups in nav order.
 */
export function navGroups(
  outlines: readonly NavOutline[],
  guidance: readonly GuidanceOutline[]
): readonly NavGroup[] {
  return [
    { label: "Overview", items: toNavItems(staticPagesIn("overview")) },
    { label: "Foundations", items: toNavItems(staticPagesIn("foundations")) },
    { label: "Handbook", items: toNavItems(staticPagesIn("handbook")) },
    {
      label: "Patterns",
      items: toNavItems([
        ...staticPagesIn("patterns"),
        ...patternsInOrder(guidance).map(({ href, title }) => ({ href, label: title })),
      ]),
    },
    { label: "Components", items: navItems(outlines, (component) => !component.chart) },
    { label: "Charts", items: navItems(outlines, (component) => component.chart) },
    { label: "Blocks", items: toNavItems(staticPagesIn("blocks")) },
  ];
}
