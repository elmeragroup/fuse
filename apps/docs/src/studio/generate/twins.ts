/**
 * The markdown twin of each studio page. A studio page is a canvas a person edits in a browser, so
 * an agent that reads the docs as text cannot use it. Search still finds it by its title and
 * description, so its twin says what the page lets a person do and links the handbook sections
 * that hold the same facts as text. Each twin names only the facts its links hold: every topical
 * word in it is a search term that could pull a documentation question onto the studio.
 */

import type { CatalogSection } from "@elmeragroup/docs-catalog";

import { OVERVIEW_SECTION_ID } from "../../lib/anchors.ts";
import { STUDIO_PAGES } from "../lib/pages.ts";
import type { StudioPage } from "../lib/pages.ts";

/** A handbook section that holds, as text, facts a studio page shows. */
type TextSource = {
  /** The section's heading. */
  readonly label: string;
  /** The section's href, fragment included. */
  readonly href: string;
  /** What the section holds, as a phrase that follows its link. */
  readonly holds: string;
};

/** What a studio page lets a person do, and where an agent reads the same facts. */
type StudioTwin = {
  /** The task to send a person to the page for, as a phrase after "Send a person here to". */
  readonly sendFor: string;
  /** The handbook sections that hold the page's facts, in reading order. */
  readonly sources: readonly TextSource[];
};

const TWINS = new Map<string, StudioTwin>(
  Object.entries({
    "/studio": {
      sendFor: "try an edit to the base theme across many components at once",
      sources: [
        {
          label: "Theming",
          href: "/foundations/theming",
          holds: "the theme axes and how a page sets its theme",
        },
        { label: "Tokens", href: "/handbook/tokens", holds: "every token a theme sets" },
      ],
    },
    "/studio/density": {
      sendFor:
        "compare the spacing of the same controls, rows and surfaces dense against comfortable, tune a density metric with its slider, and see which parts read it",
      sources: [
        { label: "Density", href: "/foundations/density", holds: "how a page picks dense or comfortable" },
        {
          label: "Metrics by role",
          href: "/handbook/tokens#density-metrics",
          holds: "the value of every metric",
        },
        {
          label: "Parts by role",
          href: "/handbook/tokens#density-parts",
          holds: "which parts belong to each density role",
        },
      ],
    },
    "/studio/shape": {
      sendFor: "try another radius on real parts: drag a radius slider and the corners in the preview redraw",
      sources: [
        {
          label: "Inner corners",
          href: "/foundations/theming#inner-corners",
          holds: "how an inner corner follows its shell",
        },
        {
          label: "Lengths and font weights",
          href: "/handbook/tokens#other-roles",
          holds: "the name and purpose of each radius role",
        },
        {
          label: "Brand palettes in Theming",
          href: "/foundations/theming#brand-palettes",
          holds: "the corner set each identity picks, and how to override the radius",
        },
      ],
    },
    "/studio/color": {
      sendFor: "try a color and watch its contrast",
      sources: [
        {
          label: "Roles in every Neutral theme",
          href: "/foundations/palettes#roles-neutral",
          holds: "each role's value per brand and segment",
        },
        {
          label: "Roles in every Branded theme",
          href: "/foundations/palettes#roles-branded",
          holds: "the same for the branded themes",
        },
        {
          label: "Contrast",
          href: "/foundations/palettes#contrast",
          holds:
            "each pair's WCAG ratio per brand in the neutral identity, private segment and light scheme, and the pairs below AA in every other theme and scheme",
        },
        {
          label: "Color scheme",
          href: "/foundations/theming#color-scheme",
          holds: "how a page follows light or dark",
        },
        {
          label: "First paint in your framework",
          href: "/foundations/theming#first-paint",
          holds: "the scheme at first paint, and a forced scheme",
        },
        {
          label: "How it resolves",
          href: "/foundations/theming#how-it-resolves",
          holds: "which roles keep their light value in dark",
        },
        {
          label: "Color tokens",
          href: "/handbook/tokens#color-tokens",
          holds: "what each color token is for",
        },
      ],
    },
    "/studio/type": {
      sendFor:
        "try a font stack on a specimen and tune the typography tokens, from the heading scale's sizes and line heights to the font weights",
      sources: [
        { label: "Fonts", href: "/foundations/fonts", holds: "how an app loads its fonts" },
        {
          label: "Lengths and font weights",
          href: "/handbook/tokens#other-roles",
          holds: "the heading and paragraph roles of each theme",
        },
      ],
    },
    "/studio/screens": {
      sendFor:
        "see one token edit on the base brand's branded and neutral screens side by side, such as a branded checkout beside a neutral settings dialog",
      sources: [
        { label: "Theme matrix", href: "/handbook/theme-matrix", holds: "the same parts in all 24 themes" },
        {
          label: "Three axes",
          href: "/foundations/theming#three-axes",
          holds: "what identity, brand and segment change",
        },
        {
          label: "Brand palettes",
          href: "/foundations/palettes#brand-palettes",
          holds: "each brand's ramps",
        },
        {
          label: "Brand palettes in Theming",
          href: "/foundations/theming#brand-palettes",
          holds: "the corner set each identity picks",
        },
      ],
    },
  })
);

function twinSection(page: StudioPage, twin: StudioTwin): CatalogSection {
  const markdown = [
    `# ${page.title}`,
    "",
    page.description,
    "",
    "The page itself is an interactive editor for a person in a browser. It shows the base theme the person picks, applies their edits live, and exports them as CSS or a share link.",
    "",
    `Send a person here to ${twin.sendFor}. To answer from the docs, read:`,
    "",
    ...twin.sources.map((source) => `- [${source.label}](${source.href}): ${source.holds}.`),
  ].join("\n");
  return { id: OVERVIEW_SECTION_ID, depth: 2, markdown };
}

/**
 * The sections of each studio page's twin, keyed by href.
 *
 * @returns One section per studio page, in manifest order.
 * @throws When a studio page has no twin, so a new page cannot ship without one.
 */
export function studioTwinSections(): ReadonlyMap<string, readonly CatalogSection[]> {
  return new Map(
    STUDIO_PAGES.map((page) => {
      const twin = TWINS.get(page.href);
      if (twin === undefined)
        throw new Error(`${page.href} has no markdown twin in src/studio/generate/twins.ts`);
      return [page.href, [twinSection(page, twin)]] as const;
    })
  );
}
