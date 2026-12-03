import type { ReactElement, ReactNode } from "react";

import type { Metadata } from "next";
import Link from "next/link";
import { tv } from "tailwind-variants";

import { requireComponent } from "../lib/component-page";
import { ogComponentPath, ogMetadata } from "../lib/og-metadata";
import { componentHref } from "../lib/pages";
import { requireUsagePage } from "../lib/usage-pages";
import { ComponentViewTabs } from "./component-view-tabs";
import { DemoHydrationMarker } from "./demo-hydration-marker";
import { DocsLede } from "./docs-lede";
import { DocsPageTitle } from "./docs-page-title";
import { DocsProse } from "./docs-prose";
import { InlineMarkdown } from "./inline-markdown";

/**
 * Metadata for a component's Usage page: the component's title with "usage", the Usage manifest's
 * description, and the component's Open Graph card, which both tabs share.
 */
export function usageMetadata(slug: string): Metadata {
  const component = requireComponent(slug);
  const page = requireUsagePage(slug);
  return {
    title: `${component.title} usage`,
    description: page.description,
    ...ogMetadata({ image: ogComponentPath(slug), alt: `Fuse: ${component.title}` }),
  };
}

const usage = tv({
  slots: {
    pointer:
      "not-prose mt-12 flex items-center justify-between gap-4 rounded-lg border border-border p-5 text-foreground no-underline hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    pointerText: "flex flex-col gap-1",
    pointerTitle: "text-base font-medium",
    pointerBody: "text-sm text-muted-foreground",
    pointerAction: "text-sm font-medium shrink-0",
    whenGrid: "not-prose mt-4 grid gap-4 min-[40rem]:grid-cols-2",
    whenCard: "rounded-lg border border-border p-5",
    whenTitle: "text-base font-medium m-0 mb-2",
    whenList: "text-sm leading-relaxed m-0 flex list-disc flex-col gap-1.5 ps-5",
    tag: "text-xs font-semibold tracking-wider me-2 inline-block rounded-sm px-1.5 leading-4",
    check: "text-xs text-muted-foreground",
    grid: "not-prose my-5 grid gap-4",
    example: "m-0 flex flex-col gap-2",
    stage:
      "flex min-h-24 flex-wrap items-center justify-center gap-3 rounded-lg border border-border bg-background p-5",
    caption: "text-sm leading-relaxed text-muted-foreground",
    captionLabel: "font-medium text-foreground",
    verdict: "text-sm font-semibold",
  },
  variants: {
    level: {
      must: { tag: "bg-foreground text-background" },
      should: { tag: "border border-foreground text-foreground" },
    },
    columns: {
      1: { grid: "" },
      2: { grid: "min-[40rem]:grid-cols-2" },
      3: { grid: "min-[40rem]:grid-cols-2 min-[60rem]:grid-cols-3" },
    },
    tone: {
      plain: {},
      do: { stage: "border-t-4 border-t-success", verdict: "text-success" },
      dont: { stage: "border-t-4 border-t-destructive", verdict: "text-destructive" },
    },
  },
});

type UsagePageProps = {
  /** The component page's slug; it must have an entry in `usage-pages.ts`. */
  slug: string;
  children: ReactNode;
};

/**
 * The shell of a component's Usage page: the component's H1 and lede, the "Usage | Code" strip
 * with Usage current, the guidance, and a pointer to the Code tab at the end.
 */
export function UsagePage({ slug, children }: UsagePageProps): ReactElement {
  const component = requireComponent(slug);
  const page = requireUsagePage(slug);
  const { pointer, pointerText, pointerTitle, pointerBody, pointerAction } = usage();
  return (
    <>
      <DocsPageTitle>{component.title}</DocsPageTitle>
      <DocsLede>
        <InlineMarkdown text={component.lede} />
      </DocsLede>
      <ComponentViewTabs slug={slug} current="usage" />
      <DocsProse context="component">{children}</DocsProse>
      <Link href={componentHref(slug)} className={pointer()}>
        <span className={pointerText()}>
          <span className={pointerTitle()}>Building it?</span>
          <span className={pointerBody()}>{page.codeTab}</span>
        </span>
        <span className={pointerAction()}>Code →</span>
      </Link>
    </>
  );
}

type UsageHeadingProps = {
  slug: string;
  /** The section's id in the page's `usage-pages.ts` entry. */
  id: string;
};

