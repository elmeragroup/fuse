import type { HTMLAttributes, ReactElement, ReactNode } from "react";

import type { VariantProps } from "tailwind-variants";

import { badgeVariants } from "@elmeragroup/fuse-core/components/badge/badge-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import type { SkeletonPart } from "../../theme/tokens/skeleton-roles";

/** Props for `Badge`, a native `span`'s props plus the recipe's `variant` and `size`. */
export type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  /**
   * The fill and text color. The status colors come filled, as `soft-*` on a tinted surface,
   * and as `outline-*` in the border and text. `destructive` draws the theme's error color.
   * Use one strength per list or table and the same color for a status throughout the app.
   */
  variant?: VariantProps<typeof badgeVariants>["variant"];
  /** The text size and padding. Use `"sm"` in dense rows and `"lg"` beside larger text. */
  size?: VariantProps<typeof badgeVariants>["size"];
  /**
   * The label. Badge is a `<span>` and takes no focus or hover state, so it can sit inside a
   * sentence's `<p>`, such as `Item.Description`. Name the status in words or pair a count with
   * its noun. For an action, use a button. An empty label draws nothing; an icon or a dot alone
   * still draws.
   */
  children?: ReactNode;
};

/** A non-interactive label for a status, a count or a tag. */
export function Badge({
  className,
  variant = "default",
  size = "default",
  ...props
}: BadgeProps): ReactElement {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
      data-skeleton-part={"badge" satisfies SkeletonPart}
    />
  );
}

Badge.displayName = "Badge";
