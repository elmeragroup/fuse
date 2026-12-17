/**
 * The public recipe. Other package modules import this file relatively, and consumers import it
 * from `@elmeragroup/fuse/button-group`.
 *
 * `orientation` is a layout axis, not a control size, so it reads no `--control-*` metric. A
 * group with a nested group takes `gap-2` through `has-[>[data-slot=button-group]]`. Children
 * with a `data-slot` join the group's outline, so their inner corners square off and shared
 * borders collapse. The group rounds both outer ends with `rounded-md`, whatever its first and
 * last children round with, so a field at one end, which rounds with `--radius-field`, matches a
 * button at the other. A vertical group lets a text segment that is its direct child wrap,
 * because a taller segment in a column stretches none of the others. That rule weighs two
 * classes, so a consumer's plain `whitespace-nowrap` on the text loses there, and a truncating
 * `span` inside the text keeps one line.
 */
import { tv } from "@elmeragroup/fuse-core/styles/tv";

export const buttonGroupVariants = tv({
  base: "group/button-group flex w-fit items-stretch *:focus-visible:relative *:focus-visible:z-10 has-[>[data-slot=button-group]]:gap-2 has-[select[aria-hidden=true]:last-child]:[&>[data-slot=select-trigger]:last-of-type]:rounded-r-md [&>[data-slot=select-trigger]:not([class*='w-'])]:w-fit [&>input]:flex-1",
  variants: {
    orientation: {
      horizontal:
        "*:data-slot:rounded-r-none [&>[data-slot]:not(:has(~[data-slot]))]:rounded-r-md! [&>[data-slot]:not([data-slot]~[data-slot])]:rounded-l-md! [&>[data-slot]~[data-slot]]:rounded-l-none [&>[data-slot]~[data-slot]]:border-l-0",
      vertical:
        "flex-col *:data-slot:rounded-b-none *:data-[slot=button-group-text]:whitespace-normal [&>[data-slot]:not(:has(~[data-slot]))]:rounded-b-md! [&>[data-slot]:not([data-slot]~[data-slot])]:rounded-t-md! [&>[data-slot]~[data-slot]]:rounded-t-none [&>[data-slot]~[data-slot]]:border-t-0",
    },
  },
  defaultVariants: {
    orientation: "horizontal",
  },
});
