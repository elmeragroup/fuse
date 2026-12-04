import type { ReactElement, ReactNode } from "react";

import { Bell, Lock, Notebook, Sidebar, SpinnerGap, SquaresFour, Trash, Tray } from "@elmeragroup/fuse/icons";

import { pageMetadata } from "../../../components/docs-page";
import {
  CoverageList,
  P,
  PatternCards,
  PatternHeading,
  PatternPage,
} from "../../../components/patterns/pattern-kit";
import { staticPagesIn } from "../../../lib/pages";

const HREF = "/patterns";

export const metadata = pageMetadata(HREF);

/** Each pattern's icon on its card. */
const ICONS = {
  "/patterns/forms": <Notebook />,
  "/patterns/feedback": <Bell />,
  "/patterns/loading": <SpinnerGap />,
  "/patterns/empty-and-error-states": <Tray />,
  "/patterns/destructive-actions": <Trash />,
  "/patterns/data-display": <SquaresFour />,
  "/patterns/app-shell-and-navigation": <Sidebar />,
  "/patterns/sign-in-and-signing": <Lock />,
} satisfies Record<string, ReactNode>;

/** The pattern pages, from the manifest the SideNav reads, so the cards cannot drift from the nav. */
const PATTERNS = staticPagesIn("patterns")
  .filter((page) => page.href !== HREF)
  .map((page) => ({
    href: page.href,
    title: page.label,
    description: page.description,
    icon: Object.entries(ICONS).find(([href]) => href === page.href)?.[1],
  }));

export default function PatternsPage(): ReactElement {
  return (
    <PatternPage href={HREF} source="patterns/page.tsx">
      <P>
        A component page documents one part. Each pattern below starts from a problem and shows the parts that
        solve it, live.
      </P>

      <PatternHeading href={HREF} id="patterns" />
      <PatternCards items={PATTERNS} />

      <PatternHeading href={HREF} id="page-anatomy" />
      <P>
        Every pattern page covers Behavior, Do and don&apos;t, Accessibility and Components used. Most open
        with When to use, and some name each part of a live demo under Anatomy.
      </P>
      <CoverageList
        items={[
          { title: "When to use", description: "The problem it solves, and what to use instead." },
          { title: "Anatomy", description: "A live demo built from Fuse components, with each part named." },
          {
            title: "Behavior",
            description: "What happens at each step, and whether Fuse or your app owns it.",
          },
          { title: "Do and don't", description: "Paired guidance." },
          { title: "Accessibility", description: "What Fuse handles, and what your app must still do." },
          { title: "Components used", description: "Links to each component's page and API reference." },
        ]}
      />

      <PatternHeading href={HREF} id="suggest" />
      <P>
        Patterns are written from product work. Open an issue with a screenshot, the components the screen
        uses and the problem it solves.
      </P>
    </PatternPage>
  );
}
