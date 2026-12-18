/**
 * The public recipe. Other package modules import this file relatively, and consumers import it
 * from `@elmeragroup/fuse/button-group`.
 *
 * `orientation` is a layout axis, not a control size, so it reads no `--control-*` metric. A
 * group with a nested group takes `gap-2` through `has-[>[data-slot=button-group]]`. Children
 * with a `data-slot` join the group's outline, so their inner corners square off and shared
 * borders collapse. The group rounds both outer ends with `rounded-md`, whatever its first and
 * last children round with, so a field at one end, which rounds with `--radius-field`, matches a
 * button at the other. In a horizontal group each child rounds and borders its ends by its own
 * text direction, so right to left the first child is the rightmost and rounds its right corners.
 * A child with a direction of its own, from a `dir` or `dir="auto"` on it or as an
 * `<input type="tel">`, which is always left to right, rounds by that direction instead. To keep
 * the group's direction, wrap a tel field in `InputGroup.Root` and put a text segment's `dir` on a
 * `span` inside it. A vertical group lets a text segment that is its direct child wrap, because a
 * taller segment in a column stretches none of the others. That rule weighs two classes, so a
 * consumer's plain `whitespace-nowrap` on the text loses there, and a truncating `span` inside the
 * text keeps one line.
 */
import { tv } from "@elmeragroup/fuse-core/styles/tv";

export const buttonGroupVariants = tv({
  base: "group/button-group flex w-fit items-stretch *:focus-visible:relative *:focus-visible:z-10 has-[>[data-slot=button-group]]:gap-2 [&>[data-slot=select-trigger]:not([class*='w-'])]:w-fit [&>input]:flex-1",
  variants: {
    orientation: {
      horizontal:
        "*:data-slot:rounded-e-none [&>[data-slot]:not(:has(~[data-slot]))]:rounded-e-md! [&>[data-slot]:not([data-slot]~[data-slot])]:rounded-s-md! [&>[data-slot]~[data-slot]]:rounded-s-none [&>[data-slot]~[data-slot]]:border-s-0",
      vertical:
        "flex-col *:data-slot:rounded-b-none *:data-[slot=button-group-text]:whitespace-normal [&>[data-slot]:not(:has(~[data-slot]))]:rounded-b-md! [&>[data-slot]:not([data-slot]~[data-slot])]:rounded-t-md! [&>[data-slot]~[data-slot]]:rounded-t-none [&>[data-slot]~[data-slot]]:border-t-0",
    },
  },
  defaultVariants: {
    orientation: "horizontal",
  },
});
