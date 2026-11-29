/**
 * The markdown of each library-data element a prose page renders (`src/components/page-data.tsx`),
 * keyed by the element's name. The page and this module read the same rows from
 * `src/lib/page-data.ts`, so a page's markdown endpoint lists what the page lists.
 */

import type { CatalogSection } from "@elmeragroup/docs-catalog";

import {
  APP_SHELL_BLOCK,
  BLOCK_FOLDER,
  readBlockFiles,
} from "../../src/app/(docs)/blocks/app-shell/block-files.ts";
import { INSTALL_COMMAND } from "../../src/lib/docs-model.ts";
import type { BrandRow } from "../../src/lib/page-data.ts";
import {
  BRAND_COLUMNS,
  BRAND_SITE_FONTS_TABLE,
  brandRows,
  curatedIconNames,
  legalThemeSlugs,
  RESPONSIBILITY_SPLIT_TABLE,
  SUPPORTED_LOCALES_TABLE,
} from "../../src/lib/page-data.ts";
import { blockFileSections } from "./block-markdown.ts";
import { markdownTable } from "./markdown.ts";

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
 * The sections that stand in for each section element, by element name. The app shell's preview
 * prints the block's files, one section each, because together they are larger than a section
 * may hold.
 */
export const PAGE_DATA_SECTIONS: ReadonlyMap<string, () => readonly CatalogSection[]> = new Map([
  [
    "AppShellPreview",
    () =>
      blockFileSections({
        href: "/blocks/app-shell",
        folder: BLOCK_FOLDER,
        files: readBlockFiles(APP_SHELL_BLOCK),
      }),
  ],
]);
