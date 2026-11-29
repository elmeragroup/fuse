import type { ReactElement, ReactNode } from "react";

import type { Metadata } from "next";
import { tv } from "tailwind-variants";

import { ogDocsPath, ogMetadata } from "../lib/og-metadata";
import { requireStaticPage } from "../lib/pages";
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
  /** The manifest href of this route. */
  href: string;
  children: ReactNode;
};

/**
 * The shared shell of an authored page: H1, lede, prose. A page whose manifest entry sets
 * `layout: "block"` keeps its prose to the measure beside a block preview that takes the width.
 */
export function DocsPage({ href, children }: DocsPageProps): ReactElement {
  const page = requireStaticPage(href);
  return (
    <>
      <DocsPageTitle>{page.label}</DocsPageTitle>
      <DocsLede>{page.description}</DocsLede>
      <DocsProse className={docsPage({ layout: page.layout ?? "page" })}>{children}</DocsProse>
    </>
  );
}
