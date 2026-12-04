import type { ReactElement } from "react";

import Link from "next/link";

import { Alert } from "@elmeragroup/fuse/alert";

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
import { AlertWithAction } from "./examples";

const SLUG = "alert";

export const metadata = usageMetadata(SLUG);

export default function AlertUsagePage(): ReactElement {
  return (
    <UsagePage slug={SLUG}>
      <UsageHeading slug={SLUG} id="when-to-use-it" />
      <WhenToUse
        useTitle="Use an alert"
        use={[
          "For a status that should stay on the page until it changes, such as meters that are offline.",
          "For context people need beside the content, such as scheduled maintenance.",
        ]}
        instead={[
          <>
            A brief notification that can go away on its own: a <Link href="/components/toast">toast</Link>.
          </>,
          <>
            A problem with one form field: the field&apos;s own error message, through{" "}
            <Link href="/components/field">Field</Link>.
          </>,
          <>
            A question people must answer before they go on: an{" "}
            <Link href="/components/alert-dialog">alert dialog</Link>.
          </>,
        ]}
      />

      <UsageHeading slug={SLUG} id="choose-a-status" />
      <p>
        The status sets the alert&apos;s colors and its icon. Each status has its own icon, so the color is
        never the only signal.
      </p>
      <ExampleGrid columns={1}>
        <UsageExample
          id="status-default"
          label="Default"
          description="A neutral notice on the panel surface.">
          <Alert.Root role="none" className="max-w-lg w-full">
            <Alert.Title>Scheduled maintenance</Alert.Title>
            <Alert.Description>Read-only access tonight from 22:00 to 23:00.</Alert.Description>
          </Alert.Root>
        </UsageExample>
        <UsageExample
          id="status-info"
          label="Info"
          description="Something worth knowing that needs no action.">
          <Alert.Root role="none" variant="info" className="max-w-lg w-full">
            <Alert.Title>New prices from 1 November</Alert.Title>
            <Alert.Description>The change shows on your next invoice.</Alert.Description>
          </Alert.Root>
        </UsageExample>
        <UsageExample
          id="status-success"
          label="Success"
          description="Things are working, or a task finished well.">
          <Alert.Root role="none" variant="success" className="max-w-lg w-full">
            <Alert.Title>All meters reporting</Alert.Title>
            <Alert.Description>Last sync completed two minutes ago.</Alert.Description>
          </Alert.Root>
        </UsageExample>
        <UsageExample
          id="status-warning"
          label="Warning"
          description="Something may go wrong, or needs attention soon.">
          <Alert.Root role="none" variant="warning" className="max-w-lg w-full">
            <Alert.Title>Sync delayed</Alert.Title>
            <Alert.Description>Facility data is more than an hour old.</Alert.Description>
          </Alert.Root>
        </UsageExample>
        <UsageExample
          id="status-destructive"
          label="Destructive"
          description="Something failed or blocks work now.">
          <Alert.Root role="none" variant="destructive" className="max-w-lg w-full">
            <Alert.Title>Two meters are offline</Alert.Title>
            <Alert.Description>Billing for those sites is paused until they reconnect.</Alert.Description>
          </Alert.Root>
        </UsageExample>
      </ExampleGrid>
      <Rule level="should">
        Pick the status from what the message means, not the color you want on the page.
      </Rule>

      <UsageHeading slug={SLUG} id="title-description-and-lists" />
      <ExampleGrid>
        <UsageExample
          id="shape-title-only"
          label="Title only"
          description="When the title says it all, leave out the description.">
          <Alert.Root role="none" variant="success" className="w-full">
            <Alert.Title>Changes saved</Alert.Title>
          </Alert.Root>
        </UsageExample>
        <UsageExample
          id="shape-list"
          label="With a list"
          description="The description can hold paragraphs and lists. It is never cut off.">
          <Alert.Root role="none" variant="warning" className="w-full">
            <Alert.Title>Before you move</Alert.Title>
            <Alert.Description>
              <p>Have these ready:</p>
              <ul className="list-disc ps-5">
                <li>The meter number</li>
                <li>The date you take over the keys</li>
              </ul>
            </Alert.Description>
          </Alert.Root>
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug={SLUG} id="add-an-action" />
      <ExampleGrid columns={1}>
        <UsageExample id="action" description="A warning with one action at its end.">
          <AlertWithAction />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>An alert has at most one action, a button at its end in the status color.</li>
        <li>
          <RuleText
            level="must"
            check={
              <>
                Checked by TypeScript: <code>onAction</code> and <code>actionLabel</code> come together.
              </>
            }>
            An action has both a label and something it does.
          </RuleText>
        </li>
        <li>
          <RuleText level="should">
            Write a label that makes sense without the alert text, such as Retry sync rather than Retry.
          </RuleText>
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="how-it-is-announced" />
      <ExampleGrid columns={3}>
        <UsageExample
          id="announce-interrupts"
          label="Interrupts"
          description="The default. Screen readers read the alert at once when it appears or changes. Keep it for errors and warnings that need attention now.">
          <Alert.Root variant="destructive" className="w-full">
            <Alert.Title>Payment failed</Alert.Title>
          </Alert.Root>
        </UsageExample>
        <UsageExample
          id="announce-waits"
          label="Waits its turn"
          description="For information, such as Draft saved. Read after the screen reader finishes speaking, and only when its text changes.">
          <Alert.Root role="status" variant="info" className="w-full">
            <Alert.Title>Draft saved</Alert.Title>
          </Alert.Root>
        </UsageExample>
        <UsageExample
          id="announce-none"
          label="Not announced"
          description="For a notice that is part of the page from the start. People find it while reading.">
          <Alert.Root role="none" className="w-full">
            <Alert.Title>Scheduled maintenance</Alert.Title>
          </Alert.Root>
        </UsageExample>
      </ExampleGrid>
      <Rule level="should">
        Tell the developer which of the three you need. Interrupting is right only when people must stop and
        act.
      </Rule>

      <UsageHeading slug={SLUG} id="write-the-message" />
      <ExampleGrid>
        <UsageExample
          id="message-do"
          tone="do"
          description="The title says what is wrong. The description says what it means for people.">
          <Alert.Root role="none" variant="destructive" className="w-full">
            <Alert.Title>Two meters are offline</Alert.Title>
            <Alert.Description>Billing for those sites is paused until they reconnect.</Alert.Description>
          </Alert.Root>
        </UsageExample>
        <UsageExample
          id="message-dont"
          tone="dont"
          description="The color and icon already say error. The words should say which problem and what happens now.">
          <Alert.Root role="none" variant="destructive" className="w-full">
            <Alert.Title>Error</Alert.Title>
            <Alert.Description>Something went wrong.</Alert.Description>
          </Alert.Root>
        </UsageExample>
      </ExampleGrid>
      <p>
        More in <Link href="/patterns/feedback">Feedback</Link>.
      </p>

      <UsageHeading slug={SLUG} id="accessibility" />
      <ul>
        <li>The icon is decorative. Screen readers skip it, so the title must say the status in words.</li>
        <li>
          The title is a heading, level 3 unless the page needs another level to keep its outline in order.
        </li>
        <li>The title and description follow document density: 14px when dense, 16px when comfortable.</li>
        <li>
          The alert takes no keyboard input. Only its action button, when there is one, is reached with Tab.
        </li>
        <li>
          <RuleText level="must" check="Checked in review.">
            Every alert has a title.
          </RuleText>
        </li>
      </ul>
    </UsagePage>
  );
}
