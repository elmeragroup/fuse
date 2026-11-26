/**
 * The non-component half of the site inventory.
 *
 * Component pages are generated from the library and never listed here. These are the
 * hand-authored groups — Overview, Handbook and Blocks — and each entry carries the
 * one-line description that the generated `llms.txt` index publishes and the page
 * itself uses as its metadata description. The description lives next to the route so
 * the index has exactly one source and cannot drift from the nav.
 */

/** The authored SideNav groups. Components and Charts are generated, so they are not members. */
export type StaticNavGroup = "overview" | "handbook" | "patterns" | "blocks";

export type StaticPage = {
  /** Site-relative route. The app directory layout is derived from this. */
  href: string;
  /** SideNav label. */
  label: string;
  /** One-line description, for `llms.txt` and the page's own metadata. */
  description: string;
  group: StaticNavGroup;
  /**
   * `wide` gives the page the whole width beside the side nav, without the on-this-page column,
   * for a page built around wide tables. `block` lays the page out wide for a block's live preview, which takes the
   * whole width, and keeps the prose around it to the prose measure. The shell reads both from the
   * active route, and `DocsPage` reads `block`.
   */
  layout?: "wide" | "block";
};

/** The docs overview. Reachable from the wordmark, indexed by `llms.txt`, not in a nav group. */
export const HOME_PAGE = {
  href: "/docs",
  label: "Fuse",
  description: "Overview of the Fuse docs site: what the library is and how the docs are generated.",
  /** The lede under the page's title, which its markdown twin prints too. */
  lede: "The Elmera Group design system: one themed React component library covering seven brands, two customer segments and two identities — twenty-four legal themes — without forking a component. Docs pages are thin authored shells; demo frames, API tables and the tokens-consumed lists are generated from library source at docs build.",
} as const;

