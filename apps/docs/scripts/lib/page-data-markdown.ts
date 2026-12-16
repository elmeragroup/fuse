/**
 * The markdown of each library-data element a prose page renders, from `src/components/page-data.tsx`
 * or a client component's own module, keyed by the element's name. The page and this module read the
 * same rows, from `src/lib/page-data.ts` or from the catalogs generation builds, so a page's markdown
 * endpoint lists what the page lists.
 */

import type { CatalogSection } from "@elmeragroup/docs-catalog";
import { THEME_AXES } from "@elmeragroup/fuse/theme-catalog";

import {
  APP_SHELL_BLOCK,
  BLOCK_FOLDER,
  blockRouteTable,
  readBlockFiles,
} from "../../src/app/(docs)/blocks/app-shell/block-files.ts";
import type { BlockRoute } from "../../src/app/(docs)/blocks/app-shell/block-files.ts";
import { DATA_ENDPOINTS } from "../../src/lib/data-endpoints.ts";
import { INSTALL_COMMAND } from "../../src/lib/docs-model.ts";
import type { DensityCatalogRole, TokenRef } from "../../src/lib/docs-model.ts";
import type { PatternOutline } from "../../src/lib/guidance.ts";
import type { BrandRow } from "../../src/lib/page-data.ts";
import {
  BRAND_COLUMNS,
  BRAND_SITE_FONTS_TABLE,
  brandRows,
  brandThemeRows,
  curatedIconNames,
  legalThemeSlugs,
  RESPONSIBILITY_SPLIT_TABLE,
  SUPPORTED_LOCALES_TABLE,
  TYPE_SCALE_HEADERS,
} from "../../src/lib/page-data.ts";
import type { BrandThemesRow, TypeStep } from "../../src/lib/page-data.ts";
import type {
  BrandColumn,
  PairCell,
  PaletteAxes,
  PaletteCatalog,
  RampCell,
  RoleCell,
} from "../../src/lib/palettes.ts";
import {
  belowAaCount,
  brandColumns,
  CONTRAST_GRADE_LABELS,
  formatRatio,
  PAIR_GROUPS,
  identityRolesId,
  PALETTE_SCHEMES,
  pairRows,
  pinnedCellLabel,
  rampRows,
  roleRows,
} from "../../src/lib/palettes.ts";
import { COLOR_SCHEME_LABELS, DEFAULT_THEME, IDENTITY_LABELS, SEGMENT_LABELS } from "../../src/lib/theme.ts";
import { blockFileSections } from "./block-markdown.ts";
import { markdownTable } from "./markdown.ts";
import type { SectionPrint } from "./prose-page.ts";

/**
 * The brands table as markdown, one row per brand, in `BRAND_COLUMNS`. A code cell prints as code.
 *
 * @param rows - The brand rows, in the order the table lists them.
 * @returns The table, without a closing newline.
 */
export function brandTableMarkdown(rows: readonly BrandRow[]): string {
  return markdownTable(
    BRAND_COLUMNS.map((column) => column.header),
    rows.map((row) =>
      BRAND_COLUMNS.map((column) => (column.kind === "code" ? `\`${column.cell(row)}\`` : column.cell(row)))
    )
  );
}

/**
 * The markdown that stands in for each library-data element, by element name. An element that
 * renders inline, such as the theme count, prints inline text, and a block element prints a block.
 * A fixed table's cells are markdown already, so a span between backticks in one stays code.
 */
