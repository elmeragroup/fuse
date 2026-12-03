import type { ReactElement } from "react";

import Link from "next/link";

import { Button } from "@elmeragroup/fuse/button";
import { Loader } from "@elmeragroup/fuse/loader";
import { Skeleton } from "@elmeragroup/fuse/skeleton";

import { pageMetadata } from "../../../../components/docs-page";
import { PatternDemo } from "../../../../components/patterns/pattern-demo";
import {
  AccessibilitySplit,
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
import { ToastPicture } from "../../../../components/patterns/pictures";
import { LoadingExample } from "./demos/loading-example";

const HREF = "/patterns/loading";

export const metadata = pageMetadata(HREF);

/** A list card drawn in Skeleton rows: an avatar and two lines each. */
function SkeletonListPicture(): ReactElement {
  return (
    <div className="flex w-full flex-col gap-3 rounded-md border border-border bg-background p-3">
      {[0, 1].map((row) => (
        <div key={row} className="flex items-center gap-3">
          <Skeleton className="size-6 rounded-full" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-2 w-3/5" />
            <Skeleton className="h-2 w-2/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function LoadingPatternPage(): ReactElement {
  return (
    <PatternPage href={HREF} source="patterns/loading/page.tsx">
      <PatternHeading href={HREF} id="when-to-use" />
      <P>
        Show that something is happening, keep the layout steady while it does, and leave focus where people
        left it. Choose by what is loading and who asked for it.
      </P>
      <DecisionGrid>
        <DecisionCard title="Skeleton" code="Skeleton" preview={<SkeletonListPicture />}>
          Content with a known shape loads for the first time, such as a list or a card.{" "}
          <Code>SkeletonReveal</Code> draws the skeleton from the content itself and swaps it in.
        </DecisionCard>
        <DecisionCard title="Loader" code="Loader" preview={<Loader size="medium" />}>
          An area of unknown shape loads, or a short wait sits next to text. It comes in five sizes:{" "}
          <Code>small</Code>, <Code>default</Code>, <Code>medium</Code>, <Code>large</Code> and{" "}
          <Code>xl</Code>.
        </DecisionCard>
        <DecisionCard
          title="Pending button"
          code="Button isPending"
          preview={
            <Button variant="outline" isPending>
              Reload invoices
            </Button>
          }>
          The action someone just triggered is in flight. The button blocks a second click and keeps its place
          in the focus order.
        </DecisionCard>
        <DecisionCard
          title="Promise toast"
          code="toastManager.promise"
          align="end"
          preview={<ToastPicture title="Sending your meter reading" mark="loading" />}>
          A slow action runs while people move on. The toast settles into success or error on its own.
        </DecisionCard>
      </DecisionGrid>

      <PatternDemo href={HREF} slug="loading" id="example" file="loading-example.tsx">
        <LoadingExample />
      </PatternDemo>
      <P>
        Choose <Part>Reload invoices</Part> to replay the first load. The list draws Skeleton rows in the
        shape of the invoices and sets <Code>aria-busy</Code> on its region, so nothing jumps when the rows
        arrive. The button stays pending, and focused, until they do, and a status line says what is
        happening.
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
            "Someone submits",
            <>
              <Code>isPending</Code> stamps <Code>aria-busy</Code>, blocks activation and keeps the button
              focusable. A spinner takes the leading icon&apos;s place.
            </>,
            "Fuse",
          ],
          [
            "A list loads the first time",
            <>
              Draw Skeleton rows in the list&apos;s shape and set <Code>aria-busy</Code> on the region. Swap
              the rows in place when the data arrives. <Code>SkeletonReveal</Code> sets <Code>aria-busy</Code>{" "}
              on its root for you.
            </>,
            "Your app",
          ],
          [
            "Data already shown refreshes",
            "Keep showing the old data, with a small Loader beside the heading until the new data replaces it.",
            "Your app",
          ],
          [
            "A slow background action",
            <>
              <Code>toastManager.promise</Code> shows a loading toast and settles it. Leave out{" "}
              <Code>loading</Code> to show nothing until it settles.
            </>,
            "Fuse and your app",
          ],
          [
            "The load fails",
            <>
              Replace the skeleton with an error that offers Try again. See{" "}
              <Link href="/patterns/empty-and-error-states">Empty and error states</Link>.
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
            <Button variant="outline" isPending>
              Reload invoices
            </Button>
          }>
          Use <Code>isPending</Code>: the label stays, and so does keyboard focus.
        </DoDont>
        <DoDont
          verdict="dont"
          preview={
            <Button variant="outline" disabled>
              Please wait
            </Button>
          }>
          Set <Code>disabled</Code> and swap the label for “Please wait”. A disabled button leaves the focus
          order, so keyboard users lose their place.
        </DoDont>
        <DoDont
          verdict="do"
          preview={
            <div className="flex w-full flex-col gap-2 rounded-md border border-border bg-background p-3">
              <Skeleton className="h-2 w-2/5" />
              <Skeleton className="h-2 w-4/5" />
              <Skeleton className="h-2 w-3/5" />
            </div>
          }>
          Load each region in place, in the shape it will take.
        </DoDont>
        <DoDont verdict="dont" scrim preview={<Loader size="medium" />}>
          Cover the whole page with a spinner while one part loads.
        </DoDont>
      </DoDontGrid>

      <PatternHeading href={HREF} id="accessibility" />
      <AccessibilitySplit
        fuse={[
          "A pending Button that says it is busy and stays focusable.",
          "Hiding Skeleton shapes from screen readers.",
          <>
            A Loader in a polite status region, which announces its <Code>label</Code>, or “Loading” in the
            reader&apos;s locale.
          </>,
        ]}
        app={[
          <>
            Sets <Code>aria-busy</Code> on the region that is loading.
          </>,
          <>
            Says what is happening in a <Code>role=&quot;status&quot;</Code> region, because{" "}
            <Code>aria-busy</Code> announces nothing.
          </>,
          "Leaves focus where it is when content arrives, unless people asked for it to move.",
          <>
            Uses <Code>isPending</Code>, not <Code>disabled</Code>, while an action runs.
          </>,
        ]}
      />

      <PatternHeading href={HREF} id="components-used" />
      <ComponentsUsed
        rows={[
          { names: ["Skeleton"] },
          { names: ["Loader"] },
          {
            names: ["Button", "ConfirmButton"],
            note: (
              <>
                ConfirmButton takes the same <Code>isPending</Code>.
              </>
            ),
          },
          { names: ["Toast"] },
        ]}
      />

      <PatternHeading href={HREF} id="related" />
      <Related
        links={[
          {
            eyebrow: "Pattern",
            title: "Feedback",
            description: "Saying it worked, or didn't",
            href: "/patterns/feedback",
          },
          {
            eyebrow: "Pattern",
            title: "Empty and error states",
            description: "When the load fails or finds nothing",
            href: "/patterns/empty-and-error-states",
          },
          {
            eyebrow: "Pattern",
            title: "Forms",
            description: "Labels, errors and the submit button",
            href: "/patterns/forms",
          },
        ]}
      />
    </PatternPage>
  );
}
