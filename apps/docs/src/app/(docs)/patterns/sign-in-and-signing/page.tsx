import type { ReactElement } from "react";

import Link from "next/link";

import { DemoFrame } from "../../../../components/demo-frame";
import { DocsPage, pageMetadata } from "../../../../components/docs-page";
import { DocsTable } from "../../../../components/docs-table";
import { SignInFlow } from "./demos/sign-in-flow";

const HREF = "/patterns/sign-in-and-signing";

/** The id of the `method-marks` heading, which names the table under it. */
const METHOD_MARKS_ID = "method-marks";
/** The id of the `behaviour` heading, which names the table under it. */
const BEHAVIOUR_ID = "behaviour";
/** The id of the `do-and-dont` heading, which names the table under it. */
const DO_AND_DONT_ID = "do-and-dont";

export const metadata = pageMetadata(HREF);

export default function SignInAndSigningPatternPage(): ReactElement {
  return (
    <DocsPage href={HREF}>
      <h2 id="when-to-use">When to use</h2>
      <ul>
        <li>
          Use this pattern when people prove who they are, or sign an agreement, with a method their market
          trusts, such as BankID or Vipps.
        </li>
        <li>
          The method runs in another app. Your screens keep people oriented while it works, and give them a
          way out.
        </li>
        <li>
          Fuse has no sign-in component and does not talk to BankID or Vipps. Your app runs the hand-off and
          learns the result. This pattern composes the screens around it from{" "}
          <Link href="/components/button">Button</Link>, <Link href="/components/dialog">Dialog</Link>,{" "}
          <Link href="/components/loader">Loader</Link>, <Link href="/components/alert">Alert</Link> and{" "}
          <Link href="/components/description-list">DescriptionList</Link>.
        </li>
      </ul>

      <h2 id={METHOD_MARKS_ID}>Method marks</h2>
      <p>
        <code>@elmeragroup/fuse/icons</code> exports a mark for each method. Show only the methods the
        brand&apos;s market uses.
      </p>
      <DocsTable.Wrap aria-labelledby={METHOD_MARKS_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">Method</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Mark</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>BankID</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <code>BankIdDna</code>
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>BankID in Sweden</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <code>BankIdSweden</code>
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Vipps</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <code>Vipps</code>
              </DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>
      <p>
        The marks are drawn in white and vanish on a light fill, so put them on a filled button, such as
        Button&apos;s default variant. Mark one with <code>data-icon=&quot;inline-start&quot;</code> to give
        its side the narrower icon padding. Button renders an SVG at 16px; give the wide Vipps wordmark{" "}
        <code>size-auto</code> to keep its own size. See <Link href="/handbook/icons">Icons</Link>.
      </p>

      <DemoFrame
        section="patterns"
        slug="sign-in-and-signing"
        id="flow"
        title="The flow"
        file="sign-in-flow.tsx">
        <SignInFlow />
      </DemoFrame>
      <p>
        Choose a method, then <strong>Cancel</strong> or <strong>Simulate approval</strong>. The demo&apos;s
        approve button stands in for the other app. The steps:
      </p>
      <ol>
        <li>
          <strong>Choose a method.</strong> One button per method, each with its mark and a verb, such as
          &ldquo;Log in with BankID&rdquo;.
        </li>
        <li>
          <strong>Wait for the other app.</strong> A Dialog says what to do in the other app, with a Loader
          and a way to cancel. Cancel, Escape and a click outside all cancel the hand-off.
        </li>
        <li>
          <strong>Before signing.</strong> A DescriptionList shows exactly what people sign, then one button
          hands off to BankID.
        </li>
        <li>
          <strong>Result.</strong> Focus moves to the heading of the new step. A cancel shows an Alert with{" "}
          <strong>Try again</strong>.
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
              <DocsTable.BodyCell>A method is chosen</DocsTable.BodyCell>
              <DocsTable.BodyCell>Hand off to the provider.</DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Waiting</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Open a Dialog whose title and description say what to do in the other app, with a Loader and a
                Cancel button. Dialog keeps focus inside while it is open.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app opens it; Fuse traps focus</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Cancelled or failed</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Close the dialog and show an Alert whose <code>actionLabel</code> is &ldquo;Try again&rdquo;.
                Keep anything people typed before they started.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Before signing</DocsTable.BodyCell>
              <DocsTable.BodyCell>Show exactly what will be signed, then hand off.</DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Back in the app</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Move focus to the new step&apos;s heading. Pass it to <code>Dialog.Content</code>&apos;s{" "}
                <code>finalFocus</code>, or see{" "}
                <Link href="/patterns/app-shell-and-navigation">App shell and navigation</Link> when the
                result loads a new page.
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
                Pair the mark with a verb and the method&apos;s name: &ldquo;Log in with BankID&rdquo;.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Use the mark alone as the button.</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Show what people sign before the bank app asks them.</DocsTable.BodyCell>
              <DocsTable.BodyCell>Ask for a signature with no summary of what it covers.</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                Keep a Cancel button in the waiting dialog, and let Escape cancel too.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Leave people waiting with no way out.</DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <h2 id="accessibility">Accessibility</h2>
      <p>Fuse handles:</p>
      <ul>
        <li>
          Marks that are decorative without a <code>title</code>, so the button text names the button.
        </li>
        <li>Focus kept inside the waiting Dialog while it is open.</li>
        <li>
          A Loader in a polite status region, announcing its <code>label</code>.
        </li>
      </ul>
      <p>Your app:</p>
      <ul>
        <li>
          Gives a mark a <code>title</code> only when it stands alone and carries meaning.
        </li>
        <li>Says in the dialog&apos;s title and description what people do in the other app.</li>
        <li>Moves focus to the new heading when the result arrives.</li>
        <li>Warns before a session times out, and lets people extend it.</li>
      </ul>

      <h2 id="components-used">Components used</h2>
      <ul>
        <li>
          <Link href="/components/button">Button</Link> and <Link href="/components/dialog">Dialog</Link>
        </li>
        <li>
          <Link href="/components/loader">Loader</Link> and <Link href="/components/alert">Alert</Link>
        </li>
        <li>
          <Link href="/components/description-list">DescriptionList</Link> and{" "}
          <Link href="/components/heading">Heading</Link>
        </li>
        <li>
          <code>BankIdDna</code>, <code>BankIdSweden</code> and <code>Vipps</code> from{" "}
          <Link href="/handbook/icons">Icons</Link>
        </li>
      </ul>

      <h2 id="related">Related</h2>
      <ul>
        <li>
          <Link href="/patterns/forms">Forms</Link>, for what comes before signing.
        </li>
        <li>
          <Link href="/patterns/loading">Loading</Link>, for waiting on another app.
        </li>
        <li>
          <Link href="/patterns/app-shell-and-navigation">App shell and navigation</Link>, for where people
          land.
        </li>
      </ul>
    </DocsPage>
  );
}
