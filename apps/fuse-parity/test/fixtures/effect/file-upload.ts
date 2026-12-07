// FileUpload and FileTrigger: Fuse's file pickers. Parity and looks mount these fixtures from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { FileTrigger } from "@elmeragroup/fuse-effect/file-trigger";
import { FileUpload } from "@elmeragroup/fuse-effect/file-upload";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const PickerProps = Schema.Struct({
  disabled: Schema.Boolean,
  posting: Schema.optional(Schema.Boolean),
  capture: Schema.optional(Schema.Boolean),
});

/**
 * The fixtures' props: whether the picker is disabled, whether the upload posts its files under a
 * name and requires one, which FileTrigger ignores, and whether the trigger captures from the back
 * camera, which FileUpload ignores.
 */
export type FilePickerFixtureOptions = typeof PickerProps.Type;

/**
 * A FileUpload for images: a dropzone holding the trigger and a description, and with `posting` the
 * input that posts no files yet under "attachments" and requires one.
 */
const UploadFixture = Html.component({
  name: "FileUploadFixture",
  props: PickerProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    FileUpload(h, {
      props: {
        accept: ["image/*"],
        multiple: true,
        disabled: h.props.disabled,
        name: h.props.posting === true ? "attachments" : undefined,
        files: h.props.posting === true ? [] : undefined,
        required: h.props.posting === true,
      },
      view: (upload) =>
        upload
          .root(h.div)
          .children(
            upload
              .dropzone(h.div)
              .children(
                upload.trigger(h.button).children("Choose file"),
                upload.description(h.p).children("Images only")
              ),
            h.props.posting === true ? upload.input(h.input) : null
          ),
    }),
});

/**
 * Mounts a Fuse FileUpload for images.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the upload before the test ends.
 */
export const mountFileUpload = (options: FilePickerFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(UploadFixture, options, container, { key }), parent);

/** An outline FileTrigger for files of any type, or with `capture` for the back camera, labeled "Attach files". */
const TriggerFixture = Html.component({
  name: "FileTriggerFixture",
  props: PickerProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      FileTrigger(h, {
        props: {
          disabled: h.props.disabled,
          capture: h.props.capture === true ? "environment" : undefined,
        },
        variant: "outline",
        view: ({ trigger }) => trigger(h.button).children("Attach files"),
      })
    ),
});

/**
 * Mounts a Fuse FileTrigger in a `<div>`.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the trigger before the test ends.
 */
export const mountFileTrigger = (options: FilePickerFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(TriggerFixture, options, container, { key }), parent);
