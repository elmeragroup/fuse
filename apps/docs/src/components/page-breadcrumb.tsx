import type { ReactElement } from "react";

import Link from "next/link";

import { Breadcrumb } from "@elmeragroup/fuse/breadcrumb";

import { PATTERNS_HREF } from "../lib/page-routes";
import { tv } from "../lib/tv";

/** The section a page sits in: a link to its index page, or its name alone where it has none. */
export type BreadcrumbSection = {
  /** The section's name, such as "Patterns". */
  readonly label: string;
  /** The section's index page. The components have none, so their crumb is text. */
  readonly href?: string;
};

/** The section of both views of a component page. */
export const COMPONENTS_SECTION: BreadcrumbSection = { label: "Components" };

/** The section of a pattern page, which links the patterns index. */
export const PATTERNS_SECTION: BreadcrumbSection = { label: "Patterns", href: PATTERNS_HREF };

type PageBreadcrumbProps = {
  section: BreadcrumbSection;
  /** The page's own name, the H1 under the trail. */
  page: string;
};

const pageBreadcrumb = tv({
  slots: {
    root: "mb-3",
    link: "text-muted-foreground underline decoration-border underline-offset-4 hover:decoration-current",
  },
});

const { root, link } = pageBreadcrumb();

/**
 * The "Section / Page" trail above the H1 of a component or guidance page. Its landmark is named
 * "Page location", apart from the "Breadcrumb" a demo's trail takes by default, so a landmark list
 * tells the site's trail from the demos'.
 */
export function PageBreadcrumb({ section, page }: PageBreadcrumbProps): ReactElement {
  return (
    <Breadcrumb.Root label="Page location" className={root()}>
      <Breadcrumb.List>
        <Breadcrumb.Item>
          {section.href === undefined ? (
            section.label
          ) : (
            <Breadcrumb.Link className={link()} render={<Link href={section.href} />}>
              {section.label}
            </Breadcrumb.Link>
          )}
        </Breadcrumb.Item>
        <Breadcrumb.Separator>/</Breadcrumb.Separator>
        <Breadcrumb.Item>
          <Breadcrumb.Page>{page}</Breadcrumb.Page>
        </Breadcrumb.Item>
      </Breadcrumb.List>
    </Breadcrumb.Root>
  );
}
