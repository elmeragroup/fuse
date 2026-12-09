// Fuse's Attachment for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Attachment, AttachmentGroup } from "@elmeragroup/fuse-effect/attachment";
import { Paperclip, Trash } from "@elmeragroup/fuse-effect/icons";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const AttachmentFixtureProps = Schema.Struct({
  state: Schema.Literals(["idle", "uploading", "processing", "error", "done"]),
  orientation: Schema.Literals(["horizontal", "vertical"]),
});

/** The attachment fixture's props. */
export type AttachmentFixtureOptions = typeof AttachmentFixtureProps.Type;

/** A settled row. */
export const ATTACHMENT_DEFAULTS: AttachmentFixtureOptions = { state: "done", orientation: "horizontal" };

/** The files both renderers draw in the group. */
export const ATTACHMENT_FILES = [
  { name: "floor-plan.pdf", detail: "2.4 MB" },
  { name: "inspection-report.pdf", detail: "880 kB" },
] as const;

/**
 * A group named "Files" of two attachments, each with a preview trigger and a remove action, in a
 * box of whole-pixel height, set inline so the standalone sheet keeps it too: looks stacks its two
 * columns, so a fractional height would start the second on a half pixel.
 */
const AttachmentFixture = Html.component({
  name: "AttachmentFixture",
  props: AttachmentFixtureProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .class("w-[30rem]")
      .attr("style", "height: 14rem")
      .children(
        AttachmentGroup(h, {
          "aria-label": "Files",
          view: (group) =>
            ATTACHMENT_FILES.map((file) =>
              Attachment(h, {
                state: h.props.state,
                orientation: h.props.orientation,
                view: (attachment) =>
                  group
                    .item(attachment.root(h.div))
                    .key(file.name)
                    .children(
                      attachment.media(h.div).children(Paperclip(h)),
                      attachment
                        .content(h.div)
                        .children(
                          attachment.title(h.span).children(file.name),
                          attachment.description(h.span).children(file.detail)
                        ),
                      attachment.trigger(h.button.attr("aria-label", `Preview ${file.name}`)),
                      attachment
                        .actions(h.div)
                        .children(attachment.action({ label: `Remove ${file.name}` }).children(Trash(h)))
                    ),
              })
            ),
        })
      ),
});

/**
 * Mounts a Fuse attachment group.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the group before the test ends.
 */
export const mountAttachment = (options: AttachmentFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(AttachmentFixture, options, container, { key }), parent);
