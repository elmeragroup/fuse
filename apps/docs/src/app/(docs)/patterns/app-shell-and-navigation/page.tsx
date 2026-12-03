import type { ReactElement, ReactNode } from "react";

import Link from "next/link";

import { Breadcrumb } from "@elmeragroup/fuse/breadcrumb";
import { CaretDown } from "@elmeragroup/fuse/icons";
import { Tabs } from "@elmeragroup/fuse/tabs";

import { pageMetadata } from "../../../../components/docs-page";
import { PatternDemo } from "../../../../components/patterns/pattern-demo";
import {
  AccessibilitySplit,
  Code,
  ComponentsUsed,
  DoDont,
  DoDontGrid,
  P,
  Part,
  PatternHeading,
  PatternPage,
  PatternTable,
  Related,
  Steps,
} from "../../../../components/patterns/pattern-kit";
import { AppShellAnatomy } from "./demos/app-shell-anatomy";

const HREF = "/patterns/app-shell-and-navigation";
const SLUG = "app-shell-and-navigation";

export const metadata = pageMetadata(HREF);

/** A row of top-level menu entries, some opening a panel. */
function MenuBarPicture({ items }: { items: readonly { label: string; opens?: boolean }[] }): ReactElement {
  return (
    <div className="text-sm font-medium flex items-center gap-4">
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1">
          {item.label}
          {item.opens === true ? <CaretDown aria-hidden="true" className="size-3" /> : null}
        </span>
      ))}
    </div>
  );
}

