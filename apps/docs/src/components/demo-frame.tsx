import { Suspense } from "react";
import type { ReactElement, ReactNode } from "react";

import { requireComponent } from "../lib/component-page";
import { DEMOS_FOLDER, demoSourceHref, pageFolder, readDemoSource } from "../lib/demo-source";
import type { DemoLocation } from "../lib/demo-source";
import { hasLiveCode } from "../lib/live-code/live-code-demo";
import { guidanceAt } from "../lib/nav";
import { tv } from "../lib/tv";
import { DemoHydrationMarker } from "./demo-hydration-marker";
import { DemoStage } from "./demo-stage";
import type { DemoLayout } from "./demo-stage";
import { DemoTabs } from "./demo-tabs";
import { DoDontCaptions } from "./do-dont-card";
import { GuidanceDemo } from "./guidance-demo";
import { LiveCodeBoundary } from "./live-code/live-code-boundary";
import { RetryBoundary } from "./retry-boundary";

/**
 * The page a demo belongs to, which locates its `demos/` directory beside the page's route file. A
 * component page names its slug. Any other page, such as a Guidelines, pattern or handbook page,
 * names its own href, which the prose reader checks against the page.
 */
type DemoOwner =
  | {
      /** The slug of the component page this demo belongs to. */
      slug: string;
      page?: never;
    }
  | {
      /** The href of the page this demo belongs to, such as `/components/button/guidelines`. */
      page: string;
      slug?: never;
    };

type DemoFrameProps = DemoOwner & {
  /** Anchor id, unique inside the page; the on-page TOC links to it. */
  id: string;
  title: string;
  /**
   * The level of the demo's heading. A component page's examples sit under its `## Examples`
   * heading at level 3, which the page writes as `level={3}`; the TOC nests them there.
   */
  level?: 2 | 3;
  /** Demo file name inside the page's `demos/` directory — the file the page imports. */
  file: string;
  /** The rendered demo, imported by the page as an ordinary ESM module. */
  children: ReactNode;
  /**
   * The caption of each card of a guidance page's comparison demo, in card order. `<DoAndDont>`
   * sets it from the list it pairs with the demo, and the demo then draws as a comparison.
   */
  captions?: readonly ReactNode[];
};

const demoFrame = tv({
  slots: {
    root: "mt-10",
    // The heading keeps the anchor id the on-page TOC links to, and lands below the sticky docs
    // header with the frame's top edge in view.
    heading: "scroll-mt-[calc(var(--spacing-docs-header)_+_1.5rem)]",
    hidden: "sr-only",
  },
  variants: {
    // A guidance demo's title sits above its box in the prose. At level 2 it is a section of the
    // page, such as Anatomy, and keeps the prose's section heading. At level 3 it names one demo
    // inside a section, so it is a small label over the box.
    guidance: {
      2: { heading: "mb-4" },
      3: { heading: "text-sm font-medium mt-0 mb-2 text-muted-foreground" },
    },
    // A comparison's cards say what each case is, so its heading names the demo for the anchor,
    // the markdown and screen readers alone.
    layout: {
      framed: {},
      comparison: { root: "mt-6", heading: "sr-only" },
    },
  },
});

const { root, heading, hidden } = demoFrame();

/**
 * The demo frame: a flush Frame titled with the demo, with a Demo view, the theme-tinted stage,
 * and a Code view, the source of the very file that rendered the stage, with actions that copy
 * it and open it in a Sheet. A component demo is Live code (`hasLiveCode`): its parts' props are
 * editable on the stage, the stage stays above the Code view, and the Code view, Copy and the
 * Sheet carry the edits. The footer switches between the views.
 *
 * A server component, so the source comes from a read of the demo file during prerendering rather
 * than from generated data threaded through the page. The page carries it as plain text. The
 * docs' one highlighter marks it up in the prerendered `/demo-source` route, which the client
 * `DemoTabs` fetches the first time its Code view shows. `DemoTabs` holds the view switch and the
 * Sheet, and only the stage follows the preview theme (`DemoStage`). The heading keeps its level
 * and id inside `Frame.Title`, so the TOC and screen readers find the demo as before.
 *
 * A demo that reads the clock while it renders cannot prerender, such as one that builds today's
 * date. The boundary keeps such a demo out of the static HTML, and
 * the browser renders it on hydration; every other demo prerenders as before. The marker inside
 * the boundary stamps `data-demo-hydrated` on the frame once the demo is live. A demo that fails
 * to render shows a reload prompt in its stage, and the page around it keeps working.
 */
export function DemoFrame({
  slug,
  page,
  id,
  title,
  level = 2,
  file,
  children,
  captions,
}: DemoFrameProps): ReactElement {
  const Heading = level === 3 ? "h3" : "h2";
  const route = slug === undefined ? page.slice(1) : `components/${slug}`;
  if (page !== undefined && guidanceAt(page) !== undefined) {
    return (
      <GuidanceDemoFrame location={{ route, file }} id={id} title={title} level={level} captions={captions}>
        {children}
      </GuidanceDemoFrame>
    );
  }
  return (
    <section className={root()} data-demo-frame aria-labelledby={id}>
      <DemoFrameTabs
        location={{ route, file }}
        title={title}
        labelId={id}
        heading={
          <Heading id={id} className={heading()}>
            {title}
          </Heading>
        }>
        {children}
      </DemoFrameTabs>
    </section>
  );
}

