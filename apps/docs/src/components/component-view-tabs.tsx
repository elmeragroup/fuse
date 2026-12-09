import type { ReactElement } from "react";

import Link from "next/link";

import { guidelinesHref } from "../lib/guidance";
import { componentHref } from "../lib/pages";
import { tv } from "../lib/tv";

/** Which of a component's two pages is on screen. */
export type ComponentView = "guidelines" | "code";

type ComponentViewTabsProps = {
  /** The component page's slug. */
  slug: string;
  current: ComponentView;
};

const componentViewTabs = tv({
  slots: {
    root: "mt-6 flex gap-1 border-b border-border",
    link: "text-sm aria-[current=page]:font-medium -mb-px border-b-2 border-transparent px-3 py-2.5 text-muted-foreground no-underline hover:text-foreground focus-visible:rounded-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:border-foreground aria-[current=page]:text-foreground",
  },
});

const { root, link } = componentViewTabs();

/**
 * The "Guidelines | Code" strip under the intro of a component that has a Guidelines page. Each
 * view is its own address, so the strip is a pair of links rather than a tab widget, and the one on
 * screen is the current page.
 */
export function ComponentViewTabs({ slug, current }: ComponentViewTabsProps): ReactElement {
  const views = [
    { view: "guidelines", label: "Guidelines", href: guidelinesHref(slug) },
    { view: "code", label: "Code", href: componentHref(slug) },
  ] as const;
  return (
    <nav aria-label="Page views" className={root()}>
      {views.map(({ view, label, href }) => (
        <Link key={view} href={href} className={link()} aria-current={view === current ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
