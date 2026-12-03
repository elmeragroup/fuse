"use client";

import { useRef, useState } from "react";

import { Breadcrumb } from "@elmeragroup/fuse/breadcrumb";
import { Button } from "@elmeragroup/fuse/button";
import { Heading } from "@elmeragroup/fuse/heading";
import { Tabs } from "@elmeragroup/fuse/tabs";
import { Text } from "@elmeragroup/fuse/text";

import { AnatomyMarker } from "../../../../../components/patterns/anatomy-marker";

type Section = { readonly id: string; readonly label: string; readonly description: string };

/** The app's sections. One list feeds the nav, the breadcrumb and the title, so they cannot disagree. */
const SECTIONS = [
  { id: "customers", label: "Customers", description: "Everyone with an agreement, and their meters." },
  { id: "orders", label: "Orders", description: "Moves, new agreements and cancellations in progress." },
  { id: "invoices", label: "Invoices", description: "This month's invoices and their payments." },
] as const satisfies readonly Section[];

export function AppShellAnatomy() {
  const [current, setCurrent] = useState<Section>(SECTIONS[0]);
  const title = useRef<HTMLDivElement>(null);

  return (
    // The markers number the parts the page lists under the demo; the skip link, part 1, is the app's.
    <div className="sm:flex-row flex flex-col gap-4 ps-10">
      {/* Stands in for Sidebar, which the app-shell block shows in full. A labelled <nav> of links,
          the current one marked with aria-current. */}
      <nav aria-label="Back office" className="sm:w-40 relative shrink-0">
        <AnatomyMarker n={2} />
        <ul className="sm:flex-col flex flex-wrap gap-1">
          {SECTIONS.map((section) => (
            <li key={section.id}>
              <Button
                variant={section.id === current.id ? "secondary" : "ghost"}
                className="sm:w-full sm:justify-start"
                nativeButton={false}
                render={
                  <a
                    href={`#${section.id}`}
                    aria-current={section.id === current.id ? "page" : undefined}
                    onClick={(event) => {
                      // A router would change the route here. The demo swaps the page in place.
                      event.preventDefault();
                      setCurrent(section);
                      // As after a client-side route change, the new page's title takes focus.
                      title.current?.focus({ preventScroll: true });
                    }}
                  />
                }>
                {section.label}
              </Button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <Breadcrumb.Root>
            <Breadcrumb.List>
              <Breadcrumb.Item>
                <span>Back office</span>
              </Breadcrumb.Item>
              <Breadcrumb.Separator />
              <Breadcrumb.Item>
                <Breadcrumb.Page>{current.label}</Breadcrumb.Page>
              </Breadcrumb.Item>
            </Breadcrumb.List>
          </Breadcrumb.Root>
          <AnatomyMarker n={3} at="inline" />
        </div>
        {/* The page's title: the h1 in an app, a level 3 here under the demo's own heading. It takes
            focus from script only, so it carries no ring. */}
        <div ref={title} tabIndex={-1} className="flex flex-col gap-1 outline-none">
          <div className="flex items-center justify-between gap-2">
            <Heading level={3} size="2xl" noMargin>
              {current.label}
            </Heading>
            <AnatomyMarker n={4} at="inline" />
          </div>
          <Text variant="muted" size="sm">
            {current.description}
          </Text>
        </div>
        {/* Views of the one page; keyed so each section opens on its first view. */}
        <Tabs.Root key={current.id} defaultValue="all">
          <div className="flex items-center justify-between gap-2">
            <Tabs.List variant="line">
              <Tabs.Trigger value="all">All</Tabs.Trigger>
              <Tabs.Trigger value="recent">Recent</Tabs.Trigger>
            </Tabs.List>
            <AnatomyMarker n={5} at="inline" />
          </div>
          <Tabs.Content value="all">
            <Text size="sm">Every item under {current.label}.</Text>
          </Tabs.Content>
          <Tabs.Content value="recent">
            <Text size="sm">{current.label} changed in the last 7 days.</Text>
          </Tabs.Content>
        </Tabs.Root>
      </div>
    </div>
  );
}
