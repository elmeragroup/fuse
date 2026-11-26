import type { ReactElement } from "react";

import Link from "next/link";

import { DemoFrame } from "../../../../components/demo-frame";
import { DocsPage, pageMetadata } from "../../../../components/docs-page";
import { DocsTable } from "../../../../components/docs-table";
import { EmptyFailedLoad } from "./demos/empty-failed-load";
import { EmptyFirstUse } from "./demos/empty-first-use";
import { EmptyNoResults } from "./demos/empty-no-results";

const HREF = "/patterns/empty-and-error-states";

/** The id of the `four-reasons` heading, which names the table under it. */
const FOUR_REASONS_ID = "four-reasons";
/** The id of the `behaviour` heading, which names the table under it. */
const BEHAVIOUR_ID = "behaviour";
/** The id of the `do-and-dont` heading, which names the table under it. */
const DO_AND_DONT_ID = "do-and-dont";

export const metadata = pageMetadata(HREF);

export default function EmptyAndErrorStatesPatternPage(): ReactElement {
  return (
    <DocsPage href={HREF}>
      <h2 id={FOUR_REASONS_ID}>Four reasons for nothing</h2>
      <p>
        Every list and panel needs a plan for when it has nothing to show. Say why in one short sentence, and
        offer the next step. Name the reason, because each one has a different next step.
      </p>
      <DocsTable.Wrap aria-labelledby={FOUR_REASONS_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">Reason</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">What it means</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">What to show</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>First use</DocsTable.BodyCell>
              <DocsTable.BodyCell>Nothing has been created yet.</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Empty, saying what will appear here, with the one action that creates it.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>No results</DocsTable.BodyCell>
              <DocsTable.BodyCell>A search or filter matched nothing.</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Empty, repeating what people asked for, with a way back such as Clear filters.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>No access</DocsTable.BodyCell>
              <DocsTable.BodyCell>The content exists, but this person may not see it.</DocsTable.BodyCell>
              <DocsTable.BodyCell>Empty, saying who can grant access.</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Failed to load</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Something went wrong, so there may be data people can&apos;t see.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                A destructive <Link href="/components/alert">Alert</Link> with Try again, never an empty
                state.
              </DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <DemoFrame
        section="patterns"
        slug="empty-and-error-states"
        id="first-use"
        title="First use"
        file="empty-first-use.tsx">
        <EmptyFirstUse />
      </DemoFrame>
      <p>
        Choose <strong>Add agreement</strong>: the agreement replaces the empty state, and focus moves to it,
        because the button that had focus is gone.
      </p>

      <h2 id="anatomy">Anatomy</h2>
      <DemoFrame
        section="patterns"
        slug="empty-and-error-states"
        id="no-results"
        title="No results"
        file="empty-no-results.tsx">
        <EmptyNoResults />
      </DemoFrame>
      <p>
        No invoice matches 2025. Choose <strong>Clear filters</strong> to empty the search and keep focus in
        it. The parts, top to bottom:
      </p>
      <ol>
        <li>
          <strong>Media.</strong> <code>Empty.Media</code> with <code>variant=&quot;icon&quot;</code>, an icon
          that hints at the reason.
        </li>
        <li>
          <strong>Title.</strong> <code>Empty.Title</code>, what is missing, in people&apos;s own terms.
        </li>
        <li>
          <strong>Description.</strong> <code>Empty.Description</code>, one short sentence with a full stop.
        </li>
        <li>
          <strong>Content.</strong> <code>Empty.Content</code>, the next step as one action.
        </li>
      </ol>
      <p>
        <code>Empty.Root</code> comes in <code>default</code>, <code>outline</code> and{" "}
        <code>outline-dashed</code>. Inside a card or table that already has an edge, use the default.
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
              <DocsTable.BodyCell>A filter matches nothing</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Show Empty where the rows were. Keep the search and filters visible, so people can see why.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>A load fails</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Show an <code>Alert.Root</code> with <code>variant=&quot;destructive&quot;</code>, and{" "}
                <code>actionLabel</code> and <code>onAction</code> for Try again. Its default{" "}
                <code>alert</code> role announces it at once.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse and your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>People try again</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Show a <Link href="/components/skeleton">Skeleton</Link> while it loads, and mark the region{" "}
                <code>aria-busy</code>. If it fails again, bring the Alert back.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>The first item is created</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Replace Empty with the content. If the empty state&apos;s own action created it, move focus to
                the new item.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <DemoFrame
        section="patterns"
        slug="empty-and-error-states"
        id="failed-load"
        title="Failed load"
        file="empty-failed-load.tsx">
        <EmptyFailedLoad />
      </DemoFrame>
      <p>
        Choose <strong>Try again</strong>: skeletons hold the space while the invoices load. Focus moves to
        the invoices region first, because the button leaves with the Alert.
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
                Repeat what people searched for, and say what to try next: “No invoices match 2025. Try
                another year, or clear the filters.”
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Write a generic “No data” that explains nothing and offers no way out.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Say a load failed, and offer Try again.</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Show an empty state when the load failed. People think they have no invoices.
              </DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <h2 id="accessibility">Accessibility</h2>
      <p>Fuse handles:</p>
      <ul>
        <li>Announcing a failed load at once, through the Alert&apos;s default role.</li>
        <li>
          A real <Link href="/components/button">Button</Link> for the Alert&apos;s action, named by{" "}
          <code>actionLabel</code>.
        </li>
      </ul>
      <p>Your app:</p>
      <ul>
        <li>Keeps focus on the search field after Clear filters.</li>
        <li>Announces a result count that drops to zero, for example in a status region.</li>
        <li>Moves focus when the control that had it goes away with the empty state or the Alert.</li>
        <li>Writes titles and descriptions in sentence case.</li>
      </ul>

      <h2 id="components-used">Components used</h2>
      <ul>
        <li>
          <Link href="/components/empty">Empty</Link>
        </li>
        <li>
          <Link href="/components/alert">Alert</Link> and <Link href="/components/button">Button</Link>
        </li>
        <li>
          <Link href="/components/skeleton">Skeleton</Link>
        </li>
        <li>
          <Link href="/components/search-field">SearchField</Link>
        </li>
      </ul>

      <h2 id="related">Related</h2>
      <ul>
        <li>
          <Link href="/patterns/loading">Loading</Link>: what comes before the empty state.
        </li>
        <li>
          <Link href="/patterns/feedback">Feedback</Link>: choosing the Alert&apos;s role.
        </li>
        <li>
          <Link href="/patterns/data-display">Data display</Link>: empty tables and filters.
        </li>
      </ul>
    </DocsPage>
  );
}
