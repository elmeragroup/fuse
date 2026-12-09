import type { ReactElement } from "react";

import { requireComponent } from "../lib/component-page";
import { guidelinesFor } from "../lib/nav";
import { ComponentViewTabs } from "./component-view-tabs";
import { DocsLede } from "./docs-lede";
import { DocsPageTitle } from "./docs-page-title";
import { InlineMarkdown } from "./inline-markdown";
import { MetaLinks } from "./meta-links";
import { COMPONENTS_SECTION, PageBreadcrumb } from "./page-breadcrumb";

/** The page whose intro to render, named by its route slug. */
type ComponentIntroProps = {
  slug: string;
};

/**
 * The head of a component page: the trail to the components, the H1, the lede and the two meta
 * links. Every authored page opens with it, so all pages share one order. The page's import is in
 * its Usage code, and each API part shows its own RSC badge. A component with a Guidelines page also gets the
 * "Guidelines | Code" strip, with this page, the Code view, current.
 */
export function ComponentIntro({ slug }: ComponentIntroProps): ReactElement {
  const component = requireComponent(slug);
  return (
    <>
      <PageBreadcrumb section={COMPONENTS_SECTION} page={component.title} />
      <DocsPageTitle>{component.title}</DocsPageTitle>
      <DocsLede>
        <InlineMarkdown text={component.lede} />
      </DocsLede>
      <MetaLinks
        markdownUrl={component.markdownUrl}
        sourceUrl={component.sourceUrl}
        sourcePath={component.sourcePath}
      />
      {guidelinesFor(slug) === undefined ? null : <ComponentViewTabs slug={slug} current="code" />}
    </>
  );
}
