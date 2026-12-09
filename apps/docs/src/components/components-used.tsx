"use client";

import type { ReactElement } from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { COMPONENT_OUTLINES } from "../generated/component-outlines";
import { GUIDANCE_OUTLINES } from "../generated/guidance-outlines";
import { componentHref } from "../lib/pages";
import { tv } from "../lib/tv";

/** The heading id of the section, which the markdown twin's section shares. */
export const COMPONENTS_USED_ID = "components-used";

const componentsUsed = tv({
  slots: {
    list: "not-prose m-0 flex list-none flex-wrap gap-2 p-0",
    chip: "text-xs inline-flex rounded-md border border-border px-2.5 py-1.5 font-mono text-foreground no-underline hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  },
});

const { list, chip } = componentsUsed();

/**
 * A pattern page's Components used section: a link to each component page its frontmatter's
 * `covers` lists, in that order, under the component's title, drawn as a row of code chips. The page writes `<ComponentsUsed />`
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
      {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- the chips drop the list markers, and WebKit then drops the list role unless it is set */}
      <ul role="list" className={list()}>
        {pattern.covers.map((slug) => (
          <li key={slug}>
            <Link href={componentHref(slug)} className={chip()}>
              {COMPONENT_OUTLINES.find((outline) => outline.slug === slug)?.title ?? slug}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