export const PAGE_DATA_MARKDOWN: ReadonlyMap<string, () => string> = new Map([
  ["BrandTable", () => brandTableMarkdown(brandRows())],
  ["LegalThemeCount", () => String(legalThemeSlugs().length)],
  [
    "ThemeSlugList",
    () =>
      legalThemeSlugs()
        .map((slug) => `- \`${slug}\``)
        .join("\n"),
  ],
  ["InstallCommand", () => ["```sh", INSTALL_COMMAND, "```"].join("\n")],
  ["LocaleTable", () => markdownTable(SUPPORTED_LOCALES_TABLE.headers, SUPPORTED_LOCALES_TABLE.rows)],
  [
    "ResponsibilitySplitTable",
    () => markdownTable(RESPONSIBILITY_SPLIT_TABLE.headers, RESPONSIBILITY_SPLIT_TABLE.rows),
  ],
  [
    "DataEndpointTable",
    () =>
      markdownTable(
        ["Endpoint", "Contents"],
        DATA_ENDPOINTS.map(({ href, description }) => [code(href), escapeProse(description)])
      ),
  ],
  ["BrandSiteFontTable", () => markdownTable(BRAND_SITE_FONTS_TABLE.headers, BRAND_SITE_FONTS_TABLE.rows)],
  [
    "IconRoster",
    () =>
      curatedIconNames()
        .map((name) => `- \`${name}\``)
        .join("\n"),
  ],
]);

/**
 * What each section element prints, by element name. The app shell's preview opens the block's
 * files where it stands, one section each, because together they are larger than a section may hold.
 */
export const PAGE_DATA_SECTIONS: ReadonlyMap<string, () => SectionPrint> = new Map([
  [
    "AppShellPreview",
    () => ({
      _tag: "Opens",
      sections: blockFileSections({
        href: "/blocks/app-shell",
        folder: BLOCK_FOLDER,
        files: readBlockFiles(APP_SHELL_BLOCK),
      }),
    }),
  ],
]);

/** The data the generation pass builds from the resolved theme catalog and the block sources, which the elements below print. */
export type CatalogPageData = {
  /** The tokens page's colour token list, as `src/generated/token-reference.ts` holds it. */
  readonly colorTokens: readonly TokenRef[];
  /** The tokens page's roles that hold a length or a font weight, as `src/generated/token-reference.ts` holds them. */
  readonly otherRoles: readonly TokenRef[];
  /** The tokens page's density roles, as `src/generated/density-catalog.ts` holds them. */
  readonly density: readonly DensityCatalogRole[];
  /** The typography page's type scale, from the theme catalog's heading roles and the body density role. */
  readonly typeScale: readonly TypeStep[];
  /** The palettes page's catalog, as `src/generated/palette-catalog.ts` holds it. */
  readonly palettes: PaletteCatalog;
  /** The app shell page's routes, as `src/generated/app-shell-routes.ts` holds them. */
  readonly appShellRoutes: readonly BlockRoute[];
  /**
   * The pattern pages in nav order, from their frontmatter, as `src/generated/guidance-outlines.ts`
   * holds them, for the Patterns index.
   */
  readonly patterns: readonly Pick<PatternOutline, "href" | "title" | "description">[];
};

