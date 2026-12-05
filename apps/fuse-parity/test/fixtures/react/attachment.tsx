import type { ReactElement } from "react";

import { Attachment } from "@elmeragroup/fuse/attachment";
import { Paperclip, Trash } from "@elmeragroup/fuse/icons";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { ATTACHMENT_FILES } from "../effect/attachment";
import type { AttachmentFixtureOptions } from "../effect/attachment";
import { renderIn } from "../render-in";

// React Fuse drawing the attachment group of `../effect/attachment.ts`.

function AttachmentOracle({ state, orientation }: AttachmentFixtureOptions): ReactElement {
  return (
    <div className="w-[30rem]" style={{ height: "14rem" }}>
      <Attachment.Group aria-label="Files">
        {ATTACHMENT_FILES.map((file) => (
          <Attachment.Root key={file.name} state={state} orientation={orientation}>
            <Attachment.Media>
              <Paperclip />
            </Attachment.Media>
            <Attachment.Content>
              <Attachment.Title>{file.name}</Attachment.Title>
              <Attachment.Description>{file.detail}</Attachment.Description>
            </Attachment.Content>
            <Attachment.Trigger aria-label={`Preview ${file.name}`} />
            <Attachment.Actions>
              <Attachment.Action aria-label={`Remove ${file.name}`}>
                <Trash />
              </Attachment.Action>
            </Attachment.Actions>
          </Attachment.Root>
        ))}
      </Attachment.Group>
    </div>
  );
}

/**
 * Renders React Fuse's Attachment group, as `mountAttachment` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderAttachmentOracle = (options: AttachmentFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<AttachmentOracle {...options} />, theme);
