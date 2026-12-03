import type { ReactElement } from "react";

import Link from "next/link";

import { Button } from "@elmeragroup/fuse/button";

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
import { DialogPicture, ToastPicture } from "../../../../components/patterns/pictures";
import { EndAgreement } from "./demos/end-agreement";
import { SecondPress } from "./demos/second-press";
import { UndoRemoval } from "./demos/undo-removal";

const HREF = "/patterns/destructive-actions";
const SLUG = "destructive-actions";

export const metadata = pageMetadata(HREF);

export default function DestructiveActionsPatternPage(): ReactElement {
  return (
    <PatternPage href={HREF} source={`patterns/${SLUG}/page.tsx`}>
      <PatternHeading href={HREF} id="choose-by-loss" />
      <P>
        Match the friction to what can be lost: Undo for what can be restored, a second press for a small
        loss, and a dialog for what cannot be undone.
      </P>
      <PatternTable
        labelledBy="choose-by-loss"
        columns={[
          { label: "What can be lost", width: "w-[34%]" },
          { label: "Use", width: "w-[30%]" },
          { label: "How it works" },
        ]}
        rows={[
          [
            "Nothing: the change can be reversed",
            <>
              Undo, a <Link href="/components/toast">Toast</Link> action
            </>,
            "Do it at once, without asking, and offer Undo.",
          ],
          [
            "A small loss that is awkward to undo, such as a row in a list",
            <>
              A second press, <Link href="/components/confirm-button">ConfirmButton</Link>
            </>,
            "It fires on the second press only.",
          ],
          [
            "A large or permanent loss",
            <>
              A dialog, <Link href="/components/alert-dialog">AlertDialog</Link>
            </>,
            "Name what will be lost, and let Cancel take focus.",
          ],
        ]}
      />

      <PatternDemo href={HREF} slug={SLUG} id="undo" file="undo-removal.tsx">
        <UndoRemoval />
      </PatternDemo>
      <P>
        Choose <Part>Remove</Part> on a reading: it goes at once, and a toast offers <Part>Undo</Part>, which
        puts it back. The toast&apos;s <Code>actionProps</Code> render as <Code>Toast.Action</Code>.
      </P>

      <PatternDemo href={HREF} slug={SLUG} id="second-press" file="second-press.tsx">
        <SecondPress />
      </PatternDemo>
      <P>
        The first press on <Part>Remove</Part> arms the button and shows <Code>armedChildren</Code>. The
        second press removes the recipient. Escape, or moving focus away, disarms it without removing
        anything.
      </P>

      <PatternHeading href={HREF} id="write-the-consequence" />
      <PatternDemo href={HREF} slug={SLUG} id="dialog" file="end-agreement.tsx">
        <EndAgreement />
      </PatternDemo>
      <P>
        Choose <Part>End agreement</Part>. The dialog opens with focus on Cancel. Confirm, and the action
        stays pending until the request succeeds. The parts, top to bottom:
      </P>
      <Steps
        items={[
          <>
            <Part>Title.</Part> The <Code>title</Code> prop: the question, with the object it acts on. Never
            &quot;Are you sure?&quot;.
          </>,
          <>
            <Part>Consequence.</Part> The children, rendered as the dialog&apos;s description: what happens,
            when, and whether it can be undone.
          </>,
          <>
            <Part>Actions.</Part> Cancel has focus when the dialog opens. <Code>actionLabel</Code> repeats the
            verb and object from the title.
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
            "A reversible removal",
            <>
              Remove the item at once and raise a toast whose <Code>actionProps</Code> make an Undo{" "}
              <Code>Toast.Action</Code>. Restore the item if Undo is pressed.
            </>,
            "Your app",
          ],
          [
            "First press",
            <>
              ConfirmButton arms and shows <Code>armedChildren</Code>. It calls <Code>onConfirm</Code> on the
              second press only.
            </>,
            "Fuse",
          ],
          [
            "The dialog opens",
            "A destructive AlertDialog focuses Cancel, so an Enter press cancels. A click on the backdrop does not close it; Escape does.",
            "Fuse",
          ],
          [
            "The action runs",
            <>
              <Code>isPerformingAction</Code> shows it pending. The dialog stays open by default; close it
              once the removal succeeds.
            </>,
            "Fuse and your app",
          ],
          [
            "The item is gone",
            <>
              If the trigger went with the item, pass <Code>finalFocus</Code> to{" "}
              <Code>AlertDialog.Content</Code> so focus lands on the next row or the list.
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
            <div className="flex gap-2">
              <Button size="sm" variant="outline">
                Cancel
              </Button>
              <Button size="sm" variant="destructive">
                End agreement
              </Button>
            </div>
          }>
          Label the action with the verb and object: End agreement.
        </DoDont>
        <DoDont
          verdict="dont"
          preview={
            <div className="flex gap-2">
              <Button size="sm" variant="outline">
                No
              </Button>
              <Button size="sm">Yes</Button>
            </div>
          }>
          Use Yes and No, which make people reread the question.
        </DoDont>
        <DoDont verdict="do" preview={<ToastPicture title="Reading removed" action="Undo" mark="none" />}>
          Offer Undo for what can be restored.
        </DoDont>
        <DoDont
          verdict="dont"
          preview={
            <DialogPicture
              title="Are you sure?"
              actions={
                <>
                  <Button size="xs" variant="outline">
                    Cancel
                  </Button>
                  <Button size="xs">OK</Button>
                </>
              }
            />
          }>
          Confirm every removal with &quot;Are you sure?&quot;. People learn to click through the dialog.
        </DoDont>
      </DoDontGrid>

      <PatternHeading href={HREF} id="accessibility" />
      <AccessibilitySplit
        fuse={[
          "Focusing Cancel when a destructive AlertDialog opens.",
          <>
            Announcing ConfirmButton&apos;s armed state, which <Code>armedAriaLabel</Code> overrides.
          </>,
          "Keeping a pending action focusable.",
        ]}
        app={[
          "States the consequence in words, not only in red.",
          "Sends focus somewhere sensible when the removed item took the trigger with it.",
          <>
            Keeps the Undo window long enough to reach by keyboard, through the toast&apos;s{" "}
            <Code>timeout</Code>.
          </>,
        ]}
      />

      <PatternHeading href={HREF} id="components-used" />
      <ComponentsUsed rows={[{ names: ["ConfirmButton", "AlertDialog", "Toast", "Button"] }]} />

      <PatternHeading href={HREF} id="related" />
      <Related
        links={[
          {
            eyebrow: "Pattern",
            title: "Feedback",
            description: "Toasts and dialogs",
            href: "/patterns/feedback",
          },
          {
            eyebrow: "Pattern",
            title: "Data display",
            description: "Row actions in a table",
            href: "/patterns/data-display",
          },
          {
            eyebrow: "Pattern",
            title: "Loading",
            description: "A pending action",
            href: "/patterns/loading",
          },
        ]}
      />
    </PatternPage>
  );
}
