import type { ReactElement } from "react";

import Link from "next/link";

import { Button } from "@elmeragroup/fuse/button";
import { ArrowRight, Plus } from "@elmeragroup/fuse/icons";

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
import { IconOnlyButton } from "./examples";

const SLUG = "button";

export const metadata = usageMetadata(SLUG);

export default function ButtonUsagePage(): ReactElement {
  return (
    <UsagePage slug={SLUG}>
      <UsageHeading slug={SLUG} id="when-to-use-it" />
      <WhenToUse
        useTitle="Use a button"
        use={["To do something: save, send, add, confirm.", "To open a dialog, sheet or menu."]}
        instead={[
          "Going to another page: a link.",
          <>
            Turning a setting on or off: a <Link href="/components/switch">switch</Link>.
          </>,
          <>
            Deleting for good: a <Link href="/components/confirm-button">confirm button</Link> or an{" "}
            <Link href="/components/alert-dialog">alert dialog</Link>.
          </>,
        ]}
      />

      <UsageHeading slug={SLUG} id="choose-a-variant" />
      <p>The variant tells people how important an action is.</p>
      <Rule level="should">Give each view or dialog one main action, and make everything else quieter.</Rule>
      <ExampleGrid columns={3}>
        <UsageExample id="variant-default" label="Default" description="The main action. One per view.">
          <Button>Save</Button>
        </UsageExample>
        <UsageExample
          id="variant-secondary"
          label="Secondary"
          description="Supporting actions next to the main one.">
          <Button variant="secondary">Add another</Button>
        </UsageExample>
        <UsageExample
          id="variant-outline"
          label="Outline"
          description="The alternative to the main action, such as Cancel.">
          <Button variant="outline">Cancel</Button>
        </UsageExample>
        <UsageExample
          id="variant-ghost"
          label="Ghost"
          description="Quiet actions repeated in tables, cards and toolbars.">
          <Button variant="ghost">Edit</Button>
        </UsageExample>
        <UsageExample
          id="variant-destructive"
          label="Destructive"
          description="Actions that delete or cannot be undone. Confirm them first.">
          <Button variant="destructive">Delete agreement</Button>
        </UsageExample>
        <UsageExample
          id="variant-success"
          label="Success"
          description="A positive decision, such as approving. Use it rarely.">
          <Button variant="success">Approve</Button>
        </UsageExample>
        <UsageExample
          id="variant-link"
          label="Link"
          description="An action that sits in text. For going to a page, use a real link.">
          <Button variant="link">Show details</Button>
        </UsageExample>
      </ExampleGrid>
      <ExampleGrid columns={1}>
        <UsageExample
          id="variant-pair"
          description="One main action, its alternative beside it, the main action last.">
          <div className="max-w-md flex w-full flex-col gap-4">
            <div className="flex flex-col gap-1">
              <p className="text-base font-medium">Move your agreement?</p>
              <p className="text-sm text-muted-foreground">
                We will move it to your new address from 1 December.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline">Cancel</Button>
              <Button>Move agreement</Button>
            </div>
          </div>
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug={SLUG} id="size" />
      <ExampleGrid columns={1}>
        <UsageExample id="sizes" description="Extra small, small, default and large.">
          <Button size="xs">Extra small</Button>
          <Button size="sm">Small</Button>
          <Button>Default</Button>
          <Button size="lg">Large</Button>
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>Use the default size almost everywhere.</li>
        <li>Small and extra small fit dense tables and toolbars.</li>
        <li>Don&apos;t change the size to fix spacing. Comfortable density already makes buttons roomier.</li>
      </ul>

      <UsageHeading slug={SLUG} id="icons" />
      <ExampleGrid columns={3}>
        <UsageExample id="icon-leading" label="Leading icon" description="Before the label.">
          <Button>
            <Plus data-icon="inline-start" />
            Add meter
          </Button>
        </UsageExample>
        <UsageExample id="icon-trailing" label="Trailing icon" description="After the label.">
          <Button variant="outline">
            Next
            <ArrowRight data-icon="inline-end" />
          </Button>
        </UsageExample>
        <UsageExample
          id="icon-only"
          label="Icon only"
          description="Named Settings for screen readers, with a tooltip in the same words.">
          <IconOnlyButton />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>
          <RuleText level="should">
            Add an icon when it makes the action quicker to recognize, not for decoration.
          </RuleText>
        </li>
        <li>
          <RuleText
            level="must"
            check={
              <>
                Checked by TypeScript: the icon sizes require <code>aria-label</code>.
              </>
            }>
            An icon-only button has a name that screen readers say.
          </RuleText>
        </li>
        <li>
          <RuleText level="should">
            Give an icon-only button a tooltip with the same words as its name.
          </RuleText>
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="states" />
      <ExampleGrid columns={3}>
        <UsageExample
          id="state-working"
          label="Working"
          description="A spinner shows while the action runs, and the button keeps focus. Change the label to say what is happening.">
          <Button isPending>Saving</Button>
        </UsageExample>
        <UsageExample
          id="state-unavailable"
          label="Unavailable"
          description="Prefer an enabled button that explains what is missing. If you must disable it, say why next to it.">
          <Button disabled>Send</Button>
        </UsageExample>
        <UsageExample
          id="state-focused"
          label="Focused"
          description="Every button shows a clear ring when reached by keyboard. Never hide it. Press Tab to see it here.">
          <Button>Save</Button>
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug={SLUG} id="write-the-label" />
      <ExampleGrid>
        <UsageExample
          id="label-do"
          tone="do"
          description="A verb and its object, in sentence case. People know what happens before they click.">
          <Button lang="nb">Bekreft flytting</Button>
        </UsageExample>
        <UsageExample
          id="label-dont"
          tone="dont"
          description="OK, Yes and Submit make people reread the question to know what they agreed to.">
          <Button>OK</Button>
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug={SLUG} id="accessibility" />
      <ul>
        <li>Works with Enter and Space, and with a screen reader, without extra work.</li>
        <li>Every button is at least 24 by 24 pixels to tap, at both densities.</li>
        <li>The label is the name people hear, so the words on screen are the words read out.</li>
        <li>
          <RuleText level="must" check="Checked in review.">
            Keep the focus ring visible.
          </RuleText>
        </li>
      </ul>
    </UsagePage>
  );
}
