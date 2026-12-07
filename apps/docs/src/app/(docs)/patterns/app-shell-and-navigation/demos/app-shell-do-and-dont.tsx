"use client";

import { useState } from "react";
import type { MouseEvent, ReactNode } from "react";

import { Breadcrumb } from "@elmeragroup/fuse/breadcrumb";
import { NavigationMenu } from "@elmeragroup/fuse/navigation-menu";
import { Tabs } from "@elmeragroup/fuse/tabs";

/** Keeps a demo link on this page: the place it names exists only in the demo. */
function stayOnPage(event: MouseEvent): void {
  event.preventDefault();
}

function Menu({ label, sections }: { label: string; sections: readonly string[] }) {
  // A press marks the link it opened, as the page it leads to would, and the docs page stays put.
  const [current, setCurrent] = useState(sections[0]);
  return (
    <NavigationMenu.Root aria-label={label}>
      <NavigationMenu.List>
        {sections.map((section) => (
          <NavigationMenu.Item key={section}>
            <NavigationMenu.Link
              href={`#${section.toLowerCase()}`}
              active={section === current}
              onClick={(event) => {
                stayOnPage(event);
                setCurrent(section);
              }}>
              {section}
            </NavigationMenu.Link>
          </NavigationMenu.Item>
        ))}
      </NavigationMenu.List>
    </NavigationMenu.Root>
  );
}

function ViewTabs({ tabs }: { tabs: readonly string[] }) {
  return (
    <Tabs.Root defaultValue={tabs[0]}>
      <Tabs.List>
        {tabs.map((tab) => (
          <Tabs.Trigger key={tab} value={tab}>
            {tab}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map((tab) => (
        <Tabs.Content key={tab} value={tab}>
          <p className="text-sm pt-2 text-muted-foreground">The {tab.toLowerCase()} view.</p>
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}

function Wayfinding({ link, crumb, title }: { link: string; crumb: string; title: string }) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <span className="text-xs font-medium">Marked link: {link}</span>
      <Breadcrumb.Root>
        <Breadcrumb.List>
          <Breadcrumb.Item>
            <Breadcrumb.Link href="#back-office" onClick={stayOnPage}>
              Back office
            </Breadcrumb.Link>
          </Breadcrumb.Item>
          <Breadcrumb.Separator />
          <Breadcrumb.Item>
            <Breadcrumb.Page>{crumb}</Breadcrumb.Page>
          </Breadcrumb.Item>
        </Breadcrumb.List>
      </Breadcrumb.Root>
      <span className="text-base font-medium">{title}</span>
    </div>
  );
}

function Figure({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <figure className="flex flex-col gap-3">
      <div className="flex min-h-24 items-center justify-center rounded-lg border p-3">{children}</div>
      <figcaption className="text-sm">{caption}</figcaption>
    </figure>
  );
}

export function AppShellDoAndDont() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <Figure caption="Do: use NavigationMenu for places people go.">
        <Menu label="Site" sections={["Electricity", "Mobile", "Help"]} />
      </Figure>
      <Figure caption="Don't: put actions in it. A menu of actions is a DropdownMenu.">
        <Menu label="Actions" sections={["Export", "Delete"]} />
      </Figure>
      <Figure caption="Do: use Tabs to switch between views of one customer.">
        <ViewTabs tabs={["Overview", "Invoices", "Meters"]} />
      </Figure>
      <Figure caption="Don't: use Tabs as the main navigation between unrelated pages.">
        <ViewTabs tabs={["Customers", "Orders", "Settings"]} />
      </Figure>
      <Figure caption="Do: derive the marked link, the breadcrumb and the title from one list of pages.">
        <Wayfinding link="Invoices" crumb="Invoices" title="Invoices" />
      </Figure>
      <Figure caption="Don't: write each by hand, so they drift apart.">
        <Wayfinding link="Invoices" crumb="Billing" title="Payments" />
      </Figure>
    </div>
  );
}
