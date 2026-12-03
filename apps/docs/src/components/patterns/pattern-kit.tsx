import type { ReactElement, ReactNode } from "react";

import Link from "next/link";
import { tv } from "tailwind-variants";

import { Alert } from "@elmeragroup/fuse/alert";
import { Breadcrumb } from "@elmeragroup/fuse/breadcrumb";
import { Check, CheckCircle, Minus, XCircle } from "@elmeragroup/fuse/icons";

import { requireStaticPage } from "../../lib/pages";
import { PATTERNS_HREF, REPO_BLOB_BASE, requirePatternSection } from "../../lib/pattern-pages";
import { DocsPageTitle } from "../docs-page-title";
import { SCROLLER_FOCUS_RING } from "../scroller-focus-ring";

/**
 * The parts a pattern page is built from: its head, section headings, body copy, the decision
 * cards, behaviour tables, notes, Do and Don't pairs, the accessibility split, and the Components
 * used and Related links. Only the pages under `/patterns` render them.
 */
const patternKit = tv({
  slots: {
    // A link in the copy is a plain `<a>` with no class of its own; the cards and chips style theirs.
    page: "text-sm/6 flex flex-col gap-5 text-foreground [&_a:not([class])]:text-foreground [&_a:not([class])]:underline [&_a:not([class]):hover]:text-muted-foreground [&>hr+h2]:mt-2",
    head: "flex flex-col gap-3",
    // The breadcrumb keeps Fuse's own look; it separates its two steps with a slash.
    title: "font-medium m-0",
    lede: "text-lg m-0 text-foreground",
    meta: "text-sm flex gap-2 text-muted-foreground [&_a]:text-muted-foreground [&_a:hover]:text-foreground",
    rule: "my-2 h-px border-0 bg-border",
    heading:
      "text-xl font-medium m-0 mt-6 scroll-mt-[calc(var(--spacing-docs-header)_+_1rem)] font-heading text-foreground",
    paragraph: "m-0",
    list: "m-0 flex list-disc flex-col gap-2 ps-5",
    code: "text-xs font-mono",
    part: "font-medium",
    steps: "m-0 flex list-none flex-col gap-3 p-0",
    step: "flex gap-2.5",
    stepNumber:
      "text-xs font-medium mt-px flex size-5.5 shrink-0 items-center justify-center rounded-full bg-info text-info-foreground",
    tableWrap: ["overflow-x-auto rounded-md border border-border", SCROLLER_FOCUS_RING],
    table: "text-sm/5.5 w-full min-w-140 border-collapse",
    headerCell: "font-medium bg-muted px-3.5 py-2.5 text-start align-top",
    bodyRow: "border-t border-border",
    bodyCell: "first:font-medium px-3.5 py-3 align-top",
    grid: "grid gap-4",
    card: "flex flex-col overflow-hidden rounded-md border border-border",
    preview: "flex min-h-30 border-b border-border bg-muted p-5",
    cardBody: "flex flex-col gap-1.5 px-4 pt-3.5 pb-4",
    cardTitleRow: "flex items-center gap-2",
    cardTitle: "text-base font-medium",
    cardCode: "text-xs font-mono text-muted-foreground",
    cardText: "text-sm/5.5",
    verdict: "text-xs font-medium flex items-center gap-1.5 px-3.5 py-2",
    verdictPreview: "flex bg-muted p-5",
    verdictText: "text-sm/5.5 px-3.5 py-3",
    a11yCard: "flex flex-col gap-2.5 rounded-md border border-border p-4",
    a11yTitle: "text-base font-medium",
    a11yList: "text-sm/5.5 m-0 flex list-none flex-col gap-2 p-0",
    a11yItem: "flex gap-2",
    a11yIcon: "mt-0.75 size-4 shrink-0",
    chipRows: "flex flex-col gap-2.5",
    chipRow: "flex flex-wrap items-center gap-2",
    chip: "text-xs rounded-md border border-border px-2.5 py-1.5 font-mono text-foreground no-underline hover:bg-muted",
    chipNote: "text-sm text-muted-foreground",
    related: "grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3",
    relatedCard:
      "flex flex-col gap-1 rounded-md border border-border px-4 py-3.5 text-foreground no-underline hover:bg-muted",
    relatedEyebrow: "text-xs text-muted-foreground",
    relatedTitle: "text-base font-medium",
    relatedText: "text-sm/5 text-muted-foreground",
    indexGrid: "grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4",
    indexCard:
      "flex flex-col gap-2 rounded-md border border-border p-4 text-foreground no-underline hover:bg-muted",
    indexIcon: "flex size-9 items-center justify-center rounded-md bg-muted [&_svg]:size-5",
    indexTitle: "text-base font-medium",
    indexText: "text-sm/5.5",
    coverage: "m-0 list-none rounded-md border border-border p-0",
    coverageRow: "flex items-start gap-4 border-b border-border px-4 py-3.5 last:border-b-0",
    coverageNumber:
      "text-xs font-medium flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground",
    coverageText: "flex flex-col gap-0.5",
    coverageTitle: "text-base font-medium",
    coverageDescription: "text-sm/5.5 text-muted-foreground",
  },
  variants: {
    align: {
      start: { preview: "items-center justify-start", verdictPreview: "items-center justify-start" },
      center: { preview: "items-center justify-center", verdictPreview: "items-center justify-center" },
      end: { preview: "items-end justify-end", verdictPreview: "items-center justify-end" },
      stack: {
        preview: "flex-col justify-center gap-1.5",
        verdictPreview: "flex-col justify-center gap-1.5",
      },
    },
    // A preview of a modal sits on a scrim, as the dialog does over a page.
    scrim: {
      true: { preview: "bg-foreground/40", verdictPreview: "bg-foreground/40" },
    },
    verdict: {
      do: { verdict: "bg-success-soft text-success-soft-foreground" },
      dont: { verdict: "bg-error-soft text-error-soft-foreground" },
    },
    columns: {
      decision: { grid: "grid-cols-[repeat(auto-fill,minmax(min(340px,100%),1fr))]" },
      pair: { grid: "grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))]" },
    },
  },
  defaultVariants: {
    align: "center",
    scrim: false,
    columns: "pair",
  },
});

