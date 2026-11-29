/**
 * A block's files as markdown sections, for the block page's markdown twin. The page shows the
 * files in its preview's Code view, which a reader without a screen cannot open, so the twin prints
 * each one whole, under the path the Code view shows.
 */

import type { CatalogSection } from "@elmeragroup/docs-catalog";

import { BLOCK_FILES_SECTION_ID } from "../../src/app/(docs)/blocks/app-shell/block-files.ts";
import type { BlockSourceFile } from "../../src/app/(docs)/blocks/app-shell/block-files.ts";
import { catalogSection, fencedSource } from "./markdown.ts";

/** The fence language of each file extension a block holds. */
const FENCE_LANGUAGES: ReadonlyMap<string, string> = new Map([
  [".tsx", "tsx"],
  [".ts", "ts"],
]);

/** Joins names with commas and 'and', such as `Shell, Pages and Data`. */
function englishList(items: readonly string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1) ?? ""}`;
}

/** The fence language of a file, which fails for an extension the table does not name. */
function fenceLanguage(file: string): string {
  const extension = /\.[a-z]+$/u.exec(file)?.[0] ?? "";
  const language = FENCE_LANGUAGES.get(extension);
  if (language === undefined) throw new Error(`the block file ${file} has no fence language`);
  return language;
}

/**
 * A block's files as sections: one second-level section that names them, then one third-level
 * section per file, in the Code view's order, each with its repo path and its whole source, as a
 * demo's section prints them. Search skips the file sections. A file's section id is its name with each dot as a dash, such as `app-shell-tsx`.
 *
 * @param block - The page that shows the block, the folder its Code view names, and its files.
 * @returns The sections, the files' parent first.
 */
export function blockFileSections(block: {
  readonly href: string;
  readonly folder: string;
  readonly files: readonly BlockSourceFile[];
}): readonly CatalogSection[] {
  const folders = [...new Set(block.files.map((file) => file.folder))];
  return [
    catalogSection(BLOCK_FILES_SECTION_ID, 2, [
      "## Files",
      "",
      `The preview's Code view holds the block's ${String(block.files.length)} files, in the folders ${englishList(folders)}. Each section below holds one file's whole source, under the path the Code view shows. [Copy it into your app](${block.href}#copy-it) says where the files go.`,
    ]),
    // The source prints as the Code view shows it, so its lines skip `catalogSection`, which
    // collapses blank lines. Example source documents no component, so search leaves it out and a
    // query that names a part leads with the part's page.
    ...block.files.map((file) => ({
      id: file.file.replaceAll(".", "-"),
      depth: 3 as const,
      searched: false as const,
      markdown: [
        `### ${block.folder}/${file.file}`,
        "",
        `Source: \`${file.sourcePath}\``,
        "",
        ...fencedSource(file.sourceText, fenceLanguage(file.file)),
      ].join("\n"),
    })),
  ];
}
