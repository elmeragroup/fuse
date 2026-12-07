import type { ReactElement, ReactNode } from "react";

import type { Metadata } from "next";

import { requireComponent } from "../lib/component-page";
import type { GuidanceOutline } from "../lib/guidance";
import { guidelinesHref, patternHref } from "../lib/guidance";
import { guidanceAt } from "../lib/nav";
import { ogDocsPath, ogMetadata } from "../lib/og-metadata";
import { requireStaticPage, STATIC_PAGES } from "../lib/pages";
import { tv } from "../lib/tv";
import { ComponentViewTabs } from "./component-view-tabs";
import { DocsLede } from "./docs-lede";
import { DocsPageTitle } from "./docs-page-title";
import { DocsProse } from "./docs-prose";

/**
 * Page metadata for an authored Overview/Handbook route.
 *
 * Title and description come from the same manifest entry the SideNav and the generated
 * `llms.txt` index read, so the three can never describe a page differently. The card points at
 * the page's image under `/og/docs`.
 */
export function pageMetadata(href: string): Metadata {
  const page = requireStaticPage(href);
  return {
    title: page.label,
    description: page.description,
    ...ogMetadata({
      image: ogDocsPath(href),
      alt: `Fuse: ${page.label}`,
    }),
  };
}

/** The guidance page at `href`; throws when generation found none, so a stale route fails the build. */
function requireGuidance(href: string): GuidanceOutline {
  const page = guidanceAt(href);
  if (page === undefined) {
    throw new Error(
      `${href} is no guidance page. Run \`pnpm --filter docs generate\`, and check its frontmatter.`
    );
  }
  return page;
}

/**
 * A guidance page's metadata, from the frontmatter generation read: its title and description, the
 * markdown twin as a `text/markdown` alternate, as a component page has, and its card under
 * `/og/docs`.
 */
function guidanceMetadata(href: string): Metadata {
  const page = requireGuidance(href);
  return {
    title: page.title,
    description: page.description,
    alternates: { types: { "text/markdown": page.markdownUrl } },
    ...ogMetadata({
      image: ogDocsPath(href),
      alt: `Fuse: ${page.title}`,
    }),
  };
}

/**
 * Page metadata for a component's Guidelines page, which `components/<slug>/guidelines/page.mdx`
 * exports.
 *
 * @param slug - The component page's slug.
 * @returns The page's title, description, markdown alternate and card.
 */
export function guidelineMetadata(slug: string): Metadata {
  return guidanceMetadata(guidelinesHref(slug));
}

/**
 * Page metadata for a pattern page, which `patterns/<slug>/page.mdx` exports.
 *
 * @param slug - The pattern's slug.
 * @returns The page's title, description, markdown alternate and card.
 */
export function patternMetadata(slug: string): Metadata {
  return guidanceMetadata(patternHref(slug));
}

const docsPage = tv({
  base: "",
  variants: {
    layout: {
      page: "",
      // The shell lays a block page out wide, so its preview has the room of a desktop window. The
      // prose keeps its measure, and the preview stands apart from the prose around it.
      block: "mt-5 [&>:not([data-slot=block-preview])]:max-w-[720px] [&>[data-slot=block-preview]]:my-10",
      // A wide page gives its `not-prose` tables the full width, and its prose keeps the docs' reading
      // measure. The padding keeps the 16px a first and last paragraph's margins add on a wide page.
      wide: "py-4 *:not-[.not-prose]:max-w-[39rem]",
    },
  },
});

type DocsPageProps = {
  /** The route this page serves: a manifest entry's href or a guidance page's. */
  href: string;
  children: ReactNode;
};

/**
 * The head a page's prose sits under: a manifest page's label and description, or a guidance
 * page's from its frontmatter. A Guidelines page is titled with its component's name, as its Code
 * view is, and carries the "Guidelines | Code" strip.
 */
function PageHead({ href }: { readonly href: string }): ReactElement {
  if (STATIC_PAGES.some((page) => page.href === href)) {
    const page = requireStaticPage(href);
    return (
      <>
        <DocsPageTitle>{page.label}</DocsPageTitle>
        <DocsLede>{page.description}</DocsLede>
      </>
    );
  }
  const page = requireGuidance(href);
  if (page.kind === "pattern") {
    return (
      <>
        <DocsPageTitle>{page.title}</DocsPageTitle>
        <DocsLede>{page.description}</DocsLede>
      </>
    );
  }
  return (
    <>
      <DocsPageTitle>{requireComponent(page.component).title}</DocsPageTitle>
      <DocsLede>{page.description}</DocsLede>
      <ComponentViewTabs slug={page.component} current="guidelines" />
    </>
  );
}

/**
 * The shared shell of an authored page: H1, lede, prose. A page whose manifest entry sets
 * `layout: "block"` keeps its prose to the measure beside a block preview that takes the width.
 */
export function DocsPage({ href, children }: DocsPageProps): ReactElement {
  const layout = STATIC_PAGES.find((page) => page.href === href)?.layout ?? "page";
  return (
    <>
      <PageHead href={href} />
      <DocsProse className={docsPage({ layout })}>{children}</DocsProse>
    </>
  );
}
