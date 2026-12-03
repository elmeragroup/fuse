import type { ReactElement } from "react";

import Link from "next/link";

import { Button } from "@elmeragroup/fuse/button";
import { TextField } from "@elmeragroup/fuse/text-field";

import { pageMetadata } from "../../../../components/docs-page";
import { PatternDemo } from "../../../../components/patterns/pattern-demo";
import {
  AccessibilitySplit,
  Bullets,
  Callout,
  Code,
  ComponentsUsed,
  DecisionCard,
  DecisionGrid,
  DoDont,
  DoDontGrid,
  P,
  Part,
  PatternHeading,
  PatternPage,
  PatternTable,
  Related,
} from "../../../../components/patterns/pattern-kit";
import { AlertPicture, DialogPicture, ToastPicture } from "../../../../components/patterns/pictures";
import { FeedbackExample } from "./demos/feedback-example";

const HREF = "/patterns/feedback";

export const metadata = pageMetadata(HREF);

export default function FeedbackPatternPage(): ReactElement {
  return (
    <PatternPage href={HREF} source="patterns/feedback/page.tsx">
      <PatternHeading href={HREF} id="when-to-use" />
      <P>
        Tell people what happened, where it happened, at the volume the news deserves. Choose by what happened
        and how long it stays true.
      </P>
      <DecisionGrid>
        <DecisionCard
          title="Toast"
          code="Toast"
          align="end"
          preview={<ToastPicture title="Address saved" description="Storgata 1, Bergen" action="Undo" />}>
          An action finished and people can carry on. It dismisses on its own, so never put the only copy of
          something important in it.
        </DecisionCard>
        <DecisionCard
          title="Alert"
          code="Alert"
          preview={
            <AlertPicture
              variant="warning"
              title="Your fixed price ends on 1 November"
              description="Choose a new agreement to keep a fixed price."
              action="See agreements"
            />
          }>
          A state of the page or a section stays true until something changes. The alert stays where it is
          until then.
        </DecisionCard>
        <DecisionCard
          title="Field error"
          code="Field.Error"
          align="stack"
          preview={
            <TextField
              label="Address"
              isInvalid
              errorMessage="Enter the street address."
              className="w-full"
            />
          }>
          One field&apos;s value is wrong. The error goes directly under that field, in{" "}
          <Code>Field.Error</Code>. See <Link href="/patterns/forms">Forms</Link>.
        </DecisionCard>
        <DecisionCard
          title="Alert dialog"
          code="AlertDialog"
          scrim
          preview={
            <DialogPicture
              title="Remove the saved card?"
              description="You need to add a card again before your next payment."
              actions={
                <>
                  <Button size="sm" variant="outline">
                    Cancel
                  </Button>
                  <Button size="sm" variant="destructive">
                    Remove card
                  </Button>
                </>
              }
            />
          }>
          People must decide before they continue, usually before something is lost. A destructive dialog
          opens with Cancel focused.
        </DecisionCard>
      </DecisionGrid>

      <PatternDemo href={HREF} slug="feedback" id="example" file="feedback-example.tsx">
        <FeedbackExample />
      </PatternDemo>
      <P>One settings screen uses each kind of feedback once:</P>
      <Bullets
        items={[
          <>
            <Part>Alert.</Part> The fixed price ending is a state of the account, so a warning Alert holds it
            with an action that names what it does.
          </>,
          <>
            <Part>Field error.</Part> Clear the address and choose <Part>Save address</Part>: the error shows
            under the field.
          </>,
          <>
            <Part>Toast.</Part> Save a filled-in address: a success toast confirms it, with <Part>Undo</Part>{" "}
            to put the old address back.
          </>,
          <>
            <Part>AlertDialog.</Part> <Part>Remove saved card</Part> asks first, shows the action as pending
            while the removal runs, then closes and confirms with a toast.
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
            "A save succeeds",
            <>
              Raise a success toast. If the change can be reversed, give it an Undo action through{" "}
              <Code>actionProps</Code>, which the toast renders as <Code>Toast.Action</Code>.
            </>,
            "Your app",
          ],
          [
            "A save takes a while",
            <>
              <Code>toastManager.promise</Code> shows a loading toast, then success or error. The error toast
              does not handle the rejection, so handle the promise it returns.
            </>,
            "Fuse and your app",
          ],
          [
            "An error on the page",
            <>
              An Alert is announced at once, because its <Code>role</Code> defaults to <Code>alert</Code>.
            </>,
            "Fuse",
          ],
          [
            "Information on the page",
            <>
              Pass <Code>role=&quot;status&quot;</Code> so it is announced politely. Keep the Alert mounted
              and swap its children, or screen readers miss the change.
            </>,
            "Your app",
          ],
          [
            "Confirming a removal",
            <>
              The destructive AlertDialog focuses Cancel. <Code>isPerformingAction</Code> shows the action as
              pending; close the dialog after the removal succeeds.
            </>,
            "Fuse and your app",
          ],
        ]}
      />
      <Callout tone="info" title="One toast stack per app">
        Mount one <Code>Toast.Provider</Code> and one <Code>Toast.Viewport</Code> at the root. Code outside
        React, such as a query-cache listener, raises toasts through a manager from{" "}
        <Code>Toast.createToastManager()</Code>, passed to the provider&apos;s <Code>toastManager</Code>.
      </Callout>

      <PatternHeading href={HREF} id="do-and-dont" />
      <DoDontGrid>
        <DoDont
          verdict="do"
          align="end"
          preview={<ToastPicture title="Address saved" action="Undo" mark="none" />}>
          Confirm good news quietly, and offer Undo where you can.
        </DoDont>
        <DoDont
          verdict="dont"
          scrim
          preview={
            <DialogPicture
              title="Success!"
              description="Your address was saved."
              actions={<Button size="sm">OK</Button>}
            />
          }>
          Interrupt people with a dialog to tell them something went well.
        </DoDont>
        <DoDont
          verdict="do"
          align="stack"
          preview={
            <AlertPicture variant="destructive" title="Invoice 1042 is overdue" action="Pay invoice 1042" />
          }>
          Keep a problem people must act on in an Alert, with an action that names what it does, such as “Pay
          invoice 1042”.
        </DoDont>
        <DoDont
          verdict="dont"
          align="end"
          preview={<ToastPicture title="Invoice 1042 is overdue" action="Click here" mark="none" />}>
          Put a problem in a toast that disappears, or label its action vaguely, such as “Click here”.
        </DoDont>
      </DoDontGrid>

      <PatternHeading href={HREF} id="accessibility" />
      <AccessibilitySplit
        fuse={[
          <>
            Announcing an Alert at once, through its default <Code>alert</Code> role.
          </>,
          "Focusing Cancel when a destructive AlertDialog opens.",
          <>
            Giving error toasts <Code>high</Code> priority, which screen readers announce at once.
          </>,
          "A close button on every built-in toast, and swiping a toast away toward its edge.",
          "Naming the toast stack as a landmark, “Notifications” from the locale dictionary.",
        ]}
        app={[
          <>
            Passes <Code>role=&quot;status&quot;</Code> for information, and keeps that Alert mounted.
          </>,
          "Never makes a toast the only way to reach an action.",
          <>
            Writes an Alert <Code>actionLabel</Code> that makes sense without the alert text.
          </>,
        ]}
      />

      <PatternHeading href={HREF} id="components-used" />
      <ComponentsUsed
        rows={[
          { names: ["Toast"] },
          { names: ["Alert"] },
          { names: ["AlertDialog"] },
          { names: ["Form", "Field", "TextField"] },
          { names: ["Button"] },
        ]}
      />

      <PatternHeading href={HREF} id="related" />
      <Related
        links={[
          {
            eyebrow: "Pattern",
            title: "Forms",
            description: "Errors under each field",
            href: "/patterns/forms",
          },
          {
            eyebrow: "Pattern",
            title: "Loading",
            description: "What to show while you wait",
            href: "/patterns/loading",
          },
          {
            eyebrow: "Pattern",
            title: "Destructive actions",
            description: "Confirm, undo and name the loss",
            href: "/patterns/destructive-actions",
          },
        ]}
      />
    </PatternPage>
  );
}
