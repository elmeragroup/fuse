import type { BlockFile } from "../../../../components/block-code";
import { demoSourceHref, readDemoSource } from "../../../../lib/demo-source";
import { docsRouteFile } from "../../../../lib/docs-route-files";

/**
 * The app shell block's files, in its Code view's order: the shell, then the pages, then the data.
 * The docs tests check this list against the block's `demos/` directory, so a new file cannot be
 * left out of the Code view.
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

/**
 * Reads every file of the block from its `demos/` directory, in `BLOCK_FILES` order. The page's
 * Code view and its markdown twin both read the files here, so the twin prints the source the
 * Code view shows.
 *
 * @returns Each file with its folder, its source and where it lives.
 */
export function readBlockFiles(): readonly BlockSourceFile[] {
  return BLOCK_FILES.map(({ file, folder }) => {
    const location = { section: "blocks", slug: "app-shell", file } as const;
    return {
      file,
      folder,
      sourceText: readDemoSource(location).source,
      sourceHref: demoSourceHref(location),
      sourcePath: docsRouteFile(location.section, location.slug, "demos", file).repoPath,
    };
  });
}
