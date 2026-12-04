import type { ReactElement } from "react";

import Link from "next/link";

import {
  ExampleGrid,
  RuleText,
  UsageExample,
  UsageHeading,
  UsagePage,
  usageMetadata,
  WhenToUse,
} from "../../../../../components/usage-page";
import { ToastButton } from "./examples";

const SLUG = "toast";

export const metadata = usageMetadata(SLUG);

export default function ToastUsagePage(): ReactElement {
  return (
    <UsagePage slug={SLUG}>
      <UsageHeading slug={SLUG} id="when-to-use-it" />
      <WhenToUse
        useTitle="Use a toast"
        use={[
          "To confirm something people just did: Draft saved.",
          "To report work that finished in the background: Readings synced.",
          "To offer a quick undo after a delete.",
        ]}
        instead={[
          <>
            The message must stay until it is dealt with: an <Link href="/components/alert">alert</Link> in
            the page.
          </>,
          <>
            People must answer before they go on: an <Link href="/components/alert-dialog">alert dialog</Link>
            .
          </>,
          "A field has a problem: the field's own error text.",
        ]}
      />

      <UsageHeading slug={SLUG} id="choose-a-status" />
      <p>The status sets the color and the icon. Leave it out for a plain, neutral toast.</p>
      <ExampleGrid columns={3}>
        <UsageExample id="status-neutral" label="Neutral" description="No status. Routine confirmations.">
          <ToastButton label="Save draft" title="Draft saved" description="You can finish it later." />
        </UsageExample>
        <UsageExample id="status-success" label="Success" description="Something finished as planned.">
          <ToastButton
            label="Save reading"
            type="success"
            title="Reading saved"
            description="The meter reading is stored."
          />
        </UsageExample>
        <UsageExample id="status-info" label="Info" description="Something worth knowing, nothing to fix.">
          <ToastButton
            label="Refresh prices"
            type="info"
            title="Prices refreshing"
            description="Spot prices update every 15 minutes."
          />
        </UsageExample>
        <UsageExample id="status-warning" label="Warning" description="Something may go wrong soon.">
          <ToastButton
            label="Check credit"
            type="warning"
            title="Low credit"
            description="Top up before the next invoice."
          />
        </UsageExample>
        <UsageExample
          id="status-error"
          label="Error"
          description="Something failed. Screen readers announce it at once.">
          <ToastButton
            label="Send invoice"
            type="error"
            title="Could not send the invoice"
            description="Check the connection and try again."
          />
        </UsageExample>
        <UsageExample
          id="status-loading"
          label="Loading"
          description="Work in progress. It can turn into the result.">
          <ToastButton
            label="Sync readings"
            type="loading"
            title="Syncing readings"
            description="Three meters are reporting."
          />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>
          <RuleText level="should">
            Keep error for real failures. It interrupts screen readers, so a routine message marked as an
            error talks over people.
          </RuleText>
        </li>
        <li>
          <RuleText level="should">
            Use a loading toast only for work people started and are waiting for. Turn it into the result when
            the work ends.
          </RuleText>
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="behavior" />
      <ExampleGrid columns={1}>
        <UsageExample
          id="behavior-undo"
          description="Show a few toasts: the newest one sits in front, older ones tucked behind it. Pointing at the stack spreads it out.">
          <ToastButton
            label="Delete invoice"
            title="Invoice deleted"
            description="You can restore it for a short time."
            undo
          />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>
          <strong>Leaves on its own.</strong> After 5 seconds by default. The timer pauses while a pointer
          rests on the stack, while focus is inside it, and while the window is in the background.
        </li>
        <li>
          <strong>Stacks.</strong> Three toasts show at once by default. When a new one arrives past the
          limit, the oldest fades out.
        </li>
        <li>
          <strong>Dismisses.</strong> Press the close button, or swipe the toast toward its edge or its side.
        </li>
        <li>
          <strong>Sits in a corner.</strong> Bottom right by default, with six placements on wider screens. On
          a phone it always sits at the bottom, across the screen.
        </li>
        <li>
          <strong>Offers one action.</strong> A toast can carry one small action, such as Undo.
        </li>
        <li>
          <strong>Shows progress.</strong> A loading toast can change into the success or error toast when the
          work ends.
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="write-the-message" />
      <ExampleGrid>
        <UsageExample
          id="message-do"
          tone="do"
          description="The title says what happened. The sentence says what to do next.">
          <ToastButton
            label="Send invoice"
            type="error"
            title="Could not send the invoice"
            description="Check the connection and try again."
          />
        </UsageExample>
        <UsageExample
          id="message-dont"
          tone="dont"
          description="Error, Something went wrong: people learn nothing they can act on, and the toast is gone before they can ask.">
          <ToastButton label="Send invoice" type="error" title="Error" description="Something went wrong." />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>
          <RuleText level="should">
            Keep it to a short title and at most one short sentence. People may only glance at it.
          </RuleText>
        </li>
        <li>
          <RuleText level="must">
            Never put the only way to do something in a toast. It leaves on its own, so an action in it is a
            shortcut, not the only path.
          </RuleText>
        </li>
        <li>
          <RuleText level="should">Name the thing that changed: Reading saved, not Saved.</RuleText>
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="accessibility" />
      <ul>
        <li>Toasts appear in a region named Notifications, in the user&apos;s language.</li>
        <li>
          Screen readers read a new toast once they finish what they are saying. Errors are read at once.
        </li>
        <li>
          Press F6 to jump to the notifications. The timers pause while you are there. Escape closes the toast
          in focus.
        </li>
        <li>The timer also pauses while a pointer rests on a toast, so there is time to read it.</li>
        <li>The close button is named Close, in the user&apos;s language.</li>
        <li>
          <RuleText level="must">
            Don&apos;t use a toast for something people must read or answer to go on. Use an{" "}
            <Link href="/components/alert-dialog">alert dialog</Link>.
          </RuleText>
        </li>
      </ul>
    </UsagePage>
  );
}