/** Prose text with each character markdown would read as markup escaped, so it prints as written. */
function escapeProse(text: string): string {
  return text.replace(/[\\`*_<[\]]/gu, (character) => `\\${character}`);
}

/** A name or a value as inline code. */
function code(text: string): string {
  return `\`${text}\``;
}

/** How the colour token table marks a token whose color changes with the theme. */
const PER_THEME = "Per theme";

/**
 * The colour token table: each token's name, what it is for, and its color where every theme and
 * scheme agree on one. A per-theme value is left to the palettes page, which a sentence names.
 *
 * @param tokens - The colour tokens, in the order the page lists them.
 * @returns The table and the sentence after it, without a closing newline.
 */
export function colorTokenTableMarkdown(tokens: readonly TokenRef[]): string {
  return [
    markdownTable(
      ["Token", "What it is for", "Value"],
      tokens.map((token) => [
        code(token.name),
        escapeProse(token.description ?? ""),
        token.constantValue === undefined ? PER_THEME : code(token.constantValue),
      ])
    ),
    "",
    `${PER_THEME} marks a token whose color changes with the theme. [Palettes & contrast](/foundations/palettes) lists the palette steps of every brand and segment, and the color of each role in every theme.`,
  ].join("\n");
}

/**
 * The table of the roles that are not colors: each role's name and what it is for.
 *
 * @param tokens - The roles, in the order the page lists them.
 * @returns The table, without a closing newline.
 */
export function otherRoleTableMarkdown(tokens: readonly TokenRef[]): string {
  return markdownTable(
    ["Token", "What it is for"],
    tokens.map((token) => [code(token.name), escapeProse(token.description ?? "")])
  );
}

/**
 * The density metrics table: each metric under the role that reads it, in px per density.
 *
 * @param roles - The density roles, in the order the page lists them.
 * @returns The table, without a closing newline.
 */
export function densityMetricTableMarkdown(roles: readonly DensityCatalogRole[]): string {
  return markdownTable(
    ["Role", "Metric", "Dense", "Comfortable"],
    roles.flatMap(({ role, metrics }) =>
      metrics.map((metric) => [
        role,
        code(`--${metric.name}`),
        `${String(metric.dense)}px`,
        `${String(metric.comfortable)}px`,
      ])
    )
  );
}

/**
 * The density parts table: each role with the parts that declare it.
 *
 * @param roles - The density roles, in the order the page lists them.
 * @returns The table, without a closing newline.
 */
export function densityPartTableMarkdown(roles: readonly DensityCatalogRole[]): string {
  return markdownTable(
    ["Role", "Parts"],
    roles.map(({ role, parts }) => [role, parts.map(code).join(", ")])
  );
}

/**
 * The theme matrix as text: how many cells it draws, what the scheme switch does, and every legal
 * theme by brand, so a brand's themes are found on its row.
 *
 * @param rows - Each brand with its legal themes, in the order the matrix draws them.
 * @returns The sentence and the table, without a closing newline.
 */
export function themeMatrixMarkdown(rows: readonly BrandThemesRow[]): string {
  const count = rows.reduce((total, row) => total + row.themes.length, 0);
  const schemes = Object.values(COLOR_SCHEME_LABELS);
  return [
    `The grid draws ${String(count)} cells, one per legal theme, each with two Buttons, three Badges and an Overlay button that opens a Dialog. A switch above it sets the color scheme of every cell: ${listOf(schemes, "or")}. The legal themes by brand:`,
    "",
    markdownTable(
      ["Brand", "Code", "Segments", "Themes"],
      rows.map((row) => [
        row.displayName,
        code(row.code),
        row.segments.join(", "),
        row.themes.map(code).join(", "),
      ])
    ),
  ].join("\n");
}

/** Words joined as a sentence lists them, such as `Light, Dark or System`. */
function listOf(words: readonly string[], conjunction: "and" | "or"): string {
  const last = words.at(-1);
  return words.length < 2 || last === undefined
    ? words.join("")
    : `${words.slice(0, -1).join(", ")} ${conjunction} ${last}`;
}

/** The header row of a brand table: the row names' column, then one column per brand. */
function brandHeader(head: string, columns: readonly BrandColumn[]): readonly string[] {
  return [head, ...columns.map((column) => column.brand.name)];
}

/** A ramp step's cell: its color, whether it holds the seed, and the step it points at. */
function rampCell(cell: RampCell): string {
  if (cell._tag === "pinned") return pinnedCellLabel(cell);
  const seed = cell.seed ? " seed" : "";
  const alias = cell.alias === null ? "" : ` → ${code(cell.alias)}`;
  return `${code(cell.hex)}${seed}${alias}`;
}

/** A role's cell: its color, and the token it points at or the ramp step it equals. */
function roleCell(cell: RoleCell): string {
  if (cell._tag === "pinned") return pinnedCellLabel(cell);
  switch (cell.link._tag) {
    case "alias":
      return `${code(cell.hex)} → ${code(cell.link.token)}`;
    case "equals":
      return `${code(cell.hex)} = ${code(cell.link.token)}`;
    case "none":
      return code(cell.hex);
  }
}

/** A pair's cell: its truncated ratio and its grade. */
function pairCell(cell: PairCell): string {
  return cell._tag === "pinned"
    ? pinnedCellLabel(cell)
    : `${formatRatio(cell.ratio)} ${CONTRAST_GRADE_LABELS[cell.grade]}`;
}

/** The identities the identity switch picks between, in `THEME_AXES` order. */
const IDENTITIES = THEME_AXES.flatMap((axis) => (axis.name === "identity" ? axis.values : []));

/** The segments the segment switch picks between, in `THEME_AXES` order. */
const SEGMENTS = THEME_AXES.flatMap((axis) => (axis.name === "segment" ? axis.values : []));

/** A brand column that shows one of the brand's themes. */
type ThemeColumn = Extract<BrandColumn, { readonly _tag: "theme" }>;

/** The theme coordinates the palettes markdown names, such as `Neutral identity, Private segment and Light scheme`. */
function axesLabel({ identity, segment, scheme }: PaletteAxes): string {
  return `${IDENTITY_LABELS[identity]} identity, ${SEGMENT_LABELS[segment]} segment and ${COLOR_SCHEME_LABELS[scheme]} scheme`;
}

/** Every legal theme of one identity in one scheme, as brand columns, in `BRAND_CODES` then segment order. */
function identityColumns(
  catalog: PaletteCatalog,
  identity: PaletteAxes["identity"],
  scheme: PaletteAxes["scheme"]
): readonly ThemeColumn[] {
  return catalog.brands.flatMap((brand) =>
    brand.themes
      .filter((theme) => theme.identity === identity)
      .map((theme): ThemeColumn => ({ _tag: "theme", brand, theme, palette: theme.schemes[scheme] }))
  );
}

/** A theme's brand and segment, as the per-theme role tables name it, such as `fkas-private`. */
function brandSegment(column: ThemeColumn): string {
  return `${column.brand.code}-${column.theme.segment}`;
}

/**
 * One role's colors across a set of themes: each color with the themes that paint it, in theme
 * order. A color that more than half the themes paint closes the cell as every other theme's, and
 * a role every theme paints alike prints its color once.
 */
function colorsByTheme(cells: readonly RoleCell[], names: readonly string[]): string {
  const groups = new Map<string, string[]>();
  cells.forEach((cell, index) => {
    const name = names[index];
    if (cell._tag !== "value" || name === undefined) return;
    groups.set(cell.hex, [...(groups.get(cell.hex) ?? []), name]);
  });
  const entries = [...groups];
  const [only, ...others] = entries;
  if (only !== undefined && others.length === 0) return `${code(only[0])} in every theme`;
  const majority = entries.find(([, themes]) => themes.length * 2 > names.length);
  return [
    ...entries
      .filter((entry) => entry !== majority)
      .map(([hex, themes]) => `${code(hex)} ${themes.map(code).join(" ")}`),
    ...(majority === undefined ? [] : [`${code(majority[0])} every other theme`]),
  ].join("; ");
}

/**
 * The section that lists each role's color in every theme of one identity, in both schemes.
 *
 * @param catalog - The palette catalog the inspector reads.
 * @param identity - The identity whose themes the section lists.
 * @returns The section, one level below the Roles section.
 */
export function identityRolesSection(
  catalog: PaletteCatalog,
  identity: PaletteAxes["identity"]
): CatalogSection {
  const label = IDENTITY_LABELS[identity];
  const brands = catalog.brands.map((brand) => `${code(brand.code)} ${brand.name}`);
  const lines = [
    `### Roles in every ${label} theme`,
    "",
    `Each role's color in every ${label} theme, light and dark. A theme is named by its brand code and segment: \`fkas-private\` is the theme \`${identity}-fkas-private\`. The brand codes are ${listOf(brands, "and")}. A cell lists each color and the themes that paint it. A color more than half the themes share comes last, as every other theme's.`,
  ];
  for (const scheme of PALETTE_SCHEMES) {
    const columns = identityColumns(catalog, identity, scheme);
    const names = columns.map(brandSegment);
    lines.push(
      "",
      `${label} identity, ${COLOR_SCHEME_LABELS[scheme]} scheme:`,
      "",
      markdownTable(
        ["Role", "Color, by theme"],
        roleRows(catalog, columns).map((row) => [code(row.name), colorsByTheme(row.cells, names)])
      )
    );
  }
  return { id: identityRolesId(identity), depth: 3, markdown: lines.join("\n") };
}

/**
 * The pairs below AA in every legal theme and scheme, one line each, with `none` for a theme that
 * has none.
 *
 * @param catalog - The palette catalog the inspector reads.
 * @returns The sentence and the list, without a closing newline.
 */
export function belowAaListMarkdown(catalog: PaletteCatalog): string {
  const lines = PALETTE_SCHEMES.flatMap((scheme) =>
    IDENTITIES.flatMap((identity) =>
      identityColumns(catalog, identity, scheme).map((column) => {
        const failing = pairRows(catalog, [column]).flatMap(({ pair, cells }) =>
          cells.flatMap((cell) =>
            cell._tag === "value" && cell.grade === "below-aa"
              ? [`${code(pair.foreground)} on ${code(pair.background)} ${formatRatio(cell.ratio)}`]
              : []
          )
        );
        const slug = `${identity}-${brandSegment(column)}`;
        return `- ${column.brand.name}, ${code(slug)}, ${COLOR_SCHEME_LABELS[scheme]}: ${failing.length === 0 ? "none" : failing.join(", ")}`;
      })
    )
  );
  return ["The pairs below AA in every theme, by color scheme, identity and brand:", "", ...lines].join("\n");
}

/**
 * The palette inspector as text, each table under the heading it belongs to. The brand palettes
 * follow the brand and segment alone, so they print once per segment under Brand palettes. Under
 * Roles, a snapshot of one theme's roles prints with where each role points, and a section per
 * identity gives each role's color in every theme. Under Contrast, the same theme's pair tables
 * print, then the pairs below AA in every theme. The inspector itself opens on the header picker's
 * identity and segment and the page's scheme, so the snapshot names its theme.
 *
 * @param catalog - The palette catalog the inspector reads.
 * @param snapshot - The identity, segment and scheme of the snapshot.
 * @returns The sentence in the inspector's place and the tables under each heading.
 */
export function paletteInspectorPrint(catalog: PaletteCatalog, snapshot: PaletteAxes): SectionPrint {
  const theme = axesLabel(snapshot);
  const identityLinks = IDENTITIES.map(
    (identity) =>
      `[Roles in every ${IDENTITY_LABELS[identity]} theme](/foundations/palettes#${identityRolesId(identity)})`
  );
  const ramps = SEGMENTS.flatMap((segment) => {
    const columns = brandColumns(catalog, { ...snapshot, segment });
    return [
      "",
      `Brand palettes, ${SEGMENT_LABELS[segment]} segment:`,
      "",
      markdownTable(
        brandHeader("Step", columns),
        rampRows(catalog, columns).map((row) => [code(row.token), ...row.cells.map(rampCell)])
      ),
    ];
  });
  const columns = brandColumns(catalog, snapshot);
  const roles = [
    `For a role's color in another theme, read ${listOf(identityLinks, "or")}, which give every theme in both color schemes.`,
    "",
    `A snapshot of the roles in the ${theme}, with the token each role points at:`,
    "",
    markdownTable(
      brandHeader("Role", columns),
      roleRows(catalog, columns).map((row) => [code(row.name), ...row.cells.map(roleCell)])
    ),
  ];
  const pairs = pairRows(catalog, columns);
  const contrast = PAIR_GROUPS.flatMap((group) => {
    const rows = pairs.filter((row) => row.pair.kind === group.kind);
    return rows.length === 0
      ? []
      : [
          `Contrast, ${group.label.toLowerCase()}, ${theme}. ${group.note}`,
          "",
          markdownTable(
            brandHeader("Pair", columns),
            rows.map(({ pair, cells }) => [
              `${code(pair.foreground)} on ${code(pair.background)}`,
              ...cells.map(pairCell),
            ])
          ),
          "",
        ];
  });
  const failing = pairs
    .flatMap((row) => row.cells)
    .filter((cell) => cell._tag === "value" && cell.grade === "below-aa").length;
  return {
    _tag: "Adds",
    inPlace: `The tables print under the headings below: each segment's brand palettes under Brand palettes, each role's color in every theme under Roles and in ${listOf(identityLinks, "and")}, and the contrast pairs under Contrast.`,
    sections: new Map([
      [
        "brand-palettes",
        {
          markdown: [
            "The brand palettes are the same in every identity and color scheme, so they print once per segment.",
            ...ramps,
          ].join("\n"),
          subsections: [],
        },
      ],
      [
        "roles",
        {
          markdown: roles.join("\n"),
          subsections: IDENTITIES.map((identity) => identityRolesSection(catalog, identity)),
        },
      ],
      [
        "contrast",
        {
          markdown: [
            ...contrast,
            `${belowAaCount(failing)} in the ${theme}.`,
            "",
            belowAaListMarkdown(catalog),
          ].join("\n"),
          subsections: [],
        },
      ],
    ]),
  };
}

/**
 * The markdown of each element that prints data the generation pass builds from the resolved theme
 * catalog, by element name. The pass hands it the same rows it writes into `src/generated/`, which
 * the elements render.
 *
 * @param data - The token list, density roles, palette catalog and app shell routes the pass built.
 * @returns The markdown of each element, by name.
 */
export function catalogPageDataMarkdown(data: CatalogPageData): ReadonlyMap<string, () => string> {
  return new Map([
    ["ColorTokenList", () => colorTokenTableMarkdown(data.colorTokens)],
    ["OtherRoleTable", () => otherRoleTableMarkdown(data.otherRoles)],
    ["DensityMetricTable", () => densityMetricTableMarkdown(data.density)],
    ["DensityPartTable", () => densityPartTableMarkdown(data.density)],
    [
      "TypeScaleTable",
      () =>
        markdownTable(
          [...TYPE_SCALE_HEADERS],
          data.typeScale.map(({ step, setBy, dense, comfortable }) => [step, code(setBy), dense, comfortable])
        ),
    ],
    ["ThemeMatrix", () => themeMatrixMarkdown(brandThemeRows())],
    [
      "PatternIndex",
      () =>
        data.patterns
          .map(
            ({ href, title, description }) =>
              `- [${escapeProse(title)}](${href}): ${escapeProse(description)}`
          )
          .join("\n"),
    ],
    [
      "AppShellRouteTable",
      () => {
        const table = blockRouteTable(data.appShellRoutes);
        return markdownTable(table.headers, table.rows);
      },
    ],
  ]);
}

/**
 * What each section element that prints data from the resolved theme catalog prints, by element
 * name.
 *
 * @param data - The palette catalog the pass built.
 * @returns What each element prints in its place and under later headings, by name.
 */
export function catalogSectionElements(data: CatalogPageData): ReadonlyMap<string, () => SectionPrint> {
  return new Map([
    [
      "PaletteInspector",
      () =>
        paletteInspectorPrint(data.palettes, {
          identity: DEFAULT_THEME.identity,
          segment: DEFAULT_THEME.segment,
          scheme: "light",
        }),
    ],
  ]);
}

/**
 * What a pattern page's `<ComponentsUsed />` prints: a Components used section linking each
 * component page the pattern's `covers` lists, in that order, under the component's title.
 *
 * @param covers - The component slugs the pattern's frontmatter lists.
 * @param titles - Each component page's title, by slug.
 * @returns The section the element opens where it stands.
 */
export function componentsUsedPrint(
  covers: readonly string[],
  titles: ReadonlyMap<string, string>
): SectionPrint {
  const links = covers.map((slug) => `- [${escapeProse(titles.get(slug) ?? slug)}](/components/${slug})`);
  return {
    _tag: "Opens",
    sections: [
      { id: "components-used", depth: 2, markdown: ["## Components used", "", ...links].join("\n") },
    ],
  };
}
