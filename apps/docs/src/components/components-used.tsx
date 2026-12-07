"use client";

import type { ReactElement } from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { COMPONENT_OUTLINES } from "../generated/component-outlines";
import { GUIDANCE_OUTLINES } from "../generated/guidance-outlines";
import { componentHref } from "../lib/pages";

/** The heading id of the section, which the markdown twin's section shares. */
export const COMPONENTS_USED_ID = "components-used";

/**
 * A pattern page's Components used section: a link to each component page its frontmatter's
 * `covers` lists, in that order, under the component's title. The page writes `<ComponentsUsed />`
 * with no attributes, so it reads the pattern from the route it renders on, and generation prints
 * the same list in the page's markdown twin.
 */
export function ComponentsUsed(): ReactElement | null {
  const pathname = usePathname();
  const pattern = GUIDANCE_OUTLINES.find(
    (outline) => outline.kind === "pattern" && outline.href === pathname
  );
  if (pattern?.kind !== "pattern") return null;
  return (
    <>
      <h2 id={COMPONENTS_USED_ID}>Components used</h2>
      <ul>
        {pattern.covers.map((slug) => (
          <li key={slug}>
            <Link href={componentHref(slug)}>
              {COMPONENT_OUTLINES.find((outline) => outline.slug === slug)?.title ?? slug}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
