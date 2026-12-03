import type { ReactElement, ReactNode } from "react";

import Link from "next/link";

import { Badge } from "@elmeragroup/fuse/badge";

import {
  ExampleGrid,
  RuleText,
  UsageExample,
  UsageHeading,
  UsagePage,
  usageMetadata,
  WhenToUse,
} from "../../../../../components/usage-page";

const SLUG = "badge";

export const metadata = usageMetadata(SLUG);

/** One badge with its variant's name under it. */
function Swatch({ name, children }: { name: string; children: ReactNode }): ReactElement {
  return (
    <span className="flex flex-col items-center gap-1.5">
      {children}
      <code className="text-xs text-muted-foreground">{name}</code>
    </span>
  );
}

export default function BadgeUsagePage(): ReactElement {
  return (
    <UsagePage slug={SLUG}>
      <UsageHeading slug={SLUG} id="when-to-use-it" />
      <WhenToUse
        useTitle="Use a badge"
        use={[
          "To show a record's status: Paid, Overdue, Scheduled.",
          "To show a count with its noun: 3 meters.",
          "To tag something: New, Beta.",
        ]}
        instead={[
          <>
            Something happens on press: a <Link href="/components/button">button</Link>. A badge is not
            interactive.
          </>,
          <>
            Something stays on or off when pressed: a <Link href="/components/toggle">toggle</Link>.
          </>,
          <>
            The status needs a sentence or an action: an <Link href="/components/alert">alert</Link>.
          </>,
          "The status is part of a sentence: plain text.",
        ]}
      />

      <UsageHeading slug={SLUG} id="choose-a-variant" />
      <p>
        There are 19 variants. Each status color comes in three strengths: filled, soft on a tinted surface,
        and outline in the border and text. Three more sit quietly on a neutral surface.
      </p>
      <ExampleGrid columns={1}>
        <UsageExample
          id="variant-filled"
          label="Filled"
          description="The strongest. A status that must stand out.">
          <Swatch name="default">
            <Badge>Active</Badge>
          </Swatch>
          <Swatch name="secondary">
            <Badge variant="secondary">Draft</Badge>
          </Swatch>
          <Swatch name="destructive">
            <Badge variant="destructive">Overdue</Badge>
          </Swatch>
          <Swatch name="success">
            <Badge variant="success">Paid</Badge>
          </Swatch>
          <Swatch name="warning">
            <Badge variant="warning">Due soon</Badge>
          </Swatch>
          <Swatch name="info">
            <Badge variant="info">Scheduled</Badge>
          </Swatch>
        </UsageExample>
        <UsageExample id="variant-soft" label="Soft" description="Calmer. Many statuses in a list or table.">
          <Swatch name="soft-destructive">
            <Badge variant="soft-destructive">Overdue</Badge>
          </Swatch>
          <Swatch name="soft-success">
            <Badge variant="soft-success">Paid</Badge>
          </Swatch>
          <Swatch name="soft-warning">
            <Badge variant="soft-warning">Due soon</Badge>
          </Swatch>
          <Swatch name="soft-info">
            <Badge variant="soft-info">Scheduled</Badge>
          </Swatch>
        </UsageExample>
        <UsageExample
          id="variant-outline"
          label="Outline"
          description="The lightest. Color in the border and text only.">
          <Swatch name="outline">
            <Badge variant="outline">Archived</Badge>
          </Swatch>
          <Swatch name="outline-secondary">
            <Badge variant="outline-secondary">Draft</Badge>
          </Swatch>
          <Swatch name="outline-destructive">
            <Badge variant="outline-destructive">Overdue</Badge>
          </Swatch>
          <Swatch name="outline-success">
            <Badge variant="outline-success">Paid</Badge>
          </Swatch>
          <Swatch name="outline-warning">
            <Badge variant="outline-warning">Due soon</Badge>
          </Swatch>
          <Swatch name="outline-info">
            <Badge variant="outline-info">Scheduled</Badge>
          </Swatch>
        </UsageExample>
        <UsageExample
          id="variant-neutral"
          label="Neutral surfaces"
          description="Tags with no status meaning. card borrows the card color, shown here on a tinted surface.">
          <Swatch name="muted">
            <Badge variant="muted">Inactive</Badge>
          </Swatch>
          <Swatch name="accent">
            <Badge variant="accent">New</Badge>
          </Swatch>
          <Swatch name="card">
            <span className="rounded-md bg-muted p-2">
              <Badge variant="card">Beta</Badge>
            </span>
          </Swatch>
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>
          <RuleText level="must">The word says the status, so color is never the only signal.</RuleText>
        </li>
        <li>
          <RuleText level="should">
            Pick one strength per list or table. Filled and soft badges side by side make one status look like
            two.
          </RuleText>
        </li>
        <li>
          <RuleText level="should">
            Keep the same status on the same color across the product. The destructive variants draw the
            theme&apos;s error color, for things that are overdue or failed.
          </RuleText>
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="size" />
      <ExampleGrid columns={3}>
        <UsageExample id="size-small" label="Small" description="Dense table rows.">
          <Badge size="sm">3 meters</Badge>
        </UsageExample>
        <UsageExample id="size-default" label="Default" description="Almost everywhere.">
          <Badge>Active</Badge>
        </UsageExample>
        <UsageExample id="size-large" label="Large" description="Beside larger text, such as a heading.">
          <Badge size="lg">Active</Badge>
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>Use the default size almost everywhere.</li>
        <li>Small fits dense table rows. Large sits beside larger text, such as a heading.</li>
        <li>
          Size changes only the text and padding. A badge is a label, not a control, so it does not follow the
          control sizes.
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="behavior" />
      <ExampleGrid columns={3}>
        <UsageExample
          id="behavior-no-states"
          label="No states"
          description="A badge has no hover, focus or pressed look. Nothing suggests an action it does not have.">
          <Badge variant="success">Paid</Badge>
        </UsageExample>
        <UsageExample
          id="behavior-in-text"
          label="Sits in text"
          description="It is an inline label, so it can sit inside a sentence, such as an item's description.">
          <span className="text-sm flex flex-col gap-1">
            <span className="font-medium">Invoice 1042</span>
            <span className="text-muted-foreground">
              Due 1 December <Badge variant="soft-warning">Due soon</Badge>
            </span>
          </span>
        </UsageExample>
        <UsageExample
          id="behavior-fits"
          label="Fits its words"
          description="The pill grows with its label. Leave room for longer words in other languages.">
          <Badge variant="destructive">Overdue</Badge>
          <Badge variant="destructive" lang="fi">
            Erääntynyt
          </Badge>
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug={SLUG} id="write-the-label" />
      <ExampleGrid>
        <UsageExample
          id="label-do"
          tone="do"
          description="One or two words in sentence case. The status itself, and a count with its noun.">
          <Badge variant="destructive">Overdue</Badge>
          <Badge variant="secondary">3 meters</Badge>
        </UsageExample>
        <UsageExample
          id="label-dont"
          tone="dont"
          description="A verb reads like a button people cannot press. A bare number is read out without its meaning.">
          <Badge variant="destructive">Pay now</Badge>
          <Badge variant="secondary">3</Badge>
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug={SLUG} id="accessibility" />
      <ul>
        <li>Screen readers read the label as plain text, where it sits.</li>
        <li>A badge is not in the tab order and has no role, so keyboard users never stop on it.</li>
        <li>The label is the whole message. Color only repeats it.</li>
        <li>
          <RuleText level="must">
            Don&apos;t make a badge clickable. If it should do something, use a button.
          </RuleText>
        </li>
      </ul>
    </UsagePage>
  );
}
