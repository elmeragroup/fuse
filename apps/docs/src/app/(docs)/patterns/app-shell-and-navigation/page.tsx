import type { ReactElement } from "react";

import Link from "next/link";

import { DemoFrame } from "../../../../components/demo-frame";
import { DocsPage, pageMetadata } from "../../../../components/docs-page";
import { DocsTable } from "../../../../components/docs-table";
import { AppShellAnatomy } from "./demos/app-shell-anatomy";

const HREF = "/patterns/app-shell-and-navigation";

/** The id of the `when-to-use` heading, which names the table under it. */
const WHEN_TO_USE_ID = "when-to-use";
/** The id of the `behaviour` heading, which names the table under it. */
const BEHAVIOUR_ID = "behaviour";
/** The id of the `do-and-dont` heading, which names the table under it. */
const DO_AND_DONT_ID = "do-and-dont";

export const metadata = pageMetadata(HREF);

export default function AppShellAndNavigationPatternPage(): ReactElement {
  return (
    <DocsPage href={HREF}>
      <h2 id={WHEN_TO_USE_ID}>When to use</h2>
      <p>
        Give every screen the same frame, so people always know where they are, where they can go and what the
        page is. Each kind of navigation has one job.
      </p>
      <DocsTable.Wrap aria-labelledby={WHEN_TO_USE_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">What people move between</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Use</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">For</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>The sections of an app</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <Link href="/components/sidebar">Sidebar</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                A staff tool or self-service app with many sections. It collapses to icons on desktop and
                becomes a Sheet on a phone.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>The sections of a website</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <Link href="/components/navigation-menu">NavigationMenu</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                A website&apos;s top-level sections, with panels of links in one shared popup. Not for
                actions.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Levels</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <Link href="/components/breadcrumb">Breadcrumb</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                A page more than one level down. It shows where the page sits, and the way back up.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Views of one thing</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <Link href="/components/tabs">Tabs</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Different views of the same customer or agreement, inside one page.
              </DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <DemoFrame
        section="patterns"
        slug="app-shell-and-navigation"
        id="anatomy"
        title="Anatomy"
        file="app-shell-anatomy.tsx">
        <AppShellAnatomy />
      </DemoFrame>
      <p>
        Choose a section: the marked link, the breadcrumb and the title change together, and focus moves to
        the title. The demo keeps to the parts that must agree. The{" "}
        <Link href="/blocks/app-shell">app-shell block</Link> shows the whole shell, with a real Sidebar, a
        skip link and client-side routing. The parts of a staff app, in reading order:
      </p>
      <ol>
        <li>
          <strong>Skip link.</strong> The first focusable element, pointing at <code>&lt;main&gt;</code>.
        </li>
        <li>
          <strong>Navigation.</strong> A labelled <code>&lt;nav&gt;</code>, usually a Sidebar, with the
          current section marked <code>aria-current=&quot;page&quot;</code>.
        </li>
        <li>
          <strong>Breadcrumb.</strong> The path to the page. <code>Breadcrumb.Page</code> marks the current
          page, which is not a link.
        </li>
        <li>
          <strong>Page title.</strong> One <code>h1</code> in <code>&lt;main&gt;</code>, which takes focus
          after a route change. It names the same page as the marked link and the breadcrumb.
        </li>
        <li>
          <strong>Tabs.</strong> Views of this page, not other pages.
        </li>
      </ol>

      <h2 id={BEHAVIOUR_ID}>Behaviour</h2>
      <DocsTable.Wrap aria-labelledby={BEHAVIOUR_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">Moment</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">What happens</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Owner</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>First paint</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <code>Sidebar.Provider</code> writes its open state to the <code>sidebar:state</code> cookie (
                <code>SIDEBAR_COOKIE_NAME</code>). Read it in the server layout and pass{" "}
                <code>defaultOpen</code>, so the sidebar does not jump.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse and your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>On a phone</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Below 768px the Sidebar shows in a Sheet, with a visible close button above its content.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>A site menu opens</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                A <code>NavigationMenu.Trigger</code> opens its panel on hover, click, Enter or ArrowDown.
                Escape closes it and returns focus to the trigger.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>The current page</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <code>NavigationMenu.Link</code>&apos;s <code>active</code> sets{" "}
                <code>aria-current=&quot;page&quot;</code>. <code>Sidebar.MenuButton</code>&apos;s{" "}
                <code>isActive</code> only styles the row, so pass <code>aria-current</code> on its link. Pass
                router links through <code>render</code>.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse and your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>A route changes</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Move focus to the new page&apos;s title or <code>&lt;main&gt;</code>, and update the document
                title.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <h2 id={DO_AND_DONT_ID}>Do and don&apos;t</h2>
      <DocsTable.Wrap aria-labelledby={DO_AND_DONT_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">Do</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Don&apos;t</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>Use NavigationMenu for places people go.</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Put actions in it, such as Export or Delete. A menu of actions is a{" "}
                <Link href="/components/dropdown-menu">DropdownMenu</Link>.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Use Tabs to switch between views of one customer.</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Use Tabs as the app&apos;s main navigation between unrelated pages.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                Derive the marked link, the breadcrumb and the title from one list of pages.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Write each by hand, so they drift apart.</DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <h2 id="accessibility">Accessibility</h2>
      <p>Fuse handles:</p>
      <ul>
        <li>
          A <code>&lt;nav&gt;</code> landmark from <code>NavigationMenu.Root</code> and from{" "}
          <code>Breadcrumb.Root</code>, which has a localized name by default.
        </li>
        <li>Escape closing a menu panel and returning focus to its trigger.</li>
        <li>A visible close button on the Sidebar&apos;s Sheet on a phone.</li>
        <li>
          <code>aria-current=&quot;page&quot;</code> on <code>Breadcrumb.Page</code> and on an active{" "}
          <code>NavigationMenu.Link</code>.
        </li>
      </ul>
      <p>Your app:</p>
      <ul>
        <li>
          Adds the skip link, one <code>&lt;main&gt;</code> and <code>lang</code>, as the{" "}
          <Link href="/quick-start">quick start</Link> shows.
        </li>
        <li>
          Names every <code>&lt;nav&gt;</code> with <code>aria-label</code>.
        </li>
        <li>
          Marks the current Sidebar link with <code>aria-current=&quot;page&quot;</code>.
        </li>
        <li>Moves focus after each client-side route change.</li>
      </ul>

      <h2 id="components-used">Components used</h2>
      <ul>
        <li>
          <Link href="/components/sidebar">Sidebar</Link> and{" "}
          <Link href="/components/navigation-menu">NavigationMenu</Link>
        </li>
        <li>
          <Link href="/components/breadcrumb">Breadcrumb</Link>,{" "}
          <Link href="/components/heading">Heading</Link> and <Link href="/components/tabs">Tabs</Link>
        </li>
        <li>
          <Link href="/components/button">Button</Link> and{" "}
          <Link href="/components/dropdown-menu">DropdownMenu</Link>
        </li>
      </ul>

      <h2 id="related">Related</h2>
      <ul>
        <li>
          <Link href="/blocks/app-shell">The app-shell block</Link>, the whole shell to copy into your app.
        </li>
        <li>
          <Link href="/patterns/data-display">Data display</Link>, for the table inside the shell.
        </li>
        <li>
          <Link href="/patterns/sign-in-and-signing">Sign-in and signing</Link>, for what comes before the
          shell.
        </li>
        <li>
          <Link href="/studio/screens">Theme studio · Screens</Link> shows this pattern in a whole admin
          screen.
        </li>
      </ul>
    </DocsPage>
  );
}
