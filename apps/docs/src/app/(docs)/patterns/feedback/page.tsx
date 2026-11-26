import type { ReactElement } from "react";

import Link from "next/link";

import { DemoFrame } from "../../../../components/demo-frame";
import { DocsPage, pageMetadata } from "../../../../components/docs-page";
import { DocsTable } from "../../../../components/docs-table";
import { FeedbackExample } from "./demos/feedback-example";

const HREF = "/patterns/feedback";

/** The id of the `when-to-use` heading, which names the table under it. */
const WHEN_TO_USE_ID = "when-to-use";
/** The id of the `behaviour` heading, which names the table under it. */
const BEHAVIOUR_ID = "behaviour";
/** The id of the `do-and-dont` heading, which names the table under it. */
const DO_AND_DONT_ID = "do-and-dont";

export const metadata = pageMetadata(HREF);

export default function FeedbackPatternPage(): ReactElement {
  return (
    <DocsPage href={HREF}>
      <h2 id={WHEN_TO_USE_ID}>When to use which</h2>
      <p>
        Tell people what happened, where it happened, at the volume the news deserves. Choose by what happened
        and how long it stays true.
      </p>
      <DocsTable.Wrap aria-labelledby={WHEN_TO_USE_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">Feedback</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Use it when</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>
                <Link href="/components/toast">Toast</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                An action finished and people can carry on. It dismisses on its own, so never put the only
                copy of something important in it.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                <Link href="/components/alert">Alert</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                A state of the page or a section stays true until something changes. The alert stays where it
                is until then.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                <Link href="/components/field">Field</Link> error
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                One field&apos;s value is wrong. The error goes directly under that field, in{" "}
                <code>Field.Error</code>. See <Link href="/patterns/forms">Forms</Link>.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                <Link href="/components/alert-dialog">AlertDialog</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                People must decide before they continue, usually before something is lost. A destructive
                dialog opens with Cancel focused.
              </DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <DemoFrame section="patterns" slug="feedback" id="example" title="Example" file="feedback-example.tsx">
        <FeedbackExample />
      </DemoFrame>
      <p>One settings screen uses each kind of feedback once:</p>
      <ul>
        <li>
          <strong>Alert.</strong> The fixed price ending is a state of the account, so a warning Alert holds
          it with an action that names what it does.
        </li>
        <li>
          <strong>Field error.</strong> Clear the address and choose <strong>Save address</strong>: the error
          shows under the field.
        </li>
        <li>
          <strong>Toast.</strong> Save a filled-in address: a success toast confirms it, with{" "}
          <strong>Undo</strong> to put the old address back.
        </li>
        <li>
          <strong>AlertDialog.</strong> <strong>Remove saved card</strong> asks first, shows the action as
          pending while the removal runs, then closes and confirms with a toast.
        </li>
      </ul>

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
              <DocsTable.BodyCell>A save succeeds</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Raise a success toast. If the change can be reversed, give it an Undo action through{" "}
                <code>actionProps</code>, which the toast renders as <code>Toast.Action</code>.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>A save takes a while</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <code>toastManager.promise</code> shows a loading toast, then success or error. The error
                toast does not handle the rejection, so handle the promise it returns.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse and your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>An error on the page</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                An Alert is announced at once, because its <code>role</code> defaults to <code>alert</code>.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Information on the page</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Pass <code>role=&quot;status&quot;</code> so it is announced politely. Keep the Alert mounted
                and swap its children, or screen readers miss the change.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Confirming a removal</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                The destructive AlertDialog focuses Cancel. <code>isPerformingAction</code> shows the action
                as pending; close the dialog after the removal succeeds.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse and your app</DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>
      <p>
        <strong>One toast stack per app.</strong> Mount one <code>Toast.Provider</code> and one{" "}
        <code>Toast.Viewport</code> at the root. Code outside React, such as a query-cache listener, raises
        toasts through a manager from <code>Toast.createToastManager()</code>, passed to the provider&apos;s{" "}
        <code>toastManager</code>.
      </p>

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
              <DocsTable.BodyCell>
                Confirm good news quietly, and offer Undo where you can.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Interrupt people with a dialog to tell them something went well.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                Keep a problem people must act on in an Alert, with an action that names what it does, such as
                &ldquo;Pay invoice 1042&rdquo;.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Put a problem in a toast that disappears, or label its action vaguely, such as &ldquo;Click
                here&rdquo;.
              </DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <h2 id="accessibility">Accessibility</h2>
      <p>Fuse handles:</p>
      <ul>
        <li>
          Announcing an Alert at once, through its default <code>alert</code> role.
        </li>
        <li>Focusing Cancel when a destructive AlertDialog opens.</li>
        <li>
          Giving error toasts <code>high</code> priority, which screen readers announce at once.
        </li>
        <li>A close button on every built-in toast, and swiping a toast away toward its edge.</li>
        <li>Naming the toast stack as a landmark, &ldquo;Notifications&rdquo; from the locale dictionary.</li>
      </ul>
      <p>Your app:</p>
      <ul>
        <li>
          Passes <code>role=&quot;status&quot;</code> for information, and keeps that Alert mounted.
        </li>
        <li>Never makes a toast the only way to reach an action.</li>
        <li>
          Writes an Alert <code>actionLabel</code> that makes sense without the alert text.
        </li>
      </ul>

      <h2 id="components-used">Components used</h2>
      <ul>
        <li>
          <Link href="/components/toast">Toast</Link>
        </li>
        <li>
          <Link href="/components/alert">Alert</Link>
        </li>
        <li>
          <Link href="/components/alert-dialog">AlertDialog</Link>
        </li>
        <li>
          <Link href="/components/form">Form</Link>, <Link href="/components/field">Field</Link> and{" "}
          <Link href="/components/text-field">TextField</Link>
        </li>
        <li>
          <Link href="/components/button">Button</Link>
        </li>
      </ul>

      <h2 id="related">Related</h2>
      <ul>
        <li>
          <Link href="/patterns/forms">Forms</Link>: errors under each field.
        </li>
        <li>
          <Link href="/patterns/loading">Loading</Link>: what to show while you wait.
        </li>
        <li>
          <Link href="/patterns/destructive-actions">Destructive actions</Link>: confirm, undo and name the
          loss.
        </li>
      </ul>
    </DocsPage>
  );
}
