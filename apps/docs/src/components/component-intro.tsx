import type { ReactElement } from "react";

import { requireComponent } from "../lib/component-page";
import { usagePageFor } from "../lib/usage-pages";
import { ComponentViewTabs } from "./component-view-tabs";
import { DocsLede } from "./docs-lede";
import { DocsPageTitle } from "./docs-page-title";
import { InlineMarkdown } from "./inline-markdown";
import { MetaLinks } from "./meta-links";

/** The page whose intro to render, named by its route slug. */
type ComponentIntroProps = {
  slug: string;
};

/**
 * The head of a component page: the H1, the lede and the two meta links. Every authored
 * page opens with it, so all pages share one order. The page's import is in its Usage code,
 * and each API part shows its own RSC badge. A component with a Usage page (`usage-pages.ts`)
 * also gets the "Usage | Code" strip, with this page, the Code view, current.
 */
export function ComponentIntro({ slug }: ComponentIntroProps): ReactElement {
  const component = requireComponent(slug);
  return (
    <>
      <DocsPageTitle>{component.title}</DocsPageTitle>
      <DocsLede>
        <InlineMarkdown text={component.lede} />
      </DocsLede>
      <MetaLinks
        markdownUrl={component.markdownUrl}
        sourceUrl={component.sourceUrl}
        sourcePath={component.sourcePath}
      />
      {usagePageFor(slug) === undefined ? null : <ComponentViewTabs slug={slug} current="code" />}
    </>
  );
}
