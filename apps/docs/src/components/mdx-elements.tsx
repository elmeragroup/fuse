import { Children, cloneElement, createElement, isValidElement } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import Link from "next/link";

import { slugifyHeading } from "../lib/slug";
import { tv } from "../lib/tv";
import { DocsCodeBlock, DocsPlainCodeBlock } from "./docs-code-block";
import { DocsInlineCode } from "./docs-inline-code";
import { DocsSectionHeading } from "./docs-section-heading";
import { DocsTable } from "./docs-table";

/**
 * The element overrides `@next/mdx` applies to every authored `page.mdx`
 * (`mdx-components.tsx`). They exist for four reasons only: heading anchors, so the
 * QuickNav TOC and the rendered page agree on ids without a rehype plugin, fenced code
 * rendered through `DocsCodeBlock`, the one highlighted code renderer, links to the
 * site's own pages through `next/link`, and GitHub tables drawn as the site's other tables.
 */

const HEADING_LEVELS = [2, 3, 4] as const;

type HeadingLevel = (typeof HEADING_LEVELS)[number];

/**
 * The plain text of rendered children.
 *
 * Both callers need it because MDX hands markup over as a tree, not a string: a heading
 * may contain inline markup (`` `code` ``, emphasis) yet has to produce the same anchor
 * the generator recorded for the TOC, and a fenced block's text has to reach the
 * highlighter. `Children.toArray` flattens the tree and drops the empty nodes, leaving
 * strings, numbers and elements to walk.
 */
function plainText(node: ReactNode): string {
  return Children.toArray(node)
    .map((child) => {
      if (isValidElement<{ children?: ReactNode }>(child)) {
        return plainText(child.props.children);
      }
      // What is left is text, or a node with no text of its own (an iterable, a promise).
      return child instanceof Object ? "" : String(child);
    })
    .join("");
}

function mdxHeading(level: HeadingLevel) {
  const tag = `h${String(level)}`;
  function MdxHeading({ children, ...rest }: ComponentProps<"h2">): ReactElement {
    const id = slugifyHeading(plainText(children));
    // A `##` outside `<Prose>`, such as `## Usage`, looks like the generated section headings.
    if (level === 2) {
      return (
        <DocsSectionHeading id={id} scope="outsideProse" {...rest}>
          {children}
        </DocsSectionHeading>
      );
    }
    return createElement(tag, { id, ...rest }, children);
  }
  MdxHeading.displayName = `Mdx${tag.toUpperCase()}`;
  return MdxHeading;
}

/** `h2`–`h4` with the anchor id the on-page TOC links to. */
export const MDX_HEADINGS = {
  h2: mdxHeading(2),
  h3: mdxHeading(3),
  h4: mdxHeading(4),
};

const LANGUAGE_CLASS = "language-";

/**
 * The fence languages printed as plain text. The highlighter reads only JavaScript and misreads
 * CSS comments and shell commands, so these fences render through `DocsPlainCodeBlock`. A fence
 * needs a language either way: one without a class reaches `MdxCode` as inline code.
 */
const PLAIN_LANGUAGES = ["css", "sh", "text"].map((language) => `${LANGUAGE_CLASS}${language}`);

/**
 * Inline code stays a plain element. A fenced block — which MDX marks with a
 * `language-*` class and hands over as one string — becomes a `DocsCodeBlock`, the same
 * renderer the demo frames show their source with, or a `DocsPlainCodeBlock` for a
 * language in {@link PLAIN_LANGUAGES}. MDX ends a fence's text with the newline before the
 * closing backticks; stripping it keeps the block from ending on an empty line.
 */
export function MdxCode({ className, children, ...rest }: ComponentProps<"code">): ReactElement {
  const classes = (className ?? "").split(/\s+/);
  if (!classes.some((name) => name.startsWith(LANGUAGE_CLASS))) {
    return (
      <DocsInlineCode className={className} {...rest}>
        {children}
      </DocsInlineCode>
    );
  }
  const text = plainText(children).replace(/\n+$/, "");
  if (classes.some((name) => PLAIN_LANGUAGES.includes(name))) return <DocsPlainCodeBlock text={text} />;
  return <DocsCodeBlock variant="standalone" className={className} source={text} />;
}

/** The extension that ends a site path naming a file, such as `/llms.txt` or a page's `.md` twin. */
const FILE_EXTENSION = /\.[a-z0-9]+$/iu;

