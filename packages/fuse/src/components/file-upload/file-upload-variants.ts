import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { labelTypeClass } from "@elmeragroup/fuse-core/styles/label-type";
import { dataStateFaceClass } from "@elmeragroup/fuse-core/styles/state-face";
import { tv } from "@elmeragroup/fuse-core/styles/tv";

import { itemDefaultShellClass, itemShellClass } from "../../styles/inner-corner/item";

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
      "flex min-w-0 items-center gap-(--surface-gap-sm) border-dashed border-border transition-colors duration-100",
      // The border strengthens on hover and while a control inside has keyboard focus.
      "has-focus-visible:border-muted-foreground/50 enabled-hover:border-muted-foreground/50",
      // oxlint-disable-next-line fuse/forced-state-arm -- the dashed border turns solid on a drop target
      "data-drop-target:border-solid data-drop-target:border-primary data-drop-target:bg-primary-soft",
      dataStateFaceClass
    ),
    description: cn(labelTypeClass, "text-muted-foreground"),
    // The input a form posts and validates: out of flow and out of reach of the pointer, but
    // rendered, so the browser can focus it on an invalid submit.
    postingInput: "pointer-events-none sr-only",
  },
});
