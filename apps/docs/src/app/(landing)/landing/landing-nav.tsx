"use client";

import { useRef } from "react";
import type { ReactElement } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { ElmeraGroupLogo } from "@elmeragroup/fuse/icons";
import { NavigationMenu } from "@elmeragroup/fuse/navigation-menu";

import { SitePaletteTrigger } from "../../../components/site-palette/site-palette";
import { HOME_PAGE, requireStaticPage, staticPagesIn } from "../../../lib/pages";
import type { StaticPage } from "../../../lib/pages";
import { tv } from "../../../lib/tv";
import { STUDIO_NAV_CARD } from "../../../studio/registration";
import { ComponentShowcase, MenuCardText } from "./component-showcase";
import { QUICK_START } from "./landing-facts";
import { ThemeChipPicker } from "./theme-picker/theme-chip-picker";
import { useFocusBelowBar } from "./use-focus-below-bar";

const landingNav = tv({
  slots: {
    bar: "pt-safe-top backdrop-blur-md sticky top-0 z-20 border-b border-border bg-background/80 backdrop-saturate-150 supports-[not(backdrop-filter:blur(0))]:bg-background",
    inner: "sm:px-6 max-w-landing mx-auto flex h-16 w-full items-center gap-8 px-4 lg:px-12",
    wordmark:
      "text-base font-semibold flex items-center gap-2.5 rounded-md text-foreground no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    mark: "size-5",
    // Below md the menu does not fit in one bar beside the theme picker and the CTA. From md to lg
    // it takes the CTA's place, which the hero repeats right below.
    menu: "md:flex hidden flex-none",
    panel: "w-2xl m-0 grid list-none grid-cols-2 gap-1 p-0",
    end: "sm:gap-4 ml-auto flex min-w-0 items-center gap-3",
    // From `xl`: at `lg` the theme chip needs the room to show its whole summary.
    version: "text-xs xl:inline hidden font-mono text-muted-foreground",
    cta: "md:max-lg:hidden shrink-0",
  },
});

const styles = landingNav();

type MenuPage = Pick<StaticPage, "href" | "label" | "description">;

/** One page as a panel row: its title over its one-line description. */
function MenuCard({ page }: { page: MenuPage }): ReactElement {
  return (
    <li>
      <NavigationMenu.Link href={page.href}>
        <MenuCardText title={page.label} description={page.description} />
      </NavigationMenu.Link>
    </li>
  );
}

/**
 * The two page menus, in nav order; Components follows with its live showcase. Docs also lists the
 * Handbook pages and the Patterns index, because a third menu would not fit the bar beside the
 * theme picker at `md`.
 */
const PAGE_MENUS: readonly { label: string; pages: readonly MenuPage[] }[] = [
  {
    label: "Docs",
    pages: [
      { ...HOME_PAGE, label: "Overview" },
      ...staticPagesIn("overview"),
      ...staticPagesIn("handbook"),
      requireStaticPage("/patterns"),
      STUDIO_NAV_CARD,
    ],
  },
  { label: "Foundations", pages: staticPagesIn("foundations") },
];

export function LandingNav(): ReactElement {
  const bar = useRef<HTMLElement>(null);
  useFocusBelowBar(bar);

  return (
    <header ref={bar} className={styles.bar()}>
      <div className={styles.inner()}>
        <a href="/" className={styles.wordmark()}>
          <ElmeraGroupLogo variant="mark" className={styles.mark()} aria-hidden />
          Fuse
        </a>
        <NavigationMenu.Root aria-label="Primary" className={styles.menu()}>
          <NavigationMenu.List>
            {PAGE_MENUS.map((menu) => (
              <NavigationMenu.Item key={menu.label}>
                <NavigationMenu.Trigger>{menu.label}</NavigationMenu.Trigger>
                <NavigationMenu.Content>
                  <ul className={styles.panel()}>
                    {menu.pages.map((page) => (
                      <MenuCard key={page.href} page={page} />
                    ))}
                  </ul>
                </NavigationMenu.Content>
              </NavigationMenu.Item>
            ))}
            <NavigationMenu.Item>
              <NavigationMenu.Trigger>Components</NavigationMenu.Trigger>
              <NavigationMenu.Content>
                <ComponentShowcase />
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>
        <div className={styles.end()}>
          <span className={styles.version()}>v1.0</span>
          <SitePaletteTrigger />
          <ThemeChipPicker />
          <Button
            size="sm"
            className={styles.cta()}
            render={<a href={QUICK_START.href} />}
            nativeButton={false}>
            Get started
          </Button>
        </div>
      </div>
    </header>
  );
}
