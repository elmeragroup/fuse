import type { ReactElement } from "react";

import Link from "next/link";

import { DemoFrame } from "../../../../components/demo-frame";
import { DocsPage, pageMetadata } from "../../../../components/docs-page";
import { DocsTable } from "../../../../components/docs-table";
import { LoadingExample } from "./demos/loading-example";

const HREF = "/patterns/loading";

/** The id of the `when-to-use` heading, which names the table under it. */
const WHEN_TO_USE_ID = "when-to-use";
/** The id of the `behaviour` heading, which names the table under it. */
const BEHAVIOUR_ID = "behaviour";
/** The id of the `do-and-dont` heading, which names the table under it. */
const DO_AND_DONT_ID = "do-and-dont";

export const metadata = pageMetadata(HREF);

export default function LoadingPatternPage(): ReactElement {
  return (
    <DocsPage href={HREF}>
      <h2 id={WHEN_TO_USE_ID}>When to use which</h2>
      <p>
        Show that something is happening, keep the layout steady while it does, and leave focus where people
        left it. Choose by what is loading and who asked for it.
      </p>
      <DocsTable.Wrap aria-labelledby={WHEN_TO_USE_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">Indicator</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Use it when</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>
                <Link href="/components/skeleton">Skeleton</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Content with a known shape loads for the first time, such as a list or a card.{" "}
                <code>SkeletonReveal</code> draws the skeleton from the content itself and swaps it in.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                <Link href="/components/loader">Loader</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                An area of unknown shape loads, or a short wait sits next to text. It comes in five sizes:{" "}
                <code>small</code>, <code>default</code>, <code>medium</code>, <code>large</code> and{" "}
                <code>xl</code>.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                <Link href="/components/button">Button</Link> <code>isPending</code>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                The action someone just triggered is in flight. The button blocks a second click and keeps its
                place in the focus order.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                <Link href="/components/toast">Toast</Link> <code>toastManager.promise</code>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                A slow action runs while people move on. The toast settles into success or error on its own.
              </DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <DemoFrame section="patterns" slug="loading" id="example" title="Example" file="loading-example.tsx">
        <LoadingExample />
      </DemoFrame>
      <p>
        Choose <strong>Reload invoices</strong> to replay the first load. The list draws Skeleton rows in the
        shape of the invoices and sets <code>aria-busy</code> on its region, so nothing jumps when the rows
        arrive. The button stays pending, and focused, until they do, and a status line says what is
        happening.
      </p>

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
              <DocsTable.BodyCell>Someone submits</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <code>isPending</code> stamps <code>aria-busy</code>, blocks activation and keeps the button
                focusable. A spinner takes the leading icon&apos;s place.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>A list loads the first time</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Draw Skeleton rows in the list&apos;s shape and set <code>aria-busy</code> on the region. Swap
                the rows in place when the data arrives. <code>SkeletonReveal</code> sets{" "}
                <code>aria-busy</code> on its root for you.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Data already shown refreshes</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Keep showing the old data, with a small Loader beside the heading until the new data replaces
                it.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>A slow background action</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <code>toastManager.promise</code> shows a loading toast and settles it. Leave out{" "}
                <code>loading</code> to show nothing until it settles.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse and your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>The load fails</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Replace the skeleton with an error that offers Try again. See{" "}
                <Link href="/patterns/empty-and-error-states">Empty and error states</Link>.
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
                Use <code>isPending</code>: the label stays, and so does keyboard focus.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Set <code>disabled</code> and swap the label for &ldquo;Please wait&rdquo;. A disabled button
                leaves the focus order, so keyboard users lose their place.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Load each region in place, in the shape it will take.</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Cover the whole page with a spinner while one part loads.
              </DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <h2 id="accessibility">Accessibility</h2>
      <p>Fuse handles:</p>
      <ul>
        <li>A pending Button that says it is busy and stays focusable.</li>
        <li>Hiding Skeleton shapes from screen readers.</li>
        <li>
          A Loader in a polite status region, which announces its <code>label</code>, or &ldquo;Loading&rdquo;
          in the reader&apos;s locale.
        </li>
      </ul>
      <p>Your app:</p>
      <ul>
        <li>
          Sets <code>aria-busy</code> on the region that is loading.
        </li>
        <li>
          Says what is happening in a <code>role=&quot;status&quot;</code> region, because{" "}
          <code>aria-busy</code> announces nothing.
        </li>
        <li>Leaves focus where it is when content arrives, unless people asked for it to move.</li>
        <li>
          Uses <code>isPending</code>, not <code>disabled</code>, while an action runs.
        </li>
      </ul>

      <h2 id="components-used">Components used</h2>
      <ul>
        <li>
          <Link href="/components/skeleton">Skeleton</Link>
        </li>
        <li>
          <Link href="/components/loader">Loader</Link>
        </li>
        <li>
          <Link href="/components/button">Button</Link> and{" "}
          <Link href="/components/confirm-button">ConfirmButton</Link>, which takes the same{" "}
          <code>isPending</code>
        </li>
        <li>
          <Link href="/components/toast">Toast</Link>
        </li>
      </ul>

      <h2 id="related">Related</h2>
      <ul>
        <li>
          <Link href="/patterns/feedback">Feedback</Link>: saying it worked, or didn&apos;t.
        </li>
        <li>
          <Link href="/patterns/empty-and-error-states">Empty and error states</Link>: when the load fails or
          finds nothing.
        </li>
        <li>
          <Link href="/patterns/forms">Forms</Link>: labels, errors and the submit button.
        </li>
      </ul>
    </DocsPage>
  );
}
