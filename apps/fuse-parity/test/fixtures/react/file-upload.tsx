import type { ReactElement } from "react";

import { FileTrigger } from "@elmeragroup/fuse/file-trigger";
import { FileUpload } from "@elmeragroup/fuse/file-upload";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { FilePickerFixtureOptions } from "../effect/file-upload";
import { renderIn } from "../render-in";

// React Fuse drawing the FileUpload and FileTrigger of `../effect/file-upload.ts`.

function FileUploadOracle({ disabled, posting }: FilePickerFixtureOptions): ReactElement {
  const post = posting === true ? { name: "attachments", files: [], required: true } : {};
  return (
    <FileUpload.Root accept="image/*" multiple disabled={disabled} {...post}>
      <FileUpload.Dropzone>
        <FileUpload.Trigger>Choose file</FileUpload.Trigger>
        <FileUpload.Description>Images only</FileUpload.Description>
      </FileUpload.Dropzone>
    </FileUpload.Root>
  );
}

/**
 * Renders React Fuse's FileUpload, as `mountFileUpload` draws Fuse's for Effect UI.
 *
 * @param options - The Effect UI fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderFileUploadOracle = (options: FilePickerFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<FileUploadOracle {...options} />, theme);

/**
 * Renders React Fuse's FileTrigger in a `<div>`, as `mountFileTrigger` draws Fuse's for Effect UI.
 *
 * @param options - The Effect UI fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderFileTriggerOracle = (options: FilePickerFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div>
      <FileTrigger
        variant="outline"
        disabled={options.disabled}
        capture={options.capture === true ? "environment" : undefined}>
        Attach files
      </FileTrigger>
    </div>,
    theme
  );
