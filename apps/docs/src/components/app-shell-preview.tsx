import type { ReactElement } from "react";

import {
  APP_SHELL_BLOCK,
  BLOCK_FILES_SECTION_ID,
  BLOCK_FOLDER,
  readBlockFiles,
} from "../app/(docs)/blocks/app-shell/block-files";
import { APP_BASE } from "../app/(docs)/blocks/app-shell/demos/app-config";
import { BlockPreview } from "./block-preview";

// A module of its own, because the preview is client code that only the app shell page loads.

/**
 * The app shell block's live preview and its Code view, which holds every file of the block. The
 * markdown twin prints the files in its place, one section each.
 */
export function AppShellPreview(): ReactElement {
  return (
    <BlockPreview
      id={BLOCK_FILES_SECTION_ID}
      title="App shell"
      src={APP_BASE}
      folder={BLOCK_FOLDER}
      files={readBlockFiles(APP_SHELL_BLOCK)}
    />
  );
}
