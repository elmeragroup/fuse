import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import type { BlockFile } from "../../../../components/block-code";
import { demoSourceHref } from "../../../../lib/demo-source";
import { normalizeDemoSource } from "../../../../lib/docs-model";
import { docsRouteFile } from "../../../../lib/docs-route-files";
import type { DocsRouteFile } from "../../../../lib/docs-route-files";
import type { ProseTable } from "../../../../lib/page-data";

/**
 * The app shell block's files, in its Code view's order: the shell, then the pages, then the data.
 * {@link readBlockFiles} fails on a file in the block's `demos/` directory that this list does not
 * name, so a new file cannot be left out of the Code view and the markdown twin.
 */
export const BLOCK_FILES = [
  { file: "app-shell.tsx", folder: "Shell" },
  { file: "app-sidebar.tsx", folder: "Shell" },
  { file: "app-header.tsx", folder: "Shell" },
  { file: "command-menu.tsx", folder: "Shell" },
  { file: "user-menu.tsx", folder: "Shell" },
  { file: "page-header.tsx", folder: "Pages" },
  { file: "overview-page.tsx", folder: "Pages" },
  { file: "kpi-card.tsx", folder: "Pages" },
  { file: "metering-points-page.tsx", folder: "Pages" },
  { file: "invoices-page.tsx", folder: "Pages" },
  { file: "settings-page.tsx", folder: "Pages" },
  { file: "app-config.ts", folder: "Data" },
  { file: "power-data.ts", folder: "Data" },
] as const;

/** The folder the Code view names each file under, as `app-shell/app-sidebar.tsx`. */
export const BLOCK_FOLDER = "app-shell";

/** The id of the block's preview, where the markdown twin's section of the block's files opens. */
export const BLOCK_FILES_SECTION_ID = "files";

/** One file of the block as the Code view and the markdown twin read it. */
export type BlockSourceFile = BlockFile & {
  /** The file's path from the repo root. */
  readonly sourcePath: string;
};

/** One file a block lists, in its Code view's order. */
export type BlockListing = Pick<BlockFile, "file" | "folder">;

/** A block page's `demos/` directory and the files its Code view lists from it. */
export type BlockDirectory = {
  /** The block page's slug under `blocks/`, which names the route that serves each file's markup. */
  readonly slug: string;
  /** The block's `demos/` directory. */
  readonly demos: DocsRouteFile;
  /** Every `.ts` and `.tsx` file of the directory, in the Code view's order. */
  readonly files: readonly BlockListing[];
};

/** The app shell block's directory and its files. */
export const APP_SHELL_BLOCK: BlockDirectory = {
  slug: "app-shell",
  demos: docsRouteFile("blocks", "app-shell", "demos"),
  files: BLOCK_FILES,
};

/**
 * Reads every file of a block from its `demos/` directory, in its listed order. The page's Code
 * view and its markdown twin both read the files here, so the twin prints the source the Code view
 * shows. It runs while the page prerenders and while the docs generate, so a throw fails both.
 *
 * @param block - The block's directory and its listed files.
 * @returns Each file with its folder, its source and where it lives.
 * @throws When the directory holds a `.ts` or `.tsx` file the list does not name, or the list names
 * a file the directory does not hold.
 */
export function readBlockFiles(block: BlockDirectory): readonly BlockSourceFile[] {
  const listed = new Set(block.files.map(({ file }) => file));
  const unlisted = readdirSync(block.demos.absolute)
    .filter((file) => /\.tsx?$/u.test(file) && !listed.has(file))
    .toSorted();
  if (unlisted.length > 0) {
    throw new Error(
      `${block.demos.repoPath} holds ${unlisted.join(", ")}, which the block's file list does not name. ` +
        "List each file where the Code view shows it."
    );
  }
  return block.files.map(({ file, folder }) => {
    const sourcePath = `${block.demos.repoPath}/${file}`;
    let raw: string;
    try {
      raw = readFileSync(path.join(block.demos.absolute, file), "utf8");
    } catch (cause) {
      throw new Error(`The block lists ${file}, but ${sourcePath} does not exist.`, { cause });
    }
    return {
      file,
      folder,
      sourceText: normalizeDemoSource(raw),
      sourceHref: demoSourceHref({ section: "blocks", slug: block.slug, file }),
      sourcePath,
    };
  });
}

/** One route of the block, as the page lists it for an app that owns the whole site. */
export type BlockRoute = {
  /** The route, `/` for the home page. */
  readonly route: string;
  /** The page's label in the sidebar. */
  readonly label: string;
  /** The page file that serves the route, from the app's root. */
  readonly pageFile: string;
  /** The component the page file renders. */
  readonly component: string;
  /** The block file that exports the component. */
  readonly file: string;
};

/** The folder the page tells the reader to copy the block into, beside the app's layout. */
const BLOCK_COPY_FOLDER = "_block";

/**
 * The routes table the page prints under "Copy it into your app": each route, its page, the page
 * file that serves it, and the import that file opens with. A page file sits as deep below the
 * layout as its route, so the home page imports from `./_block` and the rest from `../_block`.
 *
 * @param routes - The block's routes, as the generation pass reads them into `src/generated/app-shell-routes.ts`.
 * @returns The table, with each path and import as code.
 */
export function blockRouteTable(routes: readonly BlockRoute[]): ProseTable {
  return {
    headers: ["Route", "Page", "Page file", "Import"],
    rows: routes.map(({ route, label, pageFile, component, file }) => {
      const depth = route.split("/").filter(Boolean).length;
      const up = depth === 0 ? "./" : "../".repeat(depth);
      const module = file.replace(/\.tsx$/u, "");
      return [
        `\`${route}\``,
        label,
        `\`${pageFile}\``,
        `\`import { ${component} } from "${up}${BLOCK_COPY_FOLDER}/${module}";\``,
      ];
    }),
  };
}