/** Whether a site href names a page, which `next/link` can route to, rather than a file. */
function isSitePage(href: string): boolean {
  const [pathname = ""] = href.split(/[?#]/u, 1);
  return href.startsWith("/") && !href.startsWith("//") && !FILE_EXTENSION.test(pathname);
}

/** Whether an href names another site. */
function isOtherSite(href: string): boolean {
  return /^https?:\/\//iu.test(href);
}

/**
 * A markdown link. A link to one of the site's own pages goes through `next/link`, so it navigates
 * on the client and prefetches as the links of a TSX page do. Any other link, a same-page fragment
 * or a file the site serves included, stays a plain anchor. A link to another site carries
 * `rel="noreferrer"`, which markdown has no syntax for.
 */
export function MdxLink({ href, children, ...rest }: ComponentProps<"a">): ReactElement {
  if (href !== undefined && isSitePage(href)) {
    return (
      <Link href={href} {...rest}>
        {children}
      </Link>
    );
  }
  const rel = href !== undefined && isOtherSite(href) ? { rel: "noreferrer" } : {};
  return (
    <a href={href} {...rel} {...rest}>
      {children}
    </a>
  );
}

/**
 * A markdown bullet list. It states its `list` role, because WebKit drops the role of a list whose
 * markers a page's styles remove, as a guidance page's Related cards do.
 */
export function MdxUl(props: ComponentProps<"ul">): ReactElement {
  // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- WebKit drops the implicit role once a page's styles remove the markers
  return <ul role="list" {...props} />;
}

/**
 * MDX wraps every fence in a `pre` around the `code`, and `MdxCode` already renders that
 * `pre` itself through `DocsCodeBlock`. Wrapping again would nest two `pre` elements, so
 * this passes the children through — carrying any attributes MDX put on the outer `pre`
 * down to the block, rather than dropping them.
 */
export function MdxPre({ children, ...rest }: ComponentProps<"pre">): ReactElement {
  if (isValidElement<ComponentProps<"pre">>(children)) {
    return cloneElement(children, { ...rest, ...children.props });
  }
  return <DocsCodeBlock {...rest} source={plainText(children)} />;
}

/** The text of each header cell in a table's head, in order. */
function headerTexts(children: ReactNode): readonly string[] {
  const head = Children.toArray(children).find(
    (child): child is ReactElement<{ children?: ReactNode }> =>
      isValidElement(child) && child.type === "thead"
  );
  if (head === undefined) return [];
  return Children.toArray(head.props.children).flatMap((row) =>
    isValidElement<{ children?: ReactNode }>(row)
      ? Children.toArray(row.props.children).map((cell) => plainText(cell).trim())
      : []
  );
}

const mdxTable = tv({
  slots: {
    // On a guidance page the table sits in a bordered, rounded box, with a muted header row, rows
    // divided by a rule, and its first column, which names each row, in medium weight.
    wrap: "guidance:rounded-md guidance:border guidance:border-border",
    headerCell:
      "guidance:text-sm guidance:border-b-0 guidance:bg-muted guidance:px-3.5 guidance:py-2.5 guidance:text-foreground",
    // The table sits outside the prose styles, so a link in a cell takes the API reference's link
    // underline here.
    bodyCell:
      "guidance:border-b-0 guidance:border-t guidance:px-3.5 guidance:py-3 guidance:first:font-medium [&_a]:border-b [&_a]:border-border [&_a]:no-underline [&_a:hover]:border-current",
  },
});

const { wrap: tableWrap, headerCell, bodyCell } = mdxTable();

/**
 * A GitHub table an authored page writes, drawn as `DocsTable` draws the site's other tables, and
 * boxed on a guidance page. It scrolls sideways inside its own box at phone width, so the box is a
 * tab stop, named after the table's columns because a markdown table has no caption.
 */
export function MdxTable({ children, ...rest }: ComponentProps<"table">): ReactElement {
  const columns = headerTexts(children).filter((text) => text !== "");
  return (
    <DocsTable.Wrap aria-label={`Table of ${columns.join(", ")}`} className={tableWrap()}>
      <DocsTable.Root {...rest}>{children}</DocsTable.Root>
    </DocsTable.Wrap>
  );
}

/** A GitHub table's header cell, as a column header. */
export function MdxTh({ className, ...props }: ComponentProps<"th">): ReactElement {
  return <DocsTable.HeaderCell scope="col" className={headerCell({ className })} {...props} />;
}

/** A GitHub table's body cell. */
export function MdxTd({ className, ...props }: ComponentProps<"td">): ReactElement {
  return <DocsTable.BodyCell className={bodyCell({ className })} {...props} />;
}
