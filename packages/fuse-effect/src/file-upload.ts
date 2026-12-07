/**
 * Fuse's FileUpload for Effect UI: the kit's `FileDrop`, its root, trigger and Fuse's dropzone,
 * description and posting input drawn from Fuse's file-upload recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component over the kit's `root` and `trigger`, with their names and
 *   signatures, plus Fuse's `dropzone`, `description` and `input`, which the kit does not have. The
 *   kit's `root` is React Fuse's `FileUpload.Root`, and its `trigger` is `FileUpload.Trigger`. The
 *   kit keeps the drag state and the root's drop target. A Fuse intake, a headless component drawn
 *   inside the kit's view, takes every pick, drop and paste, because the kit's `FileDrop` lacks
 *   React Fuse's rules for them (see below). The intake draws the `trigger`, with the kit's
 *   attributes, and the kit's own `trigger` part and events go unused: the kit's trigger opens its
 *   own picker without `capture` or a folder, and a second part's click handler on the same button
 *   runs beside the kit's rather than replacing it, which would open two pickers.
 * - Parts: `file-upload`, `file-upload-dropzone`, `file-upload-trigger` and
 *   `file-upload-description`, as React Fuse writes them. The kit writes `data-drag-over` and
 *   `data-disabled` on the root, and the trigger writes `data-disabled` as the kit's does. The root
 *   also writes React Fuse's `data-dragging`, and the dropzone `data-drop-target` and
 *   `data-disabled`, so the recipe and a consumer's selectors see the states React Fuse writes.
 * - Props: the kit's `accept` as an array of tokens, `multiple`, `maxSize` and `disabled`, and React
 *   Fuse's `directory`, `capture`, `name`, `files` and `required`.
 * - Events: the kit's `Picked` and `Rejected`, through `onEmit`, where React Fuse calls `onSelect`
 *   and `onReject`, and `RejectedEntries` with `"directory"` for a folder while `directory` is off
 *   and `"unreadable"` for a file in a dropped folder that the browser could not read. Those carry
 *   a path, not a `File`, so the kit's `Rejected` cannot hold them.
 * - Rules: React Fuse's, through core's `split`. `accept` is checked first, then the count, so a
 *   single-file upload rejects a file of the wrong type as `invalid-type` and counts only the files
 *   that pass. `maxSize` comes last, on the files that pass both. `accept` matches as React Fuse
 *   matches it, so the kit's wildcard token for any file matches none.
 * - Sources: the trigger opens the picker through `HtmlFiles.pick` with `accept`, `multiple` and
 *   `capture`. With `directory`, it opens a folder picker of Fuse's own, because `HtmlFiles.pick`
 *   takes no `webkitdirectory`. A paste adds its files while focus is anywhere inside the root
 *   except a text field, and only the nearest root takes it. A click on the dropzone's empty surface
 *   presses the root's first enabled trigger. A dropped folder expands into its files at any depth
 *   with `directory`, each file's `webkitRelativePath` holding its path.
 * - Forms: draw `input` inside the root to post `files` under `name` with a native form, and to stop
 *   a native submit with no files under `required`. The input holds exactly `files`, writes them
 *   back after a form reset, and hands the focus of a blocked submit to the root's first enabled
 *   trigger. A disabled upload posts nothing and requires nothing. The consumer's model holds the
 *   files in a `Schema.File` field, which encodes each file's bytes into the page state, as the kit
 *   documents for a `File` in a Model. Inside a `Field`, draw the trigger on the field's control,
 *   `parts.trigger(field.control(h.button))`, with `disabled: field.disabled`. The kit's `Form`
 *   writes `novalidate` and leaves validation to `update`, as for every kit control: set the
 *   field's `invalid` while the files are empty, and the `Form` focuses the trigger after a submit.
 * - Focus: the trigger is a native `<button type="button">` with Fuse's self focus ring, which
 *   Enter and Space press.
 * - Description: the trigger's `aria-describedby` lists every description the view draws, after
 *   the ids already on the trigger.
 * - Field: the field's `<label for>` names the trigger, so a trigger in a `Field` is named by the
 *   label alone. React Fuse names it by its own text and then the label, as in "Choose file Meter
 *   photo". The kit's `Field` lists its description and error after the upload's descriptions,
 *   where React Fuse lists them first.
 *
 * - Drops: the host hands a drop to the innermost drop target under it, and only that one takes
 *   it, so a kit `FileDrop` or another FileUpload inside the root takes its own drop and the root
 *   takes none of it, even when another app mounted inside the root draws it. The kit hands one
 *   drop to the innermost target of each app, so a kit `FileDrop` around the root in another app
 *   takes the root's drops too, as it takes a nested kit `FileDrop`'s. While any root is mounted, a file dropped outside every drop target does not
 *   open in the tab, through the document guard React Fuse's Root registers too.
 *
 * **Decided differences from React Fuse**
 *
 * - The whole root is the drop target, not only the dropzone, because the kit's drop target is its
 *   root part. The dropzone shows the root's drag state.
 * - A drag the drop cannot take is not judged before the drop, because the kit's root accepts every
 *   file drag.
 * - `required` stops a plain `<form>`'s submit only. Inside the kit's `Form`, which writes
 *   `novalidate` and reads no control's validity, the consumer validates in `update`, and the
 *   `Form`'s `Submitted` carries strings only, not the files. `name` does not follow a field's
 *   name, because the kit's `Field` has none.
 * - A description keeps the id the wrapper gives it, so the trigger can point at it while the view
 *   is drawn. React Fuse follows an id the consumer sets.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { FileDrop as KitFileDrop } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { fileUploadVariants } from "@elmeragroup/fuse-core/components/file-upload/file-upload-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { ariaStateFaceClass } from "@elmeragroup/fuse-core/styles/state-face";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { FileIntake, withFileIdentity } from "./internal/file-intake";
import { attributed, styled } from "./internal/styled";
import type { TagBuilder, VoidTagBuilder } from "./internal/styled";

type KitFileDropParts = Component.Headless.Parts<typeof KitFileDrop>;

type FileIntakeOptions<Msg, RV, RF> = Parameters<typeof FileIntake<Msg, RV, RF>>[1];

const slots = fileUploadVariants();

/**
 * The parts a Fuse file upload gives its `view`: the kit's `dragOver` and `disabled`, its `root`
 * and `trigger` with the kit's names and signatures, drawn from Fuse's recipe, and Fuse's
 * `dropzone`, `description` and `input`.
 *
 * @template Msg - The message the upload's view sends.
 */