const k = patternKit();

/** Where a preview lays out its picture. */
type PreviewAlign = "start" | "center" | "end" | "stack";

type PatternPageProps = {
  /** The manifest href of this route. */
  href: string;
  /** The page's file under the docs routes, for its View source link. */
  source: string;
  children: ReactNode;
};

/**
 * A pattern page: the breadcrumb back to Patterns, the H1, the lede, the source link and a rule,
 * then the page's sections in one column.
 */
export function PatternPage({ href, source, children }: PatternPageProps): ReactElement {
  const page = requireStaticPage(href);
  return (
    <div className={k.page()}>
      <div className={k.head()}>
        {href === PATTERNS_HREF ? null : (
          <Breadcrumb.Root>
            <Breadcrumb.List>
              <Breadcrumb.Item>
                <Breadcrumb.Link render={<Link href={PATTERNS_HREF} />}>Patterns</Breadcrumb.Link>
              </Breadcrumb.Item>
              <Breadcrumb.Separator>/</Breadcrumb.Separator>
              <Breadcrumb.Item>
                <Breadcrumb.Page>{page.label}</Breadcrumb.Page>
              </Breadcrumb.Item>
            </Breadcrumb.List>
          </Breadcrumb.Root>
        )}
        <DocsPageTitle className={k.title()}>{page.label}</DocsPageTitle>
        <p className={k.lede()}>{page.description}</p>
        <p className={k.meta()}>
          <a href={`${REPO_BLOB_BASE}/apps/docs/src/app/(docs)/${source}`} rel="noreferrer">
            View source
          </a>
        </p>
      </div>
      <hr className={k.rule()} />
      {children}
    </div>
  );
}

type PatternHeadingProps = {
  /** The page's route, whose TOC names the section. */
  href: string;
  /** The section's id in the page's TOC. */
  id: string;
};

/** A section heading, titled from the page's TOC so the two cannot disagree. */
export function PatternHeading({ href, id }: PatternHeadingProps): ReactElement {
  const section = requirePatternSection(href, id);
  return (
    <h2 id={section.id} className={k.heading()}>
      {section.title}
    </h2>
  );
}

/** The heading class, for the demo frame's own heading. */
export const patternHeadingClass = k.heading();

/** A paragraph of body copy. */
export function P({ children }: { children: ReactNode }): ReactElement {
  return <p className={k.paragraph()}>{children}</p>;
}

