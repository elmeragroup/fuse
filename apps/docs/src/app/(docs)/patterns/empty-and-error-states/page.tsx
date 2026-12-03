import type { ReactElement } from "react";

import { Empty } from "@elmeragroup/fuse/empty";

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
import { AlertPicture } from "../../../../components/patterns/pictures";
import { EmptyFailedLoad } from "./demos/empty-failed-load";
import { EmptyFirstUse } from "./demos/empty-first-use";
import { EmptyNoResults } from "./demos/empty-no-results";

const HREF = "/patterns/empty-and-error-states";
const SLUG = "empty-and-error-states";

export const metadata = pageMetadata(HREF);

/** An empty state's words alone, as a Do or Don't card poses it. */
function EmptyWords({ title, description }: { title: string; description?: string }): ReactElement {
  return (
    <Empty.Root>
      <Empty.Header>
        <Empty.Title>{title}</Empty.Title>
        {description === undefined ? null : <Empty.Description>{description}</Empty.Description>}
      </Empty.Header>
    </Empty.Root>
  );
}

export default function EmptyAndErrorStatesPatternPage(): ReactElement {
  return (
    <PatternPage href={HREF} source={`patterns/${SLUG}/page.tsx`}>
      <PatternHeading href={HREF} id="four-reasons" />
      <P>
        Every list and panel needs a plan for when it has nothing to show. Say why in one short sentence, and
        offer the next step. Name the reason, because each one has a different next step.
      </P>
      <PatternTable
        labelledBy="four-reasons"
        columns={[
          { label: "Reason", width: "w-[18%]" },
          { label: "What it means", width: "w-[36%]" },
          { label: "What to show" },
        ]}
        rows={[
          [
            "First use",
            "Nothing has been created yet.",
            "Empty, saying what will appear here, with the one action that creates it.",
          ],
          [
            "No results",
            "A search or filter matched nothing.",
            "Empty, repeating what people asked for, with a way back such as Clear filters.",
          ],
          [
            "No access",
            "The content exists, but this person may not see it.",
            "Empty, saying who can grant access.",
          ],
          [
            "Failed to load",
            "Something went wrong, so there may be data people can't see.",
            <>
              A destructive <Code>Alert</Code> with Try again, never an empty state.
            </>,
          ],
        ]}
      />

      <PatternDemo href={HREF} slug={SLUG} id="first-use" file="empty-first-use.tsx">
        <EmptyFirstUse />
      </PatternDemo>
      <P>
        Choose <Part>Add agreement</Part>: the agreement replaces the empty state, and focus moves to it,
        because the button that had focus is gone.
      </P>

      <PatternHeading href={HREF} id="anatomy" />
      <PatternDemo href={HREF} slug={SLUG} id="no-results" file="empty-no-results.tsx">
        <EmptyNoResults />
      </PatternDemo>
      <P>
        No invoice matches 2025. Choose <Part>Clear filters</Part> to empty the search and keep focus in it.
        The parts, top to bottom:
      </P>
      <Steps
        items={[
          <>
            <Part>Media.</Part> <Code>Empty.Media</Code> with <Code>variant=&quot;icon&quot;</Code>, an icon
            that hints at the reason.
          </>,
          <>
            <Part>Title.</Part> <Code>Empty.Title</Code>, what is missing, in people&apos;s own terms.
          </>,
          <>
            <Part>Description.</Part> <Code>Empty.Description</Code>, one short sentence with a full stop.
          </>,
          <>
            <Part>Content.</Part> <Code>Empty.Content</Code>, the next step as one action.
          </>,
        ]}
      />
      <P>
        <Code>Empty.Root</Code> comes in <Code>default</Code>, <Code>outline</Code> and{" "}
        <Code>outline-dashed</Code>. Inside a card or table that already has an edge, use the default.
      </P>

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
            "A filter matches nothing",
            "Show Empty where the rows were. Keep the search and filters visible, so people can see why.",
            "Your app",
          ],
          [
            "A load fails",
            <>
              Show an <Code>Alert.Root</Code> with <Code>variant=&quot;destructive&quot;</Code>, and{" "}
              <Code>actionLabel</Code> and <Code>onAction</Code> for Try again. Its default <Code>alert</Code>{" "}
              role announces it at once.
            </>,
            "Fuse and your app",
          ],
          [
            "People try again",
            <>
              Show a Skeleton while it loads, and mark the region <Code>aria-busy</Code>. If it fails again,
              bring the Alert back.
            </>,
            "Your app",
          ],
          [
            "The first item is created",
            "Replace Empty with the content. If the empty state's own action created it, move focus to the new item.",
            "Your app",
          ],
        ]}
      />

      <PatternDemo href={HREF} slug={SLUG} id="failed-load" file="empty-failed-load.tsx">
        <EmptyFailedLoad />
      </PatternDemo>
      <P>
        Choose <Part>Try again</Part>: skeletons hold the space while the invoices load. Focus moves to the
        invoices region first, because the button leaves with the Alert.
      </P>

      <PatternHeading href={HREF} id="do-and-dont" />
      <DoDontGrid>
        <DoDont
          verdict="do"
          preview={
            <EmptyWords
              title="No invoices match “2025”"
              description="Try another year, or clear the filters."
            />
          }>
          Repeat what people searched for, and say what to try next: “No invoices match 2025. Try another
          year, or clear the filters.”
        </DoDont>
        <DoDont verdict="dont" preview={<EmptyWords title="No data" />}>
          Write a generic “No data” that explains nothing and offers no way out.
        </DoDont>
        <DoDont
          verdict="do"
          preview={
            <AlertPicture variant="destructive" title="We couldn't load your invoices" action="Try again" />
          }>
          Say a load failed, and offer Try again.
        </DoDont>
        <DoDont
          verdict="dont"
          preview={<EmptyWords title="No invoices yet" description="Your invoices will appear here." />}>
          Show an empty state when the load failed. People think they have no invoices.
        </DoDont>
      </DoDontGrid>

      <PatternHeading href={HREF} id="accessibility" />
      <AccessibilitySplit
        fuse={[
          "Announcing a failed load at once, through the Alert's default role.",
          <>
            A real Button for the Alert&apos;s action, named by <Code>actionLabel</Code>.
          </>,
        ]}
        app={[
          "Keeps focus on the search field after Clear filters.",
          "Announces a result count that drops to zero, for example in a status region.",
          "Moves focus when the control that had it goes away with the empty state or the Alert.",
          "Writes titles and descriptions in sentence case.",
        ]}
      />

      <PatternHeading href={HREF} id="components-used" />
      <ComponentsUsed
        rows={[
          { names: ["Empty"] },
          { names: ["Alert", "Button"] },
          { names: ["Skeleton"] },
          { names: ["SearchField"] },
        ]}
      />

      <PatternHeading href={HREF} id="related" />
      <Related
        links={[
          {
            eyebrow: "Pattern",
            title: "Loading",
            description: "What comes before the empty state",
            href: "/patterns/loading",
          },
          {
            eyebrow: "Pattern",
            title: "Feedback",
            description: "Choosing the Alert's role",
            href: "/patterns/feedback",
          },
          {
            eyebrow: "Pattern",
            title: "Data display",
            description: "Empty tables and filters",
            href: "/patterns/data-display",
          },
        ]}
      />
    </PatternPage>
  );
}
