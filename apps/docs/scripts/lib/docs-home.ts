/**
 * The docs overview's markdown twin. The overview is not a prose page: it renders its title, its
 * lede and the SideNav's groups as lists of links, so the twin prints the same three from the same
 * data, as one section.
 */

import type { CatalogSection } from "@elmeragroup/docs-catalog";

import { OVERVIEW_SECTION_ID } from "../../src/lib/anchors.ts";
import type { NavGroup } from "../../src/lib/nav-groups.ts";
import { HOME_PAGE } from "../../src/lib/pages.ts";
import { catalogSection } from "./markdown.ts";

/**
 * The overview's sections: its title and lede, then each nav group as a heading over its links.
 *
 * @param groups - The SideNav's groups, as `navGroups` builds them.
 * @returns The one section of the overview.
 */
export function homeSections(groups: readonly NavGroup[]): readonly CatalogSection[] {
  return [
    catalogSection(OVERVIEW_SECTION_ID, 2, [
      `# ${HOME_PAGE.label}`,
      "",
      HOME_PAGE.lede,
      ...groups.flatMap((group) => [
        "",
        `## ${group.label}`,
        "",
        ...group.items.map((item) => `- [${item.label}](${item.href})`),
      ]),
    ]),
  ];
}
