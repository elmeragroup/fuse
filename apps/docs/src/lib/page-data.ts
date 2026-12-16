/**
 * The library data and the tables an authored prose page prints. The page renders each list and
 * table as HTML through `src/components/page-data.tsx`, and the generation pass prints the same rows
 * as markdown in the page's markdown endpoint, so the page and its endpoint cannot list different
 * brands, themes, icons or locales.
 *
 * It reads `@elmeragroup/fuse/theme-catalog` rather than `/theme`, and the icon roster from
 * `/recipe-catalog` rather than `/icons`, because the generation pass runs in Node and cannot load
 * the client TSX that `/theme` re-exports or the icon components.
 */

import { PHOSPHOR_ICON_NAMES } from "@elmeragroup/fuse/recipe-catalog";
import type { SupportedLocale } from "@elmeragroup/fuse/theme";
import {
  BRAND_CODES,
  BRANDS,
  DENSE_HEADINGS,
  LEGAL_THEMES,
  themeSlug,
} from "@elmeragroup/fuse/theme-catalog";
import type { BrandCode, ThemeSegment, ThemeSlug } from "@elmeragroup/fuse/theme-catalog";

import type { DensityCatalogRole, ThemeCatalogTokenMap } from "./docs-model";

/** One row of the brands table. */
export type BrandRow = {
  /** The four-character brand code. */
  readonly code: BrandCode;
  /** The name a customer sees. */
  readonly displayName: string;
  /** The segments the brand spans, in the library's order. */
  readonly segments: readonly ThemeSegment[];
};

/**
 * The brands table on the brands and segments page, one row per brand code.
 *
 * @returns The rows in `BRAND_CODES` order.
 */
export function brandRows(): readonly BrandRow[] {
  return BRAND_CODES.map((code) => ({
    code,
    displayName: BRANDS[code].displayName,
    segments: BRANDS[code].segments,
  }));
}

/** One column of the brands table: its header, how its cells read, and the text of each cell. */
export type BrandColumn = {
  /** The column's header. */
  readonly header: string;
  /** What a cell holds: an identifier, plain text, or a list of identifiers. */
  readonly kind: "code" | "text" | "list";
  /** The cell's text for one row. */
  readonly cell: (row: BrandRow) => string;
};

/** The columns of the brands table, in the order the page and its markdown endpoint print them. */
export const BRAND_COLUMNS: readonly BrandColumn[] = [
  { header: "Code", kind: "code", cell: (row) => row.code },
  { header: "Display name", kind: "text", cell: (row) => row.displayName },
  { header: "Segments", kind: "list", cell: (row) => row.segments.join(", ") },
];

/**
 * The slug of every legal theme, as the brands and segments page lists them.
 *
 * @returns The slugs in `LEGAL_THEMES` order.
 */
export function legalThemeSlugs(): readonly ThemeSlug[] {
  return LEGAL_THEMES.map(themeSlug);
}

/** One brand's row of the theme matrix's markdown: the brand and the slug of each legal theme it has. */
export type BrandThemesRow = BrandRow & {
  /** The brand's legal themes, in `LEGAL_THEMES` order. */
  readonly themes: readonly ThemeSlug[];
};

/**
 * Every legal theme, grouped by brand, as the theme matrix page's markdown lists them.
 *
 * @returns One row per brand, in `BRAND_CODES` order.
 */
export function brandThemeRows(): readonly BrandThemesRow[] {
  return brandRows().map((row) => ({
    ...row,
    themes: LEGAL_THEMES.filter((theme) => theme.brand === row.code).map(themeSlug),
  }));
}

/**
 * A table a prose page prints from fixed rows. A cell is plain text. A span between backticks in it
 * is code, and `[text](/path)` is a link to a site page, as markdown reads them.
 */
export type ProseTable = {
  /** The column headers, in order. */
  readonly headers: readonly string[];
  /** Each row's cells, one per header. */
  readonly rows: readonly (readonly string[])[];
};

/** The language each supported locale writes, in the order the localization page lists them. */
const LOCALE_LANGUAGES = {
  "nb-NO": "Norwegian Bokmål",
  "sv-SE": "Swedish",
  "en-US": "English",
  "fi-FI": "Finnish",
} as const satisfies Record<SupportedLocale, string>;

/** The supported-locales table on the localization page: one row per `SupportedLocale` member. */
export const SUPPORTED_LOCALES_TABLE: ProseTable = {
  headers: ["Locale", "Language"],
  rows: Object.entries(LOCALE_LANGUAGES).map(([locale, language]) => [`\`${locale}\``, language]),
};

