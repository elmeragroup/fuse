import { Suspense } from "react";
import type { ReactElement, ReactNode } from "react";

import { tv } from "tailwind-variants";

import { REPO_BLOB_BASE, requirePatternSection } from "../../lib/pattern-pages";
import { DemoHydrationMarker } from "../demo-hydration-marker";
import { LiveCodeBoundary } from "../live-code/live-code-boundary";
import { RetryBoundary } from "../retry-boundary";
import { patternHeadingClass } from "./pattern-kit";
import { PatternStage, PatternStageFooter } from "./pattern-stage";

const patternDemo = tv({
  slots: {
    root: "flex flex-col gap-5",
    // The panel is not positioned, so a popup a demo portals out keeps the document as its
    // containing block, as in a component demo's frame.
    panel: "overflow-hidden rounded-xl border border-border",
  },
});

const { root, panel } = patternDemo();

type PatternDemoProps = {
  /** The page's route, whose TOC titles the demo's heading. */
  href: string;
  /** The page's route segment under `/patterns`; locates the `demos/` directory. */
  slug: string;
  /** The demo's heading id in the page's TOC. */
  id: string;
  /** The demo file inside the page's `demos/` directory, the file the page imports. */
  file: string;
  /** The rendered demo. */
  children: ReactNode;
};

/**
 * A pattern page's live demo: a section heading, then a bordered panel holding the demo on the
 * preview theme's stage, captioned with that theme, its density and the demo's file.
 *
 * It keeps a component frame's hooks: `data-demo-frame` labelled by its heading, and the
 * hydration marker inside the demo's own boundary, which the browser suites wait on.
 */
export function PatternDemo({ href, slug, id, file, children }: PatternDemoProps): ReactElement {
  const section = requirePatternSection(href, id);
  const path = `patterns/${slug}/demos/${file}`;
  return (
    <section className={root()} data-demo-frame aria-labelledby={section.id}>
      <h2 id={section.id} className={patternHeadingClass}>
        {section.title}
      </h2>
      <div className={panel()}>
        <PatternStage>
          <RetryBoundary subject="This demo">
            <LiveCodeBoundary>
              <Suspense fallback={null}>
                {children}
                <DemoHydrationMarker headingId={section.id} />
              </Suspense>
            </LiveCodeBoundary>
          </RetryBoundary>
        </PatternStage>
        <PatternStageFooter path={path} href={`${REPO_BLOB_BASE}/apps/docs/src/app/(docs)/${path}`} />
      </div>
    </section>
  );
}
