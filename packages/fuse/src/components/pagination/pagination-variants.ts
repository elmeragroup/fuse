/**
 * The public recipe, exported from `@elmeragroup/fuse/pagination`. It sets layout only. Colors,
 * radius, the focus ring and the control box come from Button's public `buttonVariants`.
 *
 * `direction` is not a consumer prop. It has no recipe default, because Previous and Next pass
 * it themselves, as ConfirmButton and Timeline pass theirs.
 *
 * `pl-2.5` and `pr-2.5` are reviewed chevron-side layout literals, not a control-box size axis.
 * The ellipsis is the md control square, so it matches its sibling links at either density.
 */
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { controlMd } from "@elmeragroup/fuse-core/styles/control-size-md";
import { tv } from "@elmeragroup/fuse-core/styles/tv";

export const paginationVariants = tv({
  slots: {
    base: "mx-auto flex w-full flex-col items-center justify-center space-y-4",
    content: "flex max-w-full flex-row flex-wrap items-center justify-center gap-1",
    link: "gap-1",
    linkIcon: "size-4",
    ellipsis: cn("flex items-center justify-center", controlMd.square()),
    ellipsisIcon: "size-4",
  },
  variants: {
    direction: {
      previous: {
        link: "pl-2.5",
      },
      next: {
        link: "pr-2.5",
      },
    },
  },
  // Required shape: the `elmera/enforce-variant-standard` rule makes every recipe declare
  // `defaultVariants`. There is no default direction, because Previous and Next pass the axis.
  defaultVariants: {},
});