/** The fonts the brand sites drew on 2026-11-03, as the fonts page lists them. Fuse names none. */
export const BRAND_SITE_FONTS_TABLE: ProseTable = {
  headers: ["Brand", "Site", "Body", "Headings", "License"],
  rows: [
    [
      "Fjordkraft",
      "fjordkraft.no",
      "Roboto Flex",
      "Neo Sans Std",
      "Neo Sans is commercial (Monotype). Roboto Flex is OFL.",
    ],
    [
      "TrøndelagKraft",
      "trondelagkraft.no/strom/",
      "Museo Sans (body text, h4, h6, inputs)",
      "Mohr (h1 to h3, forms)",
      "Commercial. Museo Sans is by exljbris and Mohr by Latinotype. styleguide.fjordkraft.no serves both.",
    ],
    [
      "Gudbrandsdal Energi",
      "ge.no",
      "Hanken Grotesk",
      "Hanken Grotesk",
      "OFL. The site loads it with `next/font` and an Arial fallback sized to match.",
    ],
  ],
};

/** What the library owns and what the app owns, as the accessibility page splits them. */
export const RESPONSIBILITY_SPLIT_TABLE: ProseTable = {
  headers: ["The library owns", "Your app owns"],
  rows: [
    [
      "Widget semantics and roles",
      "Page structure: landmarks, heading order, skip links (see [Quick start](/quick-start))",
    ],
    ["Keyboard behavior and roving focus", "`lang` attributes"],
    ["Focus visibility", "Focus management across route changes"],
    ["Correct-language built-in strings", "Final contrast when composing tokens in non-default pairings"],
  ],
};

/** The name of one curated Phosphor icon that `@elmeragroup/fuse/icons` exports. */
export type CuratedIconName = (typeof PHOSPHOR_ICON_NAMES)[number];

/**
 * The curated Phosphor roster, as the icons page draws it.
 *
 * @returns The names in the order `@elmeragroup/fuse/icons` publishes them.
 */
export function curatedIconNames(): readonly CuratedIconName[] {
  return PHOSPHOR_ICON_NAMES;
}

/** One step of the type scale: its name, the markup that sets it and its dense and comfortable type. */
export type TypeStep = {
  readonly step: string;
  readonly setBy: string;
  /** Font size and line height in px at the 16px root, as `14/20`. */
  readonly dense: string;
  /** Font size and line height in px at the 16px root, as `16/24`. */
  readonly comfortable: string;
};

/** A rem length in px, at the 16px root. Throws on a value that is missing or not in rem. */
function remToPx(value: string | undefined, name: string): number {
  const rem = value?.endsWith("rem") === true ? Number.parseFloat(value) : Number.NaN;
  if (!Number.isFinite(rem))
    throw new Error(`The type scale cannot read ${name}: ${String(value)} is not a rem length.`);
  return rem * 16;
}

/** One theme's heading size and line height at a level, in px. */
function headingType(tokens: ThemeCatalogTokenMap, level: number): string {
  const size = `--heading-${String(level)}-size` as const;
  const leading = `--heading-${String(level)}-leading` as const;
  return `${String(remToPx(tokens[size], size))}/${String(remToPx(tokens[leading], leading))}`;
}

/**
 * The type scale's rows: the dense heading defaults, the comfortable theme roles and three body sizes
 * from the `body` density role's metrics. Throws when a theme sets a heading level apart from
 * the first theme, or when a role or metric is missing, so the table never prints a wrong value.
 */
export function typeScaleRows(
  themes: readonly { readonly slug: string; readonly tokens: ThemeCatalogTokenMap }[],
  density: readonly DensityCatalogRole[]
): readonly TypeStep[] {
  const [first] = themes;
  if (first === undefined) throw new Error("The type scale needs at least one theme.");
  const headings = DENSE_HEADINGS.map(({ level, size, leading }): TypeStep => {
    const type = headingType(first.tokens, level);
    for (const theme of themes) {
      const own = headingType(theme.tokens, level);
      if (own !== type) {
        throw new Error(
          `The type scale says every theme shares heading ${String(level)}, but ${theme.slug} sets ${own} and ${first.slug} ${type}.`
        );
      }
    }
    return {
      step: `Heading ${String(level)}`,
      setBy: level === 2 ? "<Heading>" : `<Heading level={${String(level)}}>`,
      dense: `${String(size)}/${String(leading)}`,
      comfortable: type,
    };
  });
  const metrics = density.find(({ role }) => role === "body")?.metrics ?? [];
  const metric = (name: string) => {
    const found = metrics.find((entry) => entry.name === name);
    if (found === undefined) throw new Error(`The type scale cannot find the body metric --${name}.`);
    return found;
  };
  const body = (step: string, setBy: string, prefix: string): TypeStep => {
    const text = metric(`${prefix}-text`);
    const leading = metric(`${prefix}-leading`);
    return {
      step,
      setBy,
      dense: `${String(text.dense)}/${String(leading.dense)}`,
      comfortable: `${String(text.comfortable)}/${String(leading.comfortable)}`,
    };
  };
  return [
    ...headings,
    body("Body large", '<Text size="lg">', "body-lg"),
    body("Body", "<Text>", "body"),
    body("Body small", '<Text size="sm">', "body-sm"),
  ];
}

/** The type scale table's column headers. */
export const TYPE_SCALE_HEADERS = ["Step", "Set by", "Dense", "Comfortable"] as const;
