import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { fieldBox } from "@elmeragroup/fuse-core/styles/field-box";
import { fieldSize } from "@elmeragroup/fuse-core/styles/field-size";
import { tv } from "@elmeragroup/fuse-core/styles/tv";

/**
 * Textarea's field box, at least 64px tall and growing with its text through
 * `field-sizing-content`. It writes no size, so inside `InputGroup.Root` it reads the group's.
 * `field-sizing-content` also makes the box's min-content width its longest unbreakable run, such
 * as a long URL, and a grid track holding a Field root takes that width past its form.
 * `wrap-anywhere` lets the text break anywhere when the browser measures that width, so the box
 * can shrink to its track. Its max-content width stays its longest line's. A textarea already
 * breaks a long run at its edge, so the visible lines do not move.
 */
export const textareaClass = cn(fieldBox({ box: "content" }), "flex field-sizing-content wrap-anywhere");

/**
 * Textarea's own field box, {@link textareaClass} plus the field size it writes from
 * `field-size.ts`. `size` is `"default"`, the md control size, or `"sm"`, the sm control size; it
 * sets the inset and the type, and the box keeps its content-grown height.
 */
export const textareaVariants = tv({
  base: textareaClass,
  variants: {
    size: {
      default: fieldSize({ size: "default" }).box(),
      sm: fieldSize({ size: "sm" }).box(),
    },
  },
  defaultVariants: {
    size: "default",
  },
});
