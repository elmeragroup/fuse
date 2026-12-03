import type { ReactElement } from "react";

import Link from "next/link";

import { Lock, User } from "@elmeragroup/fuse/icons";
import { Tabs } from "@elmeragroup/fuse/tabs";

import {
  ExampleGrid,
  Rule,
  RuleText,
  UsageExample,
  UsageHeading,
  UsagePage,
  usageMetadata,
  WhenToUse,
} from "../../../../../components/usage-page";

const SLUG = "tabs";

export const metadata = usageMetadata(SLUG);

export default function TabsUsagePage(): ReactElement {
  return (
    <UsagePage slug={SLUG}>
      <UsageHeading slug={SLUG} id="when-to-use-it" />
      <WhenToUse
        useTitle="Use tabs"
        use={[
          "To switch between views of the same thing in one place, such as a customer's account, password and billing.",
          "When people look at one view at a time and do not need to compare them side by side.",
        ]}
        instead={[
          <>
            Picking a value that changes one view, such as Day, Week or Month: a{" "}
            <Link href="/components/toggle-group">toggle group</Link>. Fuse has no separate segmented control;
            a toggle group with no spacing draws one.
          </>,
          <>
            Going to another page or site section: a{" "}
            <Link href="/components/navigation-menu">navigation menu</Link> or links.
          </>,
          <>
            Sections people may want open together, or read top to bottom: an{" "}
            <Link href="/components/accordion">accordion</Link>.
          </>,
        ]}
      />

      <UsageHeading slug={SLUG} id="anatomy" />
      <ExampleGrid columns={1}>
        <UsageExample id="anatomy-tabs" description="Tabs with three panels. Account is open.">
          <Tabs.Root defaultValue="account" className="max-w-md w-full">
            <Tabs.List>
              <Tabs.Trigger value="account">Account</Tabs.Trigger>
              <Tabs.Trigger value="password">Password</Tabs.Trigger>
              <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="account">Invoice 10041 is billed to the account holder.</Tabs.Content>
            <Tabs.Content value="password">Password changes take effect on the next sign-in.</Tabs.Content>
            <Tabs.Content value="billing">Invoices are issued at the start of each month.</Tabs.Content>
          </Tabs.Root>
        </UsageExample>
      </ExampleGrid>
      <ol>
        <li>
          <strong>Root.</strong> Holds the tabs and their panels, and sets the orientation.
        </li>
        <li>
          <strong>List.</strong> The strip of tabs. In the default style it sits on a muted track.
        </li>
        <li>
          <strong>Tab.</strong> One per panel. The active tab is filled, the others read in a quieter colour.
        </li>
        <li>
          <strong>Panel.</strong> The content of the active tab. Only one panel shows at a time.
        </li>
      </ol>

      <UsageHeading slug={SLUG} id="choose-a-style" />
      <ExampleGrid>
        <UsageExample
          id="style-default"
          label="Default"
          description="Tabs on a muted track; the active one is filled. Fits inside a card or panel.">
          <Tabs.Root defaultValue="overview" className="w-full">
            <Tabs.List>
              <Tabs.Trigger value="overview">Overview</Tabs.Trigger>
              <Tabs.Trigger value="usage">Usage</Tabs.Trigger>
              <Tabs.Trigger value="invoices">Invoices</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="overview">Two meters on the contract.</Tabs.Content>
            <Tabs.Content value="usage">1 240 kWh in March.</Tabs.Content>
            <Tabs.Content value="invoices">Invoice 10041 is outstanding.</Tabs.Content>
          </Tabs.Root>
        </UsageExample>
        <UsageExample
          id="style-line"
          label="Line"
          description="No track; a line under the active tab marks it. Fits the top of a page section.">
          <Tabs.Root defaultValue="overview" className="w-full">
            <Tabs.List variant="line">
              <Tabs.Trigger value="overview">Overview</Tabs.Trigger>
              <Tabs.Trigger value="usage">Usage</Tabs.Trigger>
              <Tabs.Trigger value="invoices">Invoices</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="overview">Two meters on the contract.</Tabs.Content>
            <Tabs.Content value="usage">1 240 kWh in March.</Tabs.Content>
            <Tabs.Content value="invoices">Invoice 10041 is outstanding.</Tabs.Content>
          </Tabs.Root>
        </UsageExample>
      </ExampleGrid>
      <Rule level="should">
        Use one style for the tabs on a page, so people read them as the same kind of control.
      </Rule>

      <UsageHeading slug={SLUG} id="orientation" />
      <ExampleGrid columns={1}>
        <UsageExample
          id="orientation-vertical"
          description="Vertical tabs stand in a column beside their panel.">
          <Tabs.Root defaultValue="delivery" orientation="vertical" className="max-w-md w-full">
            <Tabs.List>
              <Tabs.Trigger value="delivery">Delivery</Tabs.Trigger>
              <Tabs.Trigger value="meter">Meter point</Tabs.Trigger>
              <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="delivery">Delivery window is weekdays from 08:00 to 16:00.</Tabs.Content>
            <Tabs.Content value="meter">Meter 735999123 is the settlement point.</Tabs.Content>
            <Tabs.Content value="billing">Invoices are issued at the start of each month.</Tabs.Content>
          </Tabs.Root>
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>Tabs run across the top by default. Vertical tabs stand in a column beside their panel.</li>
        <li>Vertical tabs move with the up and down arrow keys instead of left and right.</li>
        <li>
          <RuleText level="should">
            Choose vertical tabs when there are many of them or their labels are long, and there is room
            beside the panel.
          </RuleText>
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="states" />
      <ExampleGrid columns={3}>
        <UsageExample
          id="state-selected"
          label="Selected"
          description="The active tab is filled, or underlined in the line style. Its panel is the one showing.">
          <Tabs.Root defaultValue="account">
            <Tabs.List>
              <Tabs.Trigger value="account">Account</Tabs.Trigger>
              <Tabs.Trigger value="password">Password</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="account">Account details.</Tabs.Content>
            <Tabs.Content value="password">Password settings.</Tabs.Content>
          </Tabs.Root>
        </UsageExample>
        <UsageExample
          id="state-unavailable"
          label="Unavailable"
          description="A disabled tab is dimmed and cannot be opened. Say nearby why it is unavailable.">
          <Tabs.Root defaultValue="account">
            <Tabs.List>
              <Tabs.Trigger value="account">Account</Tabs.Trigger>
              <Tabs.Trigger value="password" disabled>
                Password
              </Tabs.Trigger>
              <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="account">Account details.</Tabs.Content>
            <Tabs.Content value="password">Password settings.</Tabs.Content>
            <Tabs.Content value="billing">Billing details.</Tabs.Content>
          </Tabs.Root>
        </UsageExample>
        <UsageExample
          id="state-focused"
          label="Focused"
          description="A clear ring shows on the tab reached by keyboard, and on the panel when people tab into it. Never hide it. Press Tab to see it here.">
          <Tabs.Root defaultValue="account">
            <Tabs.List>
              <Tabs.Trigger value="account">Account</Tabs.Trigger>
              <Tabs.Trigger value="password">Password</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="account">Account details.</Tabs.Content>
            <Tabs.Content value="password">Password settings.</Tabs.Content>
          </Tabs.Root>
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>
          <RuleText level="must" check="Checked in review.">
            When the first tab is disabled, choose the tab that opens first yourself. On a page rendered on
            the server, Fuse cannot know which tabs are disabled.
          </RuleText>
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="icons" />
      <ExampleGrid columns={1}>
        <UsageExample id="icons-leading" description="An icon before each label.">
          <Tabs.Root defaultValue="account" className="max-w-md w-full">
            <Tabs.List>
              <Tabs.Trigger value="account">
                <User data-icon="inline-start" aria-hidden />
                Account
              </Tabs.Trigger>
              <Tabs.Trigger value="password">
                <Lock data-icon="inline-start" aria-hidden />
                Password
              </Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="account">Contact and billing details for the account holder.</Tabs.Content>
            <Tabs.Content value="password">Password changes take effect on the next sign-in.</Tabs.Content>
          </Tabs.Root>
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>An icon sits before the label. Screen readers skip it and read the label.</li>
        <li>
          <RuleText level="should">
            Keep the words on every tab. Add an icon only when it makes the tab quicker to find.
          </RuleText>
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="write-the-labels" />
      <ExampleGrid>
        <UsageExample
          id="labels-do"
          tone="do"
          description="Short nouns in sentence case. People see every choice at a glance.">
          <Tabs.Root defaultValue="account">
            <Tabs.List>
              <Tabs.Trigger value="account">Account</Tabs.Trigger>
              <Tabs.Trigger value="password">Password</Tabs.Trigger>
              <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="account">Account details.</Tabs.Content>
            <Tabs.Content value="password">Password settings.</Tabs.Content>
            <Tabs.Content value="billing">Billing details.</Tabs.Content>
          </Tabs.Root>
        </UsageExample>
        <UsageExample
          id="labels-dont"
          tone="dont"
          description="Long labels and verbs crowd the strip and read like buttons.">
          <Tabs.Root defaultValue="account">
            <Tabs.List>
              <Tabs.Trigger value="account">Your account details</Tabs.Trigger>
              <Tabs.Trigger value="password">Change password</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="account">Account details.</Tabs.Content>
            <Tabs.Content value="password">Password settings.</Tabs.Content>
          </Tabs.Root>
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>Use one or two words per tab.</li>
        <li>Name what the panel holds, not what people do there.</li>
        <li>Keep the order stable. Don&apos;t reorder tabs by what people used last.</li>
      </ul>

      <UsageHeading slug={SLUG} id="accessibility" />
      <ul>
        <li>
          The arrow keys move between tabs and open each panel on the way. Home and End jump to the first and
          last tab.
        </li>
        <li>The Tab key moves from the tabs into the open panel.</li>
        <li>Screen readers hear each tab, which one is selected, and the panel named after its tab.</li>
        <li>
          Text on an inactive tab keeps a 4.5:1 contrast on the track, and on any surface a line list sits on.
        </li>
        <li>The focus ring shows on tabs at both densities, and on the panel when reached by keyboard.</li>
        <li>
          <RuleText level="must" check="Checked in review.">
            Keep the focus ring visible.
          </RuleText>
        </li>
      </ul>
    </UsagePage>
  );
}