/** A bulleted list of body copy. */
export function Bullets({ items }: { items: readonly ReactNode[] }): ReactElement {
  return (
    <ul className={k.list()}>
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

/** The name that opens a numbered part or a bullet, such as "Label." */
export function Part({ children }: { children: ReactNode }): ReactElement {
  return <strong className={k.part()}>{children}</strong>;
}

/** Inline code: a name from the API, set in the mono face. */
export function Code({ children }: { children: ReactNode }): ReactElement {
  return <code className={k.code()}>{children}</code>;
}

/**
 * The numbered parts under an anatomy demo. Each number matches the marker beside the part on the
 * stage.
 */
export function Steps({ items }: { items: readonly ReactNode[] }): ReactElement {
  return (
    <ol className={k.steps()}>
      {items.map((item, index) => (
        <li key={index} className={k.step()}>
          <span aria-hidden="true" className={k.stepNumber()}>
            {index + 1}
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ol>
  );
}

type PatternTableProps = {
  /** The id of the heading the table sits under, which names its scroller. */
  labelledBy: string;
  /** The column headers, with an optional width such as `w-[22%]`. */
  columns: readonly { label: string; width?: string }[];
  /** The rows; each row's first cell names it and is set in medium weight. */
  rows: readonly (readonly ReactNode[])[];
};

/** A bordered table with a muted header row, such as Behaviour's moments and owners. */
export function PatternTable({ labelledBy, columns, rows }: PatternTableProps): ReactElement {
  return (
    // A wide table scrolls sideways at phone width, so the wrap is a named tab stop, as DocsTable's is.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the tab stop lets keyboard users scroll the table sideways
    <div tabIndex={0} role="group" aria-labelledby={labelledBy} className={k.tableWrap()}>
      <table className={k.table()}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.label} scope="col" className={k.headerCell({ className: column.width })}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className={k.bodyRow()}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className={k.bodyCell()}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type CalloutProps = {
  tone: "warning" | "info";
  title: string;
  children: ReactNode;
};

/** A note in the page's flow, drawn as a Fuse Alert that is not announced. */
export function Callout({ tone, title, children }: CalloutProps): ReactElement {
  return (
    <Alert.Root variant={tone} role="none">
      <Alert.Title level={3}>{title}</Alert.Title>
      <Alert.Description>{children}</Alert.Description>
    </Alert.Root>
  );
}

/**
 * A picture inside a card: Fuse parts posed in one state. It is decoration beside the card's
 * words, so it leaves the accessibility tree and the tab order.
 */
function Picture({ className, children }: { className: string; children: ReactNode }): ReactElement {
  return (
    <div aria-hidden="true" inert className={className}>
      {children}
    </div>
  );
}

/** The grid of decision cards under "When to use which". */
export function DecisionGrid({ children }: { children: ReactNode }): ReactElement {
  return <div className={k.grid({ columns: "decision" })}>{children}</div>;
}

type DecisionCardProps = {
  title: string;
  /** The API the card names, such as `Toast` or `Button isPending`. */
  code: string;
  preview: ReactNode;
  align?: PreviewAlign;
  scrim?: boolean;
  children: ReactNode;
};

/** One choice: a picture of it, its name and API, and when to reach for it. */
export function DecisionCard({
  title,
  code,
  preview,
  align = "center",
  scrim = false,
  children,
}: DecisionCardProps): ReactElement {
  const { preview: previewClass } = patternKit({ align, scrim });
  return (
    <div className={k.card()}>
      <Picture className={previewClass()}>{preview}</Picture>
      <div className={k.cardBody()}>
        <div className={k.cardTitleRow()}>
          <span className={k.cardTitle()}>{title}</span>
          <span className={k.cardCode()}>{code}</span>
        </div>
        <div className={k.cardText()}>{children}</div>
      </div>
    </div>
  );
}

/** The grid of Do and Don't cards, Do on the left of each pair. */
export function DoDontGrid({ children }: { children: ReactNode }): ReactElement {
  return <div className={k.grid()}>{children}</div>;
}

type DoDontProps = {
  verdict: "do" | "dont";
  preview: ReactNode;
  align?: PreviewAlign;
  scrim?: boolean;
  children: ReactNode;
};

/** One half of a Do and Don't pair: the verdict, a picture and the guidance. */
export function DoDont({
  verdict,
  preview,
  align = "center",
  scrim = false,
  children,
}: DoDontProps): ReactElement {
  const { verdict: verdictClass, verdictPreview } = patternKit({ verdict, align, scrim });
  const Icon = verdict === "do" ? CheckCircle : XCircle;
  return (
    <div className={k.card()}>
      <div className={verdictClass()}>
        <Icon aria-hidden="true" className="size-4" weight="bold" />
        {verdict === "do" ? "Do" : "Don't"}
      </div>
      <Picture className={verdictPreview()}>{preview}</Picture>
      <div className={k.verdictText()}>{children}</div>
    </div>
  );
}

type AccessibilitySplitProps = {
  /** What Fuse does for the reader. */
  fuse: readonly ReactNode[];
  /** What the app must still do. */
  app: readonly ReactNode[];
};

/** The accessibility split: what Fuse handles beside what your app does. */
export function AccessibilitySplit({ fuse, app }: AccessibilitySplitProps): ReactElement {
  return (
    <div className={k.grid()}>
      <AccessibilityCard title="Fuse handles" items={fuse} icon="check" />
      <AccessibilityCard title="Your app" items={app} icon="dash" />
    </div>
  );
}

function AccessibilityCard({
  title,
  items,
  icon,
}: {
  title: string;
  items: readonly ReactNode[];
  icon: "check" | "dash";
}): ReactElement {
  return (
    <div className={k.a11yCard()}>
      <div className={k.a11yTitle()}>{title}</div>
      <ul className={k.a11yList()}>
        {items.map((item, index) => (
          <li key={index} className={k.a11yItem()}>
            {icon === "check" ? (
              <Check aria-hidden="true" weight="bold" className={k.a11yIcon({ className: "text-success" })} />
            ) : (
              <Minus aria-hidden="true" weight="bold" className={k.a11yIcon()} />
            )}
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One row of Components used: the components that work together, and an optional note. */
export type ComponentRow = {
  /** Each component by name, which names its page: `AlertDialog` links `/components/alert-dialog`. */
  names: readonly string[];
  /** The page a name links instead, when it has no component page of its own, such as an icon. */
  hrefs?: Readonly<Partial<Record<string, string>>>;
  note?: ReactNode;
};

/** The component's docs slug, from its name: `AlertDialog` is `alert-dialog`. */
function componentSlug(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/gu, "$1-$2").toLowerCase();
}

/** Components used: chips linking each component's page, one row per group. */
export function ComponentsUsed({ rows }: { rows: readonly ComponentRow[] }): ReactElement {
  return (
    <div className={k.chipRows()}>
      {rows.map((row) => (
        <div key={row.names.join()} className={k.chipRow()}>
          {row.names.map((name) => (
            <Link
              key={name}
              href={row.hrefs?.[name] ?? `/components/${componentSlug(name)}`}
              className={k.chip()}>
              {name}
            </Link>
          ))}
          {row.note === undefined ? null : <span className={k.chipNote()}>{row.note}</span>}
        </div>
      ))}
    </div>
  );
}

/** A Related card: where it lives, its title, and why to go there. */
export type RelatedLink = {
  eyebrow: string;
  title: string;
  description: string;
  href: string;
};

/** The Related cards. */
export function Related({ links }: { links: readonly RelatedLink[] }): ReactElement {
  return (
    <div className={k.related()}>
      {links.map((link) => (
        <Link key={link.href} href={link.href} className={k.relatedCard()}>
          <span className={k.relatedEyebrow()}>{link.eyebrow}</span>
          <span className={k.relatedTitle()}>{link.title}</span>
          <span className={k.relatedText()}>{link.description}</span>
        </Link>
      ))}
    </div>
  );
}

/** A pattern on the index: its icon, name and what it covers. */
export type PatternCardItem = {
  href: string;
  title: string;
  description: string;
  icon: ReactNode;
};

/** The index's grid of pattern cards. */
export function PatternCards({ items }: { items: readonly PatternCardItem[] }): ReactElement {
  return (
    <div className={k.indexGrid()}>
      {items.map((item) => (
        <Link key={item.href} href={item.href} className={k.indexCard()}>
          <span aria-hidden="true" className={k.indexIcon()}>
            {item.icon}
          </span>
          <span className={k.indexTitle()}>{item.title}</span>
          <span className={k.indexText()}>{item.description}</span>
        </Link>
      ))}
    </div>
  );
}

/** A numbered list of titled rows in one bordered box, such as what every pattern page covers. */
export function CoverageList({
  items,
}: {
  items: readonly { title: string; description: string }[];
}): ReactElement {
  return (
    <ol className={k.coverage()}>
      {items.map((item, index) => (
        <li key={item.title} className={k.coverageRow()}>
          <span aria-hidden="true" className={k.coverageNumber()}>
            {index + 1}
          </span>
          <span className={k.coverageText()}>
            <span className={k.coverageTitle()}>{item.title}</span>
            <span className={k.coverageDescription()}>{item.description}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
