import type { ReactElement } from "react";

import Link from "next/link";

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
import {
  AlertDialogActionUnavailable,
  AlertDialogAnatomy,
  AlertDialogNeutral,
  AlertDialogWorking,
  AlertDialogWritingDo,
  AlertDialogWritingDont,
} from "./examples";

const SLUG = "alert-dialog";

export const metadata = usageMetadata(SLUG);

export default function AlertDialogUsagePage(): ReactElement {
  return (
    <UsagePage slug={SLUG}>
      <UsageHeading slug={SLUG} id="when-to-use-it" />
      <WhenToUse
        useTitle="Use an alert dialog"
        use={[
          "To confirm an action whose consequences people need to read first, such as deleting an order.",
          "When people must answer before they go on. A stray click outside does not dismiss it.",
        ]}
        instead={[
          <>
            A form, details or other modal content that people may close by clicking outside: a{" "}
            <Link href="/components/dialog">dialog</Link>.
          </>,
          <>
            A quick confirmation that needs no explanation: a{" "}
            <Link href="/components/confirm-button">confirm button</Link>, which asks for a second press.
          </>,
          <>
            A status message that should not block the page: an <Link href="/components/alert">alert</Link>.
          </>,
        ]}
      />

      <UsageHeading slug={SLUG} id="anatomy" />
      <p>
        Every alert dialog has the same four parts: a title that asks the question, an icon, a sentence on
        what happens, and two buttons. There is no close button in the corner.
      </p>
      <ExampleGrid columns={1}>
        <UsageExample id="anatomy-example" description="Open the alert dialog to see its parts.">
          <AlertDialogAnatomy />
        </UsageExample>
      </ExampleGrid>
      <ol>
        <li>
          <strong>Title:</strong> the question the dialog asks.
        </li>
        <li>
          <strong>Icon</strong> at the end of the title&apos;s first line. It follows the variant unless you
          choose another.
        </li>
        <li>
          <strong>Description:</strong> what happens if people confirm.
        </li>
        <li>
          <strong>Cancel, then the action.</strong> A destructive dialog opens with focus on Cancel.
        </li>
      </ol>

      <UsageHeading slug={SLUG} id="choose-a-variant" />
      <p>The variant sets the action button&apos;s color, the icon and where focus starts.</p>
      <ExampleGrid>
        <UsageExample
          id="variant-destructive"
          label="Destructive"
          description="The default. For deleting and anything that cannot be undone. Focus starts on Cancel.">
          <AlertDialogAnatomy />
        </UsageExample>
        <UsageExample
          id="variant-neutral"
          label="Neutral"
          description="For a decision that is safe to take, such as archiving a meter. Focus starts on the action.">
          <AlertDialogNeutral />
        </UsageExample>
      </ExampleGrid>
      <Rule level="should">
        Keep the destructive variant for anything that deletes or cannot be undone, so focus starts on the
        safe answer.
      </Rule>

      <UsageHeading slug={SLUG} id="size" />
      <ul>
        <li>The default width fits a title, a sentence and two buttons. Use it almost everywhere.</li>
        <li>Widths go from small up to 10XL. The dialog never grows past 90% of the screen&apos;s width.</li>
        <li>
          If the content needs a wide dialog, it is probably not a confirmation. Use a{" "}
          <Link href="/components/dialog">dialog</Link>.
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="states-and-behavior" />
      <ExampleGrid columns={3}>
        <UsageExample
          id="state-working"
          label="Working"
          description="The action shows a spinner and ignores presses while it runs. Cancel stays available.">
          <AlertDialogWorking />
        </UsageExample>
        <UsageExample
          id="state-unavailable"
          label="Action unavailable"
          description="The action can be turned off while Cancel stays on. Say in the description what people must do first.">
          <AlertDialogActionUnavailable />
        </UsageExample>
        <UsageExample
          id="state-modal"
          label="Must be answered"
          description="Always modal. Clicking outside does nothing. Cancel and Escape close it.">
          <AlertDialogNeutral />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>
          By default the action does not close the dialog. It closes when the work succeeds, so a failure can
          be shown in place.
        </li>
        <li>For an action that cannot fail, the dialog can close as soon as people press it.</li>
      </ul>

      <UsageHeading slug={SLUG} id="write-the-content" />
      <ExampleGrid>
        <UsageExample
          id="content-do"
          tone="do"
          description="Remove this contract? The title asks the question. The action repeats its verb. The body says what happens next.">
          <AlertDialogWritingDo />
        </UsageExample>
        <UsageExample
          id="content-dont"
          tone="dont"
          description="Are you sure? People must read the page behind to know what they agree to. Yes and No hide the outcome.">
          <AlertDialogWritingDont />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>
          <RuleText level="must" check="Checked by TypeScript: title and actionLabel are required.">
            Every alert dialog has a title and an action label.
          </RuleText>
        </li>
        <li>
          <RuleText level="should">
            Write the title as a question, and the description as what happens if people confirm.
          </RuleText>
        </li>
        <li>
          <RuleText level="should">
            Keep the translated Cancel unless a clearer label helps, such as Keep the contract.
          </RuleText>
        </li>
      </ul>
      <p>
        More in <Link href="/patterns/destructive-actions">Destructive actions</Link>.
      </p>

      <UsageHeading slug={SLUG} id="accessibility" />
      <ul>
        <li>Screen readers announce an alert dialog, named by its title and described by its body text.</li>
        <li>
          Focus stays inside the dialog while it is open. Tab and Shift+Tab move between its two buttons.
        </li>
        <li>Escape closes it and returns focus to the button that opened it.</li>
        <li>A destructive dialog opens on Cancel, so pressing Enter right away does not delete anything.</li>
        <li>Cancel comes translated in English, Norwegian, Swedish and Finnish.</li>
        <li>
          <RuleText
            level="must"
            check={
              <>
                Checked by TypeScript: AlertDialog takes no <code>modal</code> prop.
              </>
            }>
            It stays modal.
          </RuleText>
        </li>
        <li>A backdrop click does not close it.</li>
      </ul>
    </UsagePage>
  );
}
