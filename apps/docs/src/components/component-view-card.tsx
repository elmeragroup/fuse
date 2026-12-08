"use client";

import { useEffect, useRef } from "react";
import type { ReactElement } from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ArrowRight } from "@elmeragroup/fuse/icons";

import { OVERVIEW_SECTION_ID } from "../lib/anchors";
import { guidelinesHref } from "../lib/guidance";
import { componentForPath, guidanceAt, guidelinesFor } from "../lib/nav";
import { componentHref } from "../lib/pages";
import { tv } from "../lib/tv";
import type { ComponentView } from "./component-view-tabs";

/** What the card on each view says, and the view it leads to. */
const CARDS = {
  guidelines: {
    title: "Building it?",
    body: "The import, demos with their source, props and tokens are on the Code tab.",
    target: "Code",
  },
  code: {
    title: "Designing with it?",
    body: "When to use it and how to write its text are on the Guidelines tab.",
    target: "Guidelines",
  },
} as const satisfies Record<ComponentView, { title: string; body: string; target: string }>;

const componentViewCard = tv({
  slots: {
    root: "mt-12 flex items-center justify-between gap-4 rounded-md border border-border px-4.5 py-4 text-foreground no-underline hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    text: "flex flex-col gap-1",
    title: "text-base font-medium",
    body: "text-sm text-muted-foreground",
    target: "text-sm font-medium inline-flex shrink-0 items-center gap-1.5 [&>svg]:size-4",
  },
});

const { root, text, title, body, target } = componentViewCard();

/** Which view of which component the pathname shows, when the component has both views. */
function viewAt(pathname: string): { slug: string; current: ComponentView } | undefined {
  const guidance = guidanceAt(pathname);
  if (guidance?.kind === "guidelines") return { slug: guidance.component, current: "guidelines" };
  const component = componentForPath(pathname);
  if (component === undefined || guidelinesFor(component.slug) === undefined) return undefined;
  return { slug: component.slug, current: "code" };
}

/**
 * Hands focus to the page's H1 when a card press arrives where it leads. The docs shell keeps the
 * card mounted across the two views, so without this, focus would stay on the card at the bottom of the
 * new view. The card records its destination as its navigation starts, and the next pathname the
 * router commits settles it: focus moves only when that pathname is the destination. A navigation
 * that overtakes the card's, such as a sidebar link pressed while the view loads, keeps the focus
 * its reader set. The H1 then scrolls into view, below the sticky header by its
 * `scroll-margin-top`.
 *
 * @param pathname - The current pathname.
 * @returns Records the destination of a card navigation as it starts.
 */
function useFocusTitleOnArrival(pathname: string): (destination: string) => void {
  const destination = useRef<string | null>(null);
  useEffect(() => {
    const awaited = destination.current;
    destination.current = null;
    if (awaited !== pathname) return;
    const heading = document.getElementById(OVERVIEW_SECTION_ID);
    if (heading === null) return;
    if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "nearest" });
  }, [pathname]);
  return (href) => {
    destination.current = href;
  };
}

/**
 * The card at the end of each view of a component that has a Guidelines page, which leads to the
 * other view. The docs shell renders it after every page, whatever folder or route group holds the
 * page, so it is no part of either page's prose or markdown twin, and it reads the view from the
 * pathname. Following it moves focus
 * to the new view's H1. It renders nothing on a component with the Code view alone.
 */
export function ComponentViewCard(): ReactElement | null {
  const pathname = usePathname();
  const awaitArrival = useFocusTitleOnArrival(pathname);
  const view = viewAt(pathname);
  if (view === undefined) return null;
  const card = CARDS[view.current];
  const href = view.current === "guidelines" ? componentHref(view.slug) : guidelinesHref(view.slug);
  return (
    // `onNavigate` runs only for a navigation in this document, not one that opens a new tab.
    <Link
      href={href}
      className={root()}
      onNavigate={() => {
        awaitArrival(href);
      }}>
      <span className={text()}>
        <span className={title()}>{card.title}</span>
        <span className={body()}>{card.body}</span>
      </span>
      <span className={target()}>
        {card.target}
        <ArrowRight aria-hidden="true" />
      </span>
    </Link>
  );
}