/** A Tabs list posed with its first tab selected. */
function TabsPicture({ tabs }: { tabs: readonly string[] }): ReactElement {
  return (
    <Tabs.Root defaultValue={tabs[0]}>
      <Tabs.List>
        {tabs.map((tab) => (
          <Tabs.Trigger key={tab} value={tab}>
            {tab}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </Tabs.Root>
  );
}

/** The marked link, the breadcrumb and the title of one page, stacked. */
function WayfindingPicture({
  link,
  crumb,
  title,
}: {
  link: string;
  crumb: string;
  title: ReactNode;
}): ReactElement {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <span className="text-xs font-medium">{link}</span>
      <Breadcrumb.Root>
        <Breadcrumb.List>
          <Breadcrumb.Item>
            <span>Back office</span>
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

export default function AppShellPatternPage(): ReactElement {
  return (
    <PatternPage href={HREF} source={`patterns/${SLUG}/page.tsx`}>
      <PatternHeading href={HREF} id="when-to-use" />
      <P>
        Give every screen the same frame, so people always know where they are, where they can go and what the
        page is. Each kind of navigation has one job.
      </P>
      <PatternTable
        labelledBy="when-to-use"
        columns={[
          { label: "What people move between", width: "w-[26%]" },
          { label: "Use", width: "w-[22%]" },
          { label: "For" },
        ]}
        rows={[
          [
            "The sections of an app",
            <Link key="link" href="/components/sidebar">
              Sidebar
            </Link>,
            "A staff tool or self-service app with many sections. It collapses to icons on desktop and becomes a Sheet on a phone.",
          ],
          [
            "The sections of a website",
            <Link key="link" href="/components/navigation-menu">
              NavigationMenu
            </Link>,
            "A website's top-level sections, with panels of links in one shared popup. Not for actions.",
          ],
          [
            "Levels",
            <Link key="link" href="/components/breadcrumb">
              Breadcrumb
            </Link>,
            "A page more than one level down. It shows where the page sits, and the way back up.",
          ],
          [
            "Views of one thing",
            <Link key="link" href="/components/tabs">
              Tabs
            </Link>,
            "Different views of the same customer or agreement, inside one page.",
          ],
        ]}
      />

      <PatternDemo href={HREF} slug={SLUG} id="anatomy" file="app-shell-anatomy.tsx">
        <AppShellAnatomy />
      </PatternDemo>
      <P>
        Choose a section: the marked link, the breadcrumb and the title change together, and focus moves to
        the title. The demo keeps to the parts that must agree. The{" "}
        <Link href="/blocks/app-shell">app-shell block</Link> shows the whole shell, with a real Sidebar, a
        skip link and client-side routing. The parts of a staff app, in reading order:
      </P>
      <Steps
        items={[
          <>
            <Part>Skip link.</Part> The first focusable element, pointing at <Code>&lt;main&gt;</Code>.
          </>,
          <>
            <Part>Navigation.</Part> A labelled <Code>&lt;nav&gt;</Code>, usually a Sidebar, with the current
            section marked <Code>aria-current=&quot;page&quot;</Code>.
          </>,
          <>
            <Part>Breadcrumb.</Part> The path to the page. <Code>Breadcrumb.Page</Code> marks the current
            page, which is not a link.
          </>,
          <>
            <Part>Page title.</Part> One <Code>h1</Code> in <Code>&lt;main&gt;</Code>, which takes focus after
            a route change. It names the same page as the marked link and the breadcrumb.
          </>,
          <>
            <Part>Tabs.</Part> Views of this page, not other pages.
          </>,
        ]}
      />

      <PatternHeading href={HREF} id="behaviour" />
      <PatternTable
        labelledBy="behaviour"
        columns={[
          { label: "Moment", width: "w-[22%]" },
          { label: "What happens" },
          { label: "Owner", width: "w-[14%]" },
        ]}
        rows={[
          [
            "First paint",
            <>
              <Code>Sidebar.Provider</Code> writes its open state to the <Code>sidebar:state</Code> cookie (
              <Code>SIDEBAR_COOKIE_NAME</Code>). Read it in the server layout and pass{" "}
              <Code>defaultOpen</Code>, so the sidebar does not jump.
            </>,
            "Fuse and your app",
          ],
          [
            "On a phone",
            "Below 768px the Sidebar shows in a Sheet, with a visible close button above its content.",
            "Fuse",
          ],
          [
            "A site menu opens",
            <>
              A <Code>NavigationMenu.Trigger</Code> opens its panel on hover, click, Enter or ArrowDown.
              Escape closes it and returns focus to the trigger.
            </>,
            "Fuse",
          ],
          [
            "The current page",
            <>
              <Code>NavigationMenu.Link</Code>&apos;s <Code>active</Code> sets{" "}
              <Code>aria-current=&quot;page&quot;</Code>. <Code>Sidebar.MenuButton</Code>&apos;s{" "}
              <Code>isActive</Code> only styles the row, so pass <Code>aria-current</Code> on its link. Pass
              router links through <Code>render</Code>.
            </>,
            "Fuse and your app",
          ],
          [
            "A route changes",
            <>
              Move focus to the new page&apos;s title or <Code>&lt;main&gt;</Code>, and update the document
              title.
            </>,
            "Your app",
          ],
        ]}
      />

      <PatternHeading href={HREF} id="do-and-dont" />
      <DoDontGrid>
        <DoDont
          verdict="do"
          preview={
            <MenuBarPicture
              items={[
                { label: "Electricity", opens: true },
                { label: "Mobile", opens: true },
                { label: "Help" },
              ]}
            />
          }>
          Use NavigationMenu for places people go.
        </DoDont>
        <DoDont
          verdict="dont"
          preview={
            <MenuBarPicture
              items={[{ label: "Actions", opens: true }, { label: "Export" }, { label: "Delete" }]}
            />
          }>
          Put actions in it, such as Export or Delete. A menu of actions is a{" "}
          <Link href="/components/dropdown-menu">DropdownMenu</Link>.
        </DoDont>
        <DoDont verdict="do" preview={<TabsPicture tabs={["Overview", "Invoices", "Meters"]} />}>
          Use Tabs to switch between views of one customer.
        </DoDont>
        <DoDont verdict="dont" preview={<TabsPicture tabs={["Customers", "Orders", "Settings"]} />}>
          Use Tabs as the app&apos;s main navigation between unrelated pages.
        </DoDont>
        <DoDont
          verdict="do"
          preview={<WayfindingPicture link="Invoices" crumb="Invoices" title="Invoices" />}>
          Derive the marked link, the breadcrumb and the title from one list of pages.
        </DoDont>
        <DoDont
          verdict="dont"
          preview={<WayfindingPicture link="Invoices" crumb="Billing" title="Payments" />}>
          Write each by hand, so they drift apart.
        </DoDont>
      </DoDontGrid>

      <PatternHeading href={HREF} id="accessibility" />
      <AccessibilitySplit
        fuse={[
          <>
            A <Code>&lt;nav&gt;</Code> landmark from <Code>NavigationMenu.Root</Code> and from{" "}
            <Code>Breadcrumb.Root</Code>, which has a localized name by default.
          </>,
          "Escape closing a menu panel and returning focus to its trigger.",
          "A visible close button on the Sidebar's Sheet on a phone.",
          <>
            <Code>aria-current=&quot;page&quot;</Code> on <Code>Breadcrumb.Page</Code> and on an active{" "}
            <Code>NavigationMenu.Link</Code>.
          </>,
        ]}
        app={[
          <>
            Adds the skip link, one <Code>&lt;main&gt;</Code> and <Code>lang</Code>, as the{" "}
            <Link href="/quick-start">quick start</Link> shows.
          </>,
          <>
            Names every <Code>&lt;nav&gt;</Code> with <Code>aria-label</Code>.
          </>,
          <>
            Marks the current Sidebar link with <Code>aria-current=&quot;page&quot;</Code>.
          </>,
          "Moves focus after each client-side route change.",
        ]}
      />

      <PatternHeading href={HREF} id="components-used" />
      <ComponentsUsed
        rows={[
          { names: ["Sidebar", "NavigationMenu", "Breadcrumb", "Heading", "Tabs", "Button", "DropdownMenu"] },
        ]}
      />

      <PatternHeading href={HREF} id="related" />
      <Related
        links={[
          {
            eyebrow: "Block",
            title: "App shell",
            description: "The whole shell to copy into your app",
            href: "/blocks/app-shell",
          },
          {
            eyebrow: "Pattern",
            title: "Data display",
            description: "For the table inside the shell",
            href: "/patterns/data-display",
          },
          {
            eyebrow: "Pattern",
            title: "Sign-in and signing",
            description: "For what comes before the shell",
            href: "/patterns/sign-in-and-signing",
          },
          {
            eyebrow: "Theme studio",
            title: "Screens",
            description: "This pattern in a whole admin screen",
            href: "/studio/screens",
          },
        ]}
      />
    </PatternPage>
  );
}
