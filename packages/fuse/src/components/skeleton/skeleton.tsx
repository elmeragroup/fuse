import type { ComponentProps, ReactElement } from "react";

import { cn } from "@elmeragroup/fuse-core/styles/cn";

import type { SkeletonPart } from "../../theme/tokens/skeleton-roles";
import { skeletonClass } from "./skeleton-class";

/** Props for `Skeleton`. It takes a native `div`'s props. */
export type SkeletonProps = ComponentProps<"div"> & {
  /**
   * The skeleton's size and radius, such as `h-4 w-48` or `size-10 rounded-full`. The pulse and
   * the muted fill are the skeleton's own. The skeleton is hidden from screen readers, so mark the
   * region that is loading with `aria-busy`.
   */
  className?: ComponentProps<"div">["className"];
};

/**
 * A shape-only loading placeholder. It is a server component, with no state, no handlers and no
 * browser APIs.
 */
export function Skeleton({ className, ...props }: SkeletonProps): ReactElement {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn(skeletonClass, className)}
      {...props}
      data-skeleton-part={"skeleton" satisfies SkeletonPart}
    />
  );
}

Skeleton.displayName = "Skeleton";
