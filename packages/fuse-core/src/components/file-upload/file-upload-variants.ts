import { cn } from "../../styles/cn";
import { itemDefaultShellClass, itemShellClass } from "../../styles/inner-corner/item";
import { labelTypeClass } from "../../styles/label-type";
import { dataStateFaceClass } from "../../styles/state-face";
import { tv } from "../../styles/tv";

/**
 * The FileUpload recipe, one slot per styled part. The Trigger takes no slot: like
 * `Dialog.Trigger` it is a plain button with the focus ring, and `render={<Button />}` gives it
 * a size. The recipe is package-private, and the facade exports the parts, not the recipe.
 */
export const fileUploadVariants = tv({
  slots: {
    // A stack, so a Dropzone and an `Attachment.Group` below it space out without classes.
    root: "flex min-w-0 flex-col gap-(--surface-gap-sm)",
    // Item's default shell, so a part that rounds with `rounded-inner` sits concentric inside it.
    dropzone: cn(
      itemShellClass,
      itemDefaultShellClass,
      "flex min-w-0 flex-wrap items-center gap-(--surface-gap-sm) border-dashed border-border transition-colors duration-100",
      // The row wraps. A Description directly in the zone grows from a 10rem basis up to its
      // text's width. It drops below the trigger when the room beside it is under 10rem or its
      // text's width, whichever is smaller. The height cap keeps the basis from becoming a height
      // in a column zone. The classes sit here and not on the Description, which can also sit in
      // the root's column. `:where()` keeps them at zero specificity, so a flex, basis or
      // size class on the Description wins. A class that grows it past its text, such as `flex-1`,
      // also needs `max-w-none`, as the Description's JSDoc says.
      "[:where(&>[data-slot=file-upload-description])]:flex-[1_1_10rem]",
      "[:where(&>[data-slot=file-upload-description])]:max-w-max",
      "[:where(&>[data-slot=file-upload-description])]:max-h-max",
      // The border strengthens on hover and while a control inside has keyboard focus.
      "has-focus-visible:border-muted-foreground/50 enabled-hover:border-muted-foreground/50",
      // oxlint-disable-next-line fuse/forced-state-arm -- the dashed border turns solid on a drop target
      "data-drop-target:border-solid data-drop-target:border-primary data-drop-target:bg-primary-soft",
      dataStateFaceClass
    ),
    // `wrap-anywhere` breaks a name with no spaces, such as a camera file's, inside the zone.
    description: cn(labelTypeClass, "min-w-0 wrap-anywhere text-muted-foreground"),
    // The input a form posts and validates: out of flow and out of reach of the pointer, but
    // rendered, so the browser can focus it on an invalid submit.
    postingInput: "pointer-events-none sr-only",
  },
});
