/**
 * The public recipe, exported from `@elmeragroup/fuse/pagination`. It sets layout only. Colors,
 * radius, the focus ring and the control box come from Button's public `buttonVariants`.
 *
 * `direction` is not a consumer prop. It has no recipe default, because Previous and Next pass
 * it themselves, as ConfirmButton and Timeline pass theirs.
 *
 * `pl-2.5` and `pr-2.5` are reviewed chevron-side layout literals, not a control-box size axis.
 * The ellipsis stays square when a long page number widens its link.
 */
import { cn } from "../../styles/cn";
import { controlMd } from "../../styles/control-size-md";
import { tv } from "../../styles/tv";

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

/**
 * Keep Button's icon height and let a page number grow beyond the square. The inset is in rem, so
 * the outer digits clear the active link's rounded outline at 200% text. Tight tracking keeps three
 * tabular digits and the inset inside the square in Inter.
 */
export const paginationNumberClass = cn(
  controlMd.minWidth(),
  "tracking-tight w-auto px-[0.0625rem] tabular-nums"
);
