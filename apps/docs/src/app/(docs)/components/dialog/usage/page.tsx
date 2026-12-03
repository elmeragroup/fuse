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
  DialogAnatomy,
  DialogFooterClose,
  DialogLongContent,
  DialogSize,
  DialogTitleExample,
} from "./examples";

const SLUG = "dialog";

export const metadata = usageMetadata(SLUG);

export default function DialogUsagePage(): ReactElement {
  return (
    <UsagePage slug={SLUG}>
      <UsageHeading slug={SLUG} id="when-to-use-it" />
      <WhenToUse
        useTitle="Use a dialog"
        use={[
          "For a short task that needs the page to wait, such as a call-back form.",
          "For content people read and then close, such as terms.",
        ]}
        instead={[
          <>
            A decision people must answer before the app goes on: an{" "}
            <Link href="/components/alert-dialog">alert dialog</Link>. A press outside does not close it.
          </>,
          <>
            A panel that slides in from the edge of the screen: a <Link href="/components/sheet">sheet</Link>.
          </>,
          <>
            Content next to its trigger while the page stays usable: a{" "}
            <Link href="/components/popover">popover</Link>.
          </>,
        ]}
      />

      <UsageHeading slug={SLUG} id="anatomy" />
      <ExampleGrid columns={1}>
        <UsageExample id="anatomy-example" description="Open the dialog to see its parts.">
          <DialogAnatomy />
        </UsageExample>
      </ExampleGrid>
      <ol>
        <li>
          <strong>Title.</strong> Names the dialog for screen readers.
        </li>
        <li>
          <strong>Description.</strong> Optional muted text under the title, read with it.
        </li>
        <li>
          <strong>Footer.</strong> The actions, in a row at the end. On narrow screens they stack, and the
          last one goes on top.
        </li>
        <li>
          <strong>Close button.</strong> A plain X in the corner, shown by default.
        </li>
        <li>
          <strong>Scrim.</strong> A light tint over the page, which also blurs it.
        </li>
      </ol>
      <p>Anything else, such as a form, goes between the title and the footer.</p>

      <UsageHeading slug={SLUG} id="size" />
      <p>Size sets the dialog&apos;s widest width. It never grows past 90% of the screen width.</p>
      <ExampleGrid columns={3}>
        <UsageExample id="size-sm" label="sm" description="Small.">
          <DialogSize size="sm" label="Open a small dialog" />
        </UsageExample>
        <UsageExample id="size-md" label="md" description="The default.">
          <DialogSize size="md" label="Open a default dialog" />
        </UsageExample>
        <UsageExample
          id="size-4xl"
          label="4xl"
          description="For content that needs the room, such as a table.">
          <DialogSize size="4xl" label="Open a wide dialog" />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>
          Small to 7xl follow the standard container widths. 8xl, 9xl and 10xl stop at 1366, 1536 and 1920
          pixels.
        </li>
        <li>
          <RuleText level="should">
            Keep the default for short tasks. Go wider only when the content needs the room, such as a table.
          </RuleText>
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="ways-to-close" />
      <ExampleGrid>
        <UsageExample
          id="close-corner"
          label="Corner button"
          description="Shown by default. Screen readers call it Close, in the user's language.">
          <DialogAnatomy />
        </UsageExample>
        <UsageExample
          id="close-footer"
          label="Footer button"
          description="An outline button after the footer actions. You can rename it, for example to Cancel.">
          <DialogFooterClose />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>
          <strong>Escape key.</strong> Closes the dialog. Focus goes back to what opened it.
        </li>
        <li>
          <strong>Press outside.</strong> A press on the scrim closes it. An alert dialog stays open.
        </li>
      </ul>
      <Rule level="must">
        If you hide the corner button, keep a close button inside the dialog, such as Cancel in the footer.
        Touch screen reader users need it to leave.
      </Rule>

      <UsageHeading slug={SLUG} id="long-content" />
      <ExampleGrid columns={1}>
        <UsageExample id="long-example" description="The dialog opens at its title, and the content scrolls.">
          <DialogLongContent />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>The dialog grows to the screen height less 32 pixels, then scrolls.</li>
        <li>
          <RuleText level="should">
            Open long content at its title, so people start reading at the top instead of at the first button.
          </RuleText>
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="write-the-title" />
      <ExampleGrid>
        <UsageExample
          id="title-do"
          tone="do"
          description="The same words as the button that opened it. People know they are in the right place.">
          <DialogTitleExample title="Move the meter reading" />
        </UsageExample>
        <UsageExample
          id="title-dont"
          tone="dont"
          description="A vague title, such as Please note, makes people read the whole dialog to learn what it is for.">
          <DialogTitleExample title="Please note" />
        </UsageExample>
      </ExampleGrid>
      <Rule level="must">Every dialog has a title. It is the dialog&apos;s name.</Rule>

      <UsageHeading slug={SLUG} id="accessibility" />
      <ul>
        <li>
          When it opens, focus moves to the first thing inside you can tab to. Opened by touch, the dialog
          itself takes focus, so the on-screen keyboard stays down.
        </li>
        <li>While it is open, focus stays inside, and the page behind cannot be scrolled or pressed.</li>
        <li>Escape closes it, and focus returns to the button that opened it.</li>
        <li>The title names the dialog and the description is read with it.</li>
        <li>
          The corner and footer close buttons are named in the user&apos;s language, such as Close or{" "}
          <span lang="nb">Lukk</span>.
        </li>
      </ul>
    </UsagePage>
  );
}
