/**
 * Fuse's FileTrigger for Effect UI: a Fuse `Button` that opens the file picker.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: the kit has no FileTrigger module. It is built in the kit's style on FileUpload's
 *   intake, as React Fuse builds it on `FileUpload.Root`: it takes FileUpload's `accept`,
 *   `multiple`, `maxSize`, `disabled`, `directory` and `capture`, and sends the kit's `Picked` and
 *   `Rejected` through `onEmit`. A pick is judged as FileUpload judges it, `accept` before the
 *   count. Its `view` draws `trigger` on the consumer's `h.button` and chains the label, as in
 *   `trigger(h.button).children("Attach files")`. The kit's `FileDrop` is not drawn, because its
 *   trigger opens a picker without `capture` or a folder, and its click cannot be replaced.
 * - Parts: one `<button>` with `data-slot="file-trigger"`, drawn as a Fuse `Button` of the given
 *   `variant`, `size` (`sm` when left out) and `wrap`, with a decorative leading icon: a camera
 *   with `capture`, a folder with `directory` and a paperclip otherwise. No root element is drawn,
 *   so the button is a child of the surrounding element and joins a `ButtonGroup` as a `Button`
 *   does, and it takes no paste.
 * - Forms: none, as in React Fuse. The consumer's model holds the files.
 * - Focus: the button is a native `<button type="button">` with Fuse's button focus ring, which
 *   Enter and Space press. A disabled trigger is natively disabled.
 */
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { Camera } from "@elmeragroup/fuse-core/icons/phosphor/camera";
import { Folder } from "@elmeragroup/fuse-core/icons/phosphor/folder";
import { Paperclip } from "@elmeragroup/fuse-core/icons/phosphor/paperclip";

import { Button } from "./button";
import type { ButtonSize, ButtonVariant } from "./button";
import { FileIntake } from "./internal/file-intake";
import type { FileIntakeEvents } from "./internal/file-intake";
import { phosphorIcon } from "./internal/phosphor-icon";
import type { TagBuilder } from "./internal/styled";

/** The leading icons React Fuse's FileTrigger draws: with `capture`, with `directory`, and otherwise. */
const icons = {
  camera: phosphorIcon(Camera),
  folder: phosphorIcon(Folder),
  paperclip: phosphorIcon(Paperclip),
};

type FileIntakeOptions<Msg, RV, RF> = Parameters<typeof FileIntake<Msg, RV, RF>>[1];

/** The label button sizes React Fuse's FileTrigger takes: `Button`'s sizes without the icon-only ones. */
export type FileTriggerSize = Extract<ButtonSize, "xs" | "sm" | "default" | "lg">;

/**
 * The parts a Fuse file trigger gives its `view`: `disabled`, and `trigger`, which draws the
 * button.
 *
 * @template Msg - The message the trigger's view sends.
 */
export type FileTriggerParts<Msg> = {
  /** Whether the trigger is disabled. */
  readonly disabled: boolean;
  /**
   * The consumer's `h.button`, drawn as the Fuse button that opens the picker, with the icon before
   * the label the consumer chains.
   */
  readonly trigger: <R = never>(element: TagBuilder<Msg, R, "button">) => TagBuilder<Msg, R, "button">;
};

/** The props a file trigger takes: FileUpload's, without the ones a native form posts. */
export type FileTriggerProps = Omit<
  NonNullable<FileIntakeOptions<never, never, never>["props"]>,
  "name" | "files" | "required"
>;

/**
 * Options for `FileTrigger`: FileUpload's options without posting, Fuse's button look, and a
 * `view`.
 */
export type FileTriggerOptions<Msg, RV, RF> = Omit<
  FileIntakeOptions<Msg, RV, RF>,
  "view" | "props" | "onEmit"
> & {
  readonly props?: FileTriggerProps | undefined;
  /**
   * The kit `FileDrop`'s events: `Picked` with the files that pass, `Rejected` with the rest. A pick
   * holds files only, so FileUpload's `RejectedEntries` never comes.
   */
  readonly onEmit?:
    | {
        readonly Picked: (event: Extract<FileIntakeEvents, { _tag: "Picked" }>) => Msg | undefined;
        readonly Rejected: (event: Extract<FileIntakeEvents, { _tag: "Rejected" }>) => Msg | undefined;
      }
    | undefined;
  /** The button style. `default` when left out. */
  readonly variant?: ButtonVariant | undefined;
  /** The button size. `sm` when left out, as in React Fuse. */
  readonly size?: FileTriggerSize | undefined;
  /**
   * Whether the button's label wraps onto more lines when it is wider than its container, as
   * `wrap` on `Button` does. Set it on a label that can be longer than its container, such as
   * translated text.
   */
  readonly wrap?: boolean | undefined;
  /**
   * Whether the button shows the leading icon: a camera with `capture`, a folder with `directory`
   * and a paperclip otherwise. `true` when left out.
   */
  readonly withIcon?: boolean | undefined;
  readonly view: (parts: FileTriggerParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Fuse's FileTrigger, drawn on FileUpload's intake without a root. It returns the intake's own
 * result.
 *
 * @template Msg - The message the trigger's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The intake's options, `variant`, `size`, `wrap`, `withIcon` and the `view`.
 * @returns The file intake.
 */
export const FileTrigger = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: FileTriggerOptions<Msg, RV, RF>
) => {
  const { variant = "default", size = "sm", wrap, withIcon = true, view, onEmit, ...intake } = options;
  const icon =
    intake.props?.capture !== undefined
      ? icons.camera
      : intake.props?.directory === true
        ? icons.folder
        : icons.paperclip;
  return FileIntake<Msg, RV, RF>(h, {
    ...intake,
    onEmit: onEmit === undefined ? undefined : { ...onEmit, RejectedEntries: () => undefined },
    view: (taker) =>
      view({
        disabled: taker.disabled,
        trigger: (element) => {
          const button = taker.trigger(
            Button(h, {
              element: element.attrs({ "data-slot": "file-trigger" }),
              variant,
              size,
              wrap,
              props: { disabled: taker.disabled },
            })
          );
          return withIcon
            ? button.children(
                icon(h, { element: h.svg.attrs({ "data-icon": "inline-start", "aria-hidden": "true" }) })
              )
            : button;
        },
      }),
  });
};
