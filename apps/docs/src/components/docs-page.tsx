import type { ReactElement, ReactNode } from "react";

import type { Metadata } from "next";

import { requireComponent } from "../lib/component-page";
import { pageFolder } from "../lib/demo-source";
import { docsRouteFile } from "../lib/docs-route-files";
import type { GuidanceOutline } from "../lib/guidance";
import { guidelinesHref, patternHref } from "../lib/guidance";
import { guidanceAt } from "../lib/nav";
import { ogDocsPath, ogMetadata } from "../lib/og-metadata";
import { requireStaticPage, STATIC_PAGES } from "../lib/pages";
import { REPO_BLOB_BASE } from "../lib/repo-source";
import { tv } from "../lib/tv";
import { ComponentViewTabs } from "./component-view-tabs";
import { DocsLede } from "./docs-lede";
import { DocsPageTitle } from "./docs-page-title";
import { DocsProse } from "./docs-prose";
import { MetaLinks } from "./meta-links";
import { COMPONENTS_SECTION, PageBreadcrumb, PATTERNS_SECTION } from "./page-breadcrumb";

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
    // A guidance page's prose starts below the rule or the view strip that closes its head.
    guidance: {
      true: "mt-8",
      false: "",
    },
  },
});

type DocsPageProps = {
  /** The route this page serves: a manifest entry's href or a guidance page's. */
  href: string;
  children: ReactNode;
};

/**
 * The meta row of a guidance page: its markdown twin, and its `page.mdx` on the repo host, in the
 * page's real folder, which holds a route group when the page sits in one.
 */
function GuidanceMetaLinks({ page }: { readonly page: GuidanceOutline }): ReactElement {
  const { repoPath } = docsRouteFile(pageFolder(page.href.slice(1)), "page.mdx");
  return (
    <MetaLinks
      markdownUrl={page.markdownUrl}
      sourceUrl={`${REPO_BLOB_BASE}/${repoPath}`}
      sourcePath={repoPath}
    />
  );
}

const pageHead = tv({
  slots: {
    // A pattern page has no view strip, so a rule closes its head, as the strip closes a
    // Guidelines page's.
    rule: "mt-6 border-0 border-t border-border",
  },
});

const { rule } = pageHead();

/**
 * The head a page's prose sits under: a manifest page's label and description, or a guidance
 * page's from its frontmatter. A guidance page also gets the trail to its section above the H1,
 * and the markdown and source links under the lede. A Guidelines page is titled with its
 * component's name, as its Code view is, and carries the "Guidelines | Code" strip.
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
        <PageBreadcrumb section={PATTERNS_SECTION} page={page.title} />
        <DocsPageTitle>{page.title}</DocsPageTitle>
        <DocsLede>{page.description}</DocsLede>
        <GuidanceMetaLinks page={page} />
        <hr className={rule()} />
      </>
    );
  }
  const { title } = requireComponent(page.component);
  return (
    <>
      <PageBreadcrumb section={COMPONENTS_SECTION} page={title} />
      <DocsPageTitle>{title}</DocsPageTitle>
      <DocsLede>{page.description}</DocsLede>
      <GuidanceMetaLinks page={page} />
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
  const isGuidance = guidanceAt(href) !== undefined;
  // A guidance page's prose is marked, so its markdown tables take the guidance look.
  const marker = isGuidance ? { "data-guidance": "" } : {};
  return (
    <>
      <PageHead href={href} />
      <DocsProse className={docsPage({ layout, guidance: isGuidance })} {...marker}>
        {children}
      </DocsProse>
    </>
  );
}