/** Every authored Overview, Handbook and Blocks page, in nav order. */
export const STATIC_PAGES: readonly StaticPage[] = [
  {
    href: "/quick-start",
    label: "Quick start",
    description:
      "Install the library, mount the providers, and the expected app page scaffold — landmarks, skip link and lang.",
    group: "overview",
  },
  {
    href: "/accessibility",
    label: "Accessibility",
    description:
      "The WCAG 2.2 AA design target, the library/app responsibility split, and the accepted deviations.",
    group: "overview",
  },
  {
    href: "/releases",
    label: "Releases",
    description: "How the package is versioned and released, and what counts as a breaking change.",
    group: "overview",
  },
  {
    href: "/about",
    label: "About",
    description: "What Fuse is, who it is for, and the decisions that shape it.",
    group: "overview",
  },
  {
    href: "/design-resources",
    label: "Design resources",
    description:
      "The Figma library and its variables, the theme files, the theme studio and how a change in code reaches Figma.",
    group: "overview",
  },
  {
    href: "/handbook/theming",
    label: "Theming",
    description:
      "The three theme axes, identity, brand and segment, how the cascade resolves them, and when to reach for ThemeScope instead of the document provider.",
    group: "handbook",
  },
  {
    href: "/handbook/density",
    label: "Density",
    description:
      "Density is a document axis: each page picks dense or comfortable, and a Next app splits its root layouts by route group to give a dashboard and a promo page their own.",
    group: "handbook",
  },
  {
    href: "/handbook/theme-matrix",
    label: "Theme matrix",
    description: "All 24 legal identity × brand × segment permutations rendered side by side.",
    group: "handbook",
  },
  {
    href: "/handbook/tokens",
    label: "Tokens",
    description:
      "Every color, length and font-weight token with what it is for, and each density role's metrics and parts.",
    group: "handbook",
  },
  {
    href: "/handbook/palettes",
    label: "Palettes & contrast",
    description:
      "Each brand's palettes, which color roles point at them, and the WCAG contrast of every graded role pair.",
    group: "handbook",
    layout: "wide",
  },
  {
    href: "/handbook/brands-and-segments",
    label: "Brands & segments",
    description:
      "The seven brand codes, the two segments, the pinned brands, and the four permutations that are illegal.",
    group: "handbook",
  },
  {
    href: "/handbook/fonts",
    label: "Fonts",
    description:
      "How an app loads its fonts and sets --font-sans and --font-heading, per brand and in nested themes, and the fonts on the brand sites.",
    group: "handbook",
  },
  {
    href: "/handbook/icons",
    label: "Icons",
    description: "The icon system: per-icon exports, sizing, stroke weight and accessible naming.",
    group: "handbook",
  },
  {
    href: "/handbook/localization",
    label: "Localization",
    description:
      "The string-dictionary mechanism, the supported-locale union, override precedence, and a language-switcher recipe.",
    group: "handbook",
  },
  {
    href: "/handbook/llms-txt",
    label: "llms.txt",
    description:
      "The AI-docs surface: the generated llms.txt index and the markdown twin of each page that has one.",
    group: "handbook",
  },
  {
    href: "/patterns",
    label: "Patterns",
    description:
      "How Fuse components combine to solve problems every product meets, and which parts your app still owns.",
    group: "patterns",
  },
  {
    href: "/patterns/forms",
    label: "Forms",
    description: "Labelled fields, optional markers, when Form validates and where each error goes.",
    group: "patterns",
  },
  {
    href: "/patterns/feedback",
    label: "Feedback",
    description:
      "Choosing between a Toast, an Alert, an inline error and an AlertDialog, by what the person must do next.",
    group: "patterns",
  },
  {
    href: "/patterns/loading",
    label: "Loading",
    description: "Skeleton or Loader, pending buttons and keeping layout steady while data arrives.",
    group: "patterns",
  },
  {
    href: "/patterns/empty-and-error-states",
    label: "Empty and error states",
    description:
      "First use, no results, no access and loads that fail: what to say and which action to offer.",
    group: "patterns",
  },
  {
    href: "/patterns/destructive-actions",
    label: "Destructive actions",
    description: "Confirming, undoing and naming what will be lost, from ConfirmButton to AlertDialog.",
    group: "patterns",
  },
  {
    href: "/patterns/data-display",
    label: "Data display",
    description: "Tables, filters, pagination and what a table becomes on a phone.",
    group: "patterns",
  },
  {
    href: "/patterns/app-shell-and-navigation",
    label: "App shell and navigation",
    description: "Sidebar, top navigation, breadcrumbs and page titles that agree with each other.",
    group: "patterns",
  },
  {
    href: "/patterns/sign-in-and-signing",
    label: "Sign-in and signing",
    description: "BankID, Vipps and document signing: the steps, the waiting and the ways out.",
    group: "patterns",
  },
  {
    href: "/blocks/app-shell",
    label: "App shell",
    description:
      "A complete back office on Fuse: a sidebar, a command menu, a dashboard of charts, a filtered data table, invoices and settings.",
    group: "blocks",
    layout: "block",
  },
];

export function staticPagesIn(group: StaticNavGroup): readonly StaticPage[] {
  return STATIC_PAGES.filter((page) => page.group === group);
}

/**
 * Whether the page at a pathname lays out wide, so the shell drops the On this page column and
 * the prose measure for it: its manifest entry sets `layout`, to `wide` or `block`.
 *
 * @param pathname - The route on screen, such as `/handbook/palettes`.
 * @returns Whether the route is a wide manifest entry.
 */
export function isWidePage(pathname: string): boolean {
  return STATIC_PAGES.some((page) => page.href === pathname && page.layout !== undefined);
}

/** The static page at `href`; throws when the manifest has none, so a stale route fails the build. */
export function requireStaticPage(href: string): StaticPage {
  const page = STATIC_PAGES.find((candidate) => candidate.href === href);
  if (page === undefined) {
    throw new Error(`${href} is not in the docs page manifest (src/lib/pages.ts)`);
  }
  return page;
}

/** The route prefix every component docs page lives under. */
export const COMPONENTS_PREFIX = "/components/";

/**
 * The route of a component's docs page. It lives here rather than in `nav.ts`, which imports the
 * whole component-page manifest, so client modules can build the link without shipping it.
 */
export function componentHref(slug: string): string {
  return `${COMPONENTS_PREFIX}${slug}`;
}