/** One section heading of a Usage page, titled from its manifest entry, which the TOC also reads. */
export function UsageHeading({ slug, id }: UsageHeadingProps): ReactElement {
  const section = requireUsagePage(slug).sections.find((candidate) => candidate.id === id);
  if (section === undefined) {
    throw new Error(`The Usage page of "${slug}" lists no section "${id}" in src/lib/usage-pages.ts`);
  }
  return <h2 id={section.id}>{section.title}</h2>;
}

type WhenToUseProps = {
  /** The first card's title, such as "Use a button". */
  useTitle: string;
  /** What the component is for. */
  use: readonly ReactNode[];
  /** What to reach for instead, and when. */
  instead: readonly ReactNode[];
};

/** The two cards under "When to use it": when to use the component, and when to use something else. */
export function WhenToUse({ useTitle, use, instead }: WhenToUseProps): ReactElement {
  const { whenGrid, whenCard, whenTitle, whenList } = usage();
  const card = (title: string, items: readonly ReactNode[]): ReactElement => (
    <div className={whenCard()}>
      <h3 className={whenTitle()}>{title}</h3>
      <ul className={whenList()}>
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </div>
  );
  return (
    <div className={whenGrid()}>
      {card(useTitle, use)}
      {card("Use something else", instead)}
    </div>
  );
}

type RuleProps = {
  /** MUST is required; SHOULD is recommended. */
  level: "must" | "should";
  children: ReactNode;
  /** How the rule is enforced, such as "Checked in review.", shown muted after it. */
  check?: ReactNode;
};

/** A MUST or SHOULD rule pill. */
export function RuleTag({ level }: Pick<RuleProps, "level">): ReactElement {
  return <span className={usage({ level }).tag()}>{level === "must" ? "MUST" : "SHOULD"}</span>;
}

/** The body of a rule: its pill, its text and how it is checked. Place it in a `<p>` or `<li>`. */
export function RuleText({ level, children, check }: RuleProps): ReactElement {
  return (
    <>
      <RuleTag level={level} />
      {children}
      {check === undefined ? null : (
        <>
          {" "}
          <span className={usage().check()}>{check}</span>
        </>
      )}
    </>
  );
}

/** A rule on its own line. */
export function Rule(props: RuleProps): ReactElement {
  return (
    <p>
      <RuleText {...props} />
    </p>
  );
}

type ExampleGridProps = {
  /** How many examples share a row on a wide screen. */
  columns?: 1 | 2 | 3;
  children: ReactNode;
};

/** A grid of examples. */
export function ExampleGrid({ columns = 2, children }: ExampleGridProps): ReactElement {
  return <div className={usage({ columns }).grid()}>{children}</div>;
}

type UsageExampleProps = {
  /** Id of the caption, unique inside the page; it names the example. */
  id: string;
  /** The caption's lead, such as the variant's name, or "Do" and "Don't" for a `tone`. */
  label?: string;
  /** What the example shows. */
  description: ReactNode;
  /** A Do or Don't example draws a coloured edge on its stage and leads with its verdict. */
  tone?: "plain" | "do" | "dont";
  /** The staged example: real Fuse components, one subject. */
  children: ReactNode;
};

/**
 * One staged example with its caption. It is a demo frame to the browser suites: once its client
 * parts have hydrated, the marker stamps `data-demo-hydrated` on it, which the route sweep waits
 * for before axe reads the page.
 */
export function UsageExample({
  id,
  label,
  description,
  tone = "plain",
  children,
}: UsageExampleProps): ReactElement {
  const { example, stage, caption, captionLabel, verdict } = usage({ tone });
  const lead = tone === "do" ? "Do" : tone === "dont" ? "Don't" : label;
  return (
    <figure className={example()} data-demo-frame aria-labelledby={id}>
      {tone === "plain" ? null : (
        <span className={verdict()} aria-hidden="true">
          {lead}
        </span>
      )}
      <div className={stage()}>{children}</div>
      <figcaption id={id} className={caption()}>
        {lead === undefined ? null : (
          <span className={tone === "plain" ? captionLabel() : "sr-only"}>{lead}. </span>
        )}
        {description}
      </figcaption>
      <DemoHydrationMarker headingId={id} />
    </figure>
  );
}
