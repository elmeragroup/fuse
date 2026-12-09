/**
 * The machine-readable endpoints the site serves beside its pages. The tokens handbook lists them
 * for people and `llms.txt` indexes them for agents, both from this one list, so an endpoint the
 * index names is one the handbook documents.
 */

export type DataEndpoint = {
  /** The endpoint's name in the index. */
  readonly label: string;
  /** The site-relative URL. */
  readonly href: string;
  /** What the response holds, stated so an agent can pick the endpoint without fetching it. */
  readonly description: string;
};

export const DATA_ENDPOINTS: readonly DataEndpoint[] = [
  {
    label: "Theme catalog",
    href: "/api/themes",
    description:
      "Every legal theme's light-scheme token values as CSS custom properties, with its root attributes and the density the docs site previews it at, as JSON.",
  },
  {
    label: "Figma theme files",
    href: "/api/themes/figma",
    description:
      "An index of one DTCG token file per theme, each served at /api/themes/figma/<slug> with the light scheme, for Figma's native variable import.",
  },
];