type DemoFrameTabsProps = {
  location: DemoLocation;
  title: string;
  /** The id of the element that names the frame, which the hydration marker finds it by. */
  labelId: string;
  heading?: ReactNode;
  children: ReactNode;
};

/** The tabs, stage and source of one frame: a component demo's frame is Live code. */
function DemoFrameTabs({ location, title, labelId, heading, children }: DemoFrameTabsProps): ReactElement {
  const demo = readDemoSource(location);
  return (
    <DemoTabs
      title={title}
      heading={heading}
      codeView={hasLiveCode(location.route) ? "live" : "static"}
      file={location.file}
      stage={
        <DemoStage>
          <RetryBoundary subject="This demo">
            <LiveCodeBoundary>
              <Suspense fallback={null}>
                {children}
                <DemoHydrationMarker headingId={labelId} />
              </Suspense>
            </LiveCodeBoundary>
          </RetryBoundary>
        </DemoStage>
      }
      sourceText={demo.source}
      sourceHref={demoSourceHref(location)}
    />
  );
}

type GuidanceDemoFrameProps = {
  location: DemoLocation;
  /** Anchor id of the title, which the on-page TOC links to. */
  id: string;
  title: string;
  level: 2 | 3;
  /** The captions of a comparison's cards, which draw the demo as a comparison. */
  captions: readonly ReactNode[] | undefined;
  children: ReactNode;
};

/**
 * The frame of a demo on a guidance page, a component's Guidelines or a pattern. Its title is a
 * heading in the prose, at the level the page gives it, so the TOC and the markdown twin keep it.
 * Under it sits one box: the theme-tinted stage, with no title bar and no Demo or Code switch, then
 * a footer that names the preview theme, the density and the demo file, with a Show code toggle
 * that opens the source in place (`GuidanceDemo`). The source comes from the same read of the demo
 * file and the same `/demo-source` route as a component demo's Code view.
 *
 * A comparison, which `<DoAndDont>` gives its captions, has no box: its cards stand on the page
 * under the preview theme, each with its caption, and the file and the toggle sit on a line under
 * them. Its heading stays in the page, visually hidden, so its anchor and the markdown's heading
 * still match.
 */
function GuidanceDemoFrame({
  location,
  id,
  title,
  level,
  captions,
  children,
}: GuidanceDemoFrameProps): ReactElement {
  const Heading = level === 3 ? "h3" : "h2";
  const demo = readDemoSource(location);
  const layout: DemoLayout = captions === undefined ? "framed" : "comparison";
  const frame = demoFrame({ guidance: level, layout });
  const content = (
    <>
      {children}
      <DemoHydrationMarker headingId={id} />
    </>
  );
  return (
    <section className={frame.root()} data-demo-frame aria-labelledby={id}>
      <Heading id={id} className={frame.heading()}>
        {title}
      </Heading>
      <GuidanceDemo
        path={[pageFolder(location.route), DEMOS_FOLDER, location.file].join("/")}
        sourceText={demo.source}
        sourceHref={demoSourceHref(location)}
        layout={layout}
        stage={
          <DemoStage layout={layout}>
            <RetryBoundary subject="This demo">
              <Suspense fallback={null}>
                {captions === undefined ? (
                  content
                ) : (
                  <DoDontCaptions captions={captions}>{content}</DoDontCaptions>
                )}
              </Suspense>
            </RetryBoundary>
          </DemoStage>
        }
      />
    </section>
  );
}

type DefaultDemoProps = {
  /** Slug of the component page; locates the `demos/` directory and names the stage. */
  slug: string;
  /** Demo file name inside the page's `demos/` directory. */
  file: string;
  /** The rendered demo: one plain instance of the page's component. */
  children: ReactNode;
};

/** The id of the default stage's label. A page has one default stage, so the id is fixed. */
const DEFAULT_DEMO_LABEL = "default-demo";

/**
 * A component page's default stage, right under its intro. It is one frame with the component in
 * its plainest form, and its Code view. It has no heading and no TOC entry, so a visually hidden
 * label names it, such as "Button demo".
 */
export function DefaultDemo({ slug, file, children }: DefaultDemoProps): ReactElement {
  const { title } = requireComponent(slug);
  const label = `${title} demo`;
  return (
    <section className={root()} data-demo-frame aria-labelledby={DEFAULT_DEMO_LABEL}>
      <span id={DEFAULT_DEMO_LABEL} className={hidden()}>
        {label}
      </span>
      <DemoFrameTabs
        location={{ route: `components/${slug}`, file }}
        title={label}
        labelId={DEFAULT_DEMO_LABEL}>
        {children}
      </DemoFrameTabs>
    </section>
  );
}