export type FileUploadParts<Msg> = KitFileDropParts & {
  /** The consumer's `h.div`, drawn as the dashed area inside the root that shows the drag. */
  readonly dropzone: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.p`, drawn as a hint about what the upload takes, which describes the trigger. */
  readonly description: <R = never>(element: TagBuilder<Msg, R, "p">) => TagBuilder<Msg, R, "p">;
  /**
   * The consumer's `h.input`, drawn inside the root as the hidden file input a native form posts
   * `files` from, under `name`, and validates under `required`. Draw it only to post or require
   * files.
   */
  readonly input: <R = never>(element: VoidTagBuilder<Msg, R, "input">) => VoidTagBuilder<Msg, R, "input">;
};

/**
 * Options for `FileUpload`: the kit's options, React Fuse's `directory`, `capture`, `name`, `files`
 * and `required` in `props`, the `RejectedEntries` event, and a `view` over the styled parts.
 */
export type FileUploadOptions<Msg, RV, RF> = Omit<FileIntakeOptions<Msg, RV, RF>, "view"> & {
  readonly view: (parts: FileUploadParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
};

/** The flag attributes the kit writes: an empty value while on, absent while off. */
const flags = (attributes: Readonly<Record<string, boolean>>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(attributes)
      .filter(([, on]) => on)
      .map(([name]) => [name, ""])
  );

/**
 * Lists `ids` in the element's `aria-describedby`, after the ids already there, when it is built.
 * The list is read then, so a description drawn after the trigger in the view is listed too.
 */
const describedBy = <B extends View.PartTarget<string>>(element: B, ids: ReadonlyArray<string>): B => {
  if (!(element instanceof View.ElementBuilder))
    throw new Error("A part takes an element builder, such as h.button");
  const out = element.forward((node) => {
    if (ids.length === 0) return node;
    const own = node.elementAttrs["aria-describedby"]?.split(" ") ?? [];
    return node.attr("aria-describedby", [...new Set([...own, ...ids])].filter((id) => id !== "").join(" "));
  });
  // SAFETY: `forward` returns a copy of the same builder class and tag, which is `B`.
  return out as B;
};

/**
 * Fuse's FileUpload drawn on the kit's `FileDrop`, with Fuse's intake inside it. It returns the
 * kit call's own result.
 *
 * @template Msg - The message the upload's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options and the `view`.
 * @returns The kit file drop.
 */
export const FileUpload = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: FileUploadOptions<Msg, RV, RF>
) => {
  const { view, ...intake } = options;
  const { accept, multiple, maxSize, disabled } = intake.props ?? {};
  // The kit keeps the drag state and the root's drop target. Its own events stay unhandled, because
  // the intake judges every pick, drop and paste.
  return KitFileDrop<Msg, RV | RF>(h, {
    key: intake.key,
    props: { accept, multiple, maxSize, disabled },
    view: (fileDrop) =>
      FileIntake<Msg, RV, RF>(h, {
        ...intake,
        props: withFileIdentity(intake.props),
        view: (taker) => {
          // Filled while the view runs and read when the trigger is built, after the view returns.
          const descriptions: Array<string> = [];
          const root: KitFileDropParts["root"] = (element) =>
            taker.root(
              fileDrop.root(
                styled(element, slots.root(), {
                  "data-slot": "file-upload",
                  ...flags({ "data-dragging": fileDrop.dragOver }),
                })
              )
            );
          const trigger: KitFileDropParts["trigger"] = (element) =>
            taker.trigger(
              describedBy(
                styled(element, cn(selfFocusRingClass, ariaStateFaceClass), {
                  "data-slot": "file-upload-trigger",
                }),
                descriptions
              )
            );
          return view({
            ...fileDrop,
            root,
            trigger,
            dropzone: (element) =>
              taker.surface(
                styled(element, slots.dropzone(), {
                  "data-slot": "file-upload-dropzone",
                  ...flags({ "data-drop-target": fileDrop.dragOver, "data-disabled": fileDrop.disabled }),
                })
              ),
            description: (element) => {
              const id = h.id(`file-upload-description-${String(descriptions.length)}`, intake.key);
              descriptions.push(id);
              return styled(
                attributed(element, { "data-slot": "file-upload-description" }).forward((node) =>
                  node.attr("id", id)
                ),
                slots.description()
              );
            },
            input: (element) => taker.input(styled(element, slots.postingInput())),
          });
        },
      }),
  });
};
