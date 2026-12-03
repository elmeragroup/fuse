"use client";

import type { ReactElement } from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ScrollArea } from "@elmeragroup/fuse/scroll-area";

import { NAV_GROUPS, navItemMatches } from "../lib/nav";
import { tv } from "../lib/tv";

const sideNav = tv({
  slots: {
    root: "min-[45rem]:top-docs-header text-sm border-r border-border px-4 pt-6 pb-16 min-[45rem]:sticky min-[45rem]:h-[calc(100vh_-_var(--spacing-docs-header))] min-[45rem]:overflow-hidden",
    scroll: "h-auto max-h-48 min-[45rem]:h-full min-[45rem]:max-h-none",
    section: "mb-[1.4rem]",
    heading: "text-sm font-normal mb-[0.4rem] block pl-2.5 text-muted-foreground",
    list: "m-0 list-none p-0",
    link: "data-active:font-medium block rounded-lg px-2.5 py-1 text-muted-foreground no-underline hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-active:bg-accent data-active:text-accent-foreground",
  },
});

const { root, scroll, section, heading, list, link } = sideNav();

export function SideNav(): ReactElement {
  const pathname = usePathname();

  return (
    <nav aria-label="Main navigation" className={root()}>
      <ScrollArea.Root className={scroll()}>
        {NAV_GROUPS.map((group) => (
          <div className={section()} key={group.label}>
            <div className={heading()}>{group.label}</div>
            <ul className={list()}>
              {group.items.map((item) => {
                // A component's Usage tab highlights its entry too, but only the entry's own
                // address is the current page; on the Usage tab the entry is the current item.
                const active = navItemMatches(item, pathname);
                const current = pathname === item.href ? "page" : "true";
                return (
                  <li key={item.href}>
                    <Link
                      className={link()}
                      href={item.href}
                      aria-current={active ? current : undefined}
                      data-active={active || undefined}>
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </ScrollArea.Root>
    </nav>
  );
}
