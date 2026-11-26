import type { ReactElement } from "react";

import Link from "next/link";

import { DemoFrame } from "../../../../components/demo-frame";
import { DocsPage, pageMetadata } from "../../../../components/docs-page";
import { DocsTable } from "../../../../components/docs-table";
import { EndAgreement } from "./demos/end-agreement";
import { SecondPress } from "./demos/second-press";
import { UndoRemoval } from "./demos/undo-removal";

const HREF = "/patterns/destructive-actions";

/** The id of the `choose-by-loss` heading, which names the table under it. */
const CHOOSE_BY_LOSS_ID = "choose-by-loss";
/** The id of the `behaviour` heading, which names the table under it. */
const BEHAVIOUR_ID = "behaviour";
/** The id of the `do-and-dont` heading, which names the table under it. */
const DO_AND_DONT_ID = "do-and-dont";

export const metadata = pageMetadata(HREF);

export default function DestructiveActionsPatternPage(): ReactElement {
  return (
    <DocsPage href={HREF}>
      <h2 id={CHOOSE_BY_LOSS_ID}>Choose by what can be lost</h2>
      <p>
        Match the friction to what can be lost: Undo for what can be restored, a second press for a small
        loss, and a dialog for what cannot be undone.
      </p>
      <DocsTable.Wrap aria-labelledby={CHOOSE_BY_LOSS_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">What can be lost</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Use</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">How it works</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>Nothing: the change can be reversed</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Undo, a <Link href="/components/toast">Toast</Link> action
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Do it at once, without asking, and offer Undo.</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                A small loss that is awkward to undo, such as a row in a list
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                A second press, <Link href="/components/confirm-button">ConfirmButton</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>It fires on the second press only.</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>A large or permanent loss</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                A dialog, <Link href="/components/alert-dialog">AlertDialog</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Name what will be lost, and let Cancel take focus.</DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <DemoFrame section="patterns" slug="destructive-actions" id="undo" title="Undo" file="undo-removal.tsx">
        <UndoRemoval />
      </DemoFrame>
      <p>
        Choose <strong>Remove</strong> on a reading: it goes at once, and a toast offers <strong>Undo</strong>
        , which puts it back. The toast&apos;s <code>actionProps</code> render as <code>Toast.Action</code>.
      </p>

      <DemoFrame
        section="patterns"
        slug="destructive-actions"
        id="second-press"
        title="Second press"
        file="second-press.tsx">
        <SecondPress />
      </DemoFrame>
      <p>
        The first press on <strong>Remove</strong> arms the button and shows <code>armedChildren</code>. The
        second press removes the recipient. Escape, or moving focus away, disarms it without removing
        anything.
      </p>

      <h2 id="write-the-consequence">Write the consequence</h2>
      <DemoFrame
        section="patterns"
        slug="destructive-actions"
        id="dialog"
        title="Dialog"
        file="end-agreement.tsx">
        <EndAgreement />
      </DemoFrame>
      <p>
        Choose <strong>End agreement</strong>. The dialog opens with focus on Cancel. Confirm, and the action
        stays pending until the request succeeds. The parts, top to bottom:
      </p>
      <ol>
        <li>
          <strong>Title.</strong> The <code>title</code> prop: the question, with the object it acts on. Never
          &quot;Are you sure?&quot;.
        </li>
        <li>
          <strong>Consequence.</strong> The children, rendered as the dialog&apos;s description: what happens,
          when, and whether it can be undone.
        </li>
        <li>
          <strong>Actions.</strong> Cancel has focus when the dialog opens. <code>actionLabel</code> repeats
          the verb and object from the title.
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
              <DocsTable.BodyCell>A reversible removal</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Remove the item at once and raise a toast whose <code>actionProps</code> make an Undo{" "}
                <code>Toast.Action</code>. Restore the item if Undo is pressed.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>First press</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                ConfirmButton arms and shows <code>armedChildren</code>. It calls <code>onConfirm</code> on
                the second press only.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>The dialog opens</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                A destructive AlertDialog focuses Cancel, so an Enter press cancels. A click on the backdrop
                does not close it; Escape does.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>The action runs</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <code>isPerformingAction</code> shows it pending. The dialog stays open by default; close it
                once the removal succeeds.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse and your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>The item is gone</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                If the trigger went with the item, pass <code>finalFocus</code> to{" "}
                <code>AlertDialog.Content</code> so focus lands on the next row or the list.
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
              <DocsTable.BodyCell>
                Label the action with the verb and object: End agreement.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Use Yes and No, which make people reread the question.</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Offer Undo for what can be restored.</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Confirm every removal with &quot;Are you sure?&quot;. People learn to click through the
                dialog.
              </DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <h2 id="accessibility">Accessibility</h2>
      <p>Fuse handles:</p>
      <ul>
        <li>Focusing Cancel when a destructive AlertDialog opens.</li>
        <li>
          Announcing ConfirmButton&apos;s armed state, which <code>armedAriaLabel</code> overrides.
        </li>
        <li>Keeping a pending action focusable.</li>
      </ul>
      <p>Your app:</p>
      <ul>
        <li>States the consequence in words, not only in red.</li>
        <li>Sends focus somewhere sensible when the removed item took the trigger with it.</li>
        <li>
          Keeps the Undo window long enough to reach by keyboard, through the toast&apos;s{" "}
          <code>timeout</code>.
        </li>
      </ul>

      <h2 id="components-used">Components used</h2>
      <ul>
        <li>
          <Link href="/components/confirm-button">ConfirmButton</Link>
        </li>
        <li>
          <Link href="/components/alert-dialog">AlertDialog</Link>
        </li>
        <li>
          <Link href="/components/toast">Toast</Link>
        </li>
        <li>
          <Link href="/components/button">Button</Link>
        </li>
      </ul>

      <h2 id="related">Related</h2>
      <ul>
        <li>
          <Link href="/patterns/feedback">Feedback</Link>: toasts and dialogs.
        </li>
        <li>
          <Link href="/patterns/data-display">Data display</Link>: row actions in a table.
        </li>
        <li>
          <Link href="/patterns/loading">Loading</Link>: a pending action.
        </li>
      </ul>
    </DocsPage>
  );
}
